import { getAvailabilityPrisma } from "@/lib/availability/prisma";
import { AvailabilitySourceError, getAvailabilityConnector } from "./connectors";
import type { AvailabilitySourceRecord, NormalizedAvailabilitySlot } from "./types";

const SOURCE_TIMEOUT_MS = 25_000;
const CONCURRENCY = 5;

function slotSignature(slot: {
  externalKey: string;
  date: Date;
  startAt: Date | null;
  endAt: Date | null;
  status: string;
  precision: string;
}) {
  return [
    slot.externalKey,
    slot.date.toISOString().slice(0, 10),
    slot.startAt?.toISOString() ?? "",
    slot.endAt?.toISOString() ?? "",
    slot.status,
    slot.precision,
  ].join("|");
}

function normalizedSignature(slot: NormalizedAvailabilitySlot) {
  return slotSignature({
    externalKey: slot.externalKey,
    date: slot.date,
    startAt: slot.startAt ?? null,
    endAt: slot.endAt ?? null,
    status: slot.status,
    precision: slot.precision,
  });
}

export function isAvailabilitySourceDue(lastCheckedAt: Date | null, frequencyMinutes: number, now: Date) {
  if (!lastCheckedAt) return true;
  // Allow one minute of cron scheduling jitter so a daily run does not skip a
  // source checked a few milliseconds later on the previous day.
  return now.getTime() - lastCheckedAt.getTime() >= Math.max(60, frequencyMinutes) * 60_000 - 60_000;
}

type SourceFailure = { sourceId: string; code: "UND_ERR_CONNECT_TIMEOUT" | "SOURCE_TIMEOUT" | "SOURCE_ERROR" };

function sourceFailureCode(error: unknown, aborted: boolean): SourceFailure["code"] {
  if (aborted) return "SOURCE_TIMEOUT";
  // Node fetch wraps Undici's error in TypeError.cause. Never persist arbitrary codes or messages.
  const isConnectTimeout = (value: unknown) =>
    typeof value === "object" && value !== null && "code" in value && value.code === "UND_ERR_CONNECT_TIMEOUT";
  return isConnectTimeout(error) || (error instanceof Error && isConnectTimeout(error.cause))
    ? "UND_ERR_CONNECT_TIMEOUT" : "SOURCE_ERROR";
}

type PageRequest = { controller: AbortController; payload?: Promise<string> };

async function syncSource(source: AvailabilitySourceRecord, sourceErrors: SourceFailure[], page: PageRequest) {
  const availabilityPrisma = getAvailabilityPrisma();
  const { controller } = page;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const checkedAt = new Date();

  try {
    const connector = getAvailabilityConnector(source);
    // Waiting for the provider's crawl delay must not consume the request timeout.
    page.payload ??= connector.fetch(source, () => {
      timeout = setTimeout(() => controller.abort(), SOURCE_TIMEOUT_MS);
      return controller.signal;
    });
    const slots = await connector.normalize(await page.payload, source);
    const existing = await availabilityPrisma.availabilitySlot.findMany({
      where: { sourceId: source.id },
      select: { externalKey: true, date: true, startAt: true, endAt: true, status: true, precision: true },
      orderBy: [{ date: "asc" }, { externalKey: "asc" }],
    });

    if (source.connectorKey === "regional-published-dates-html") {
      // A whole upcoming year or weekday can vanish even with no readable heading left.
      const section = ({ date }: { date: Date }) => `${date.getUTCFullYear()}-${date.getUTCDay()}`;
      const upcoming = new Set(slots.filter(s => s.date > checkedAt).map(section));
      if (existing.some(s => s.date > checkedAt && !upcoming.has(section(s)))) {
        throw new AvailabilitySourceError("Incomplete published wedding date sections");
      }
    }

    const oldFingerprint = existing.map(slotSignature).sort().join("\n");
    const newFingerprint = slots.map(normalizedSignature).sort().join("\n");
    const changed = oldFingerprint !== newFingerprint;

    await availabilityPrisma.$transaction(async (tx) => {
      await tx.availabilitySlot.deleteMany({ where: { sourceId: source.id } });
      if (slots.length) {
        await tx.availabilitySlot.createMany({
          data: slots.map((slot) => ({
            sourceId: source.id,
            externalKey: slot.externalKey,
            date: slot.date,
            startAt: slot.startAt ?? null,
            endAt: slot.endAt ?? null,
            status: slot.status,
            precision: slot.precision,
            checkedAt,
            sourceUpdatedAt: slot.sourceUpdatedAt ?? null,
            rawReference: slot.rawReference ?? null,
          })),
        });
      }
      await tx.availabilitySource.update({
        where: { id: source.id },
        data: {
          lastCheckedAt: checkedAt,
          lastSuccessAt: checkedAt,
          lastChangedAt: changed ? checkedAt : undefined,
          lastError: null,
        },
      });
    });

    return { sourceId: source.id, ok: true as const, changed, slots: slots.length };
  } catch (error) {
    sourceErrors.push({ sourceId: source.id, code: sourceFailureCode(error, controller.signal.aborted) });
    const message = controller.signal.aborted ? "Availability source request timed out"
      : error instanceof AvailabilitySourceError ? error.message : "Availability source sync failed";
    let errorRecorded = true;
    try {
      await availabilityPrisma.availabilitySource.update({
        where: { id: source.id },
        data: { lastCheckedAt: checkedAt, lastError: message },
      });
    } catch {
      errorRecorded = false;
    }
    return { sourceId: source.id, ok: false as const, changed: false, slots: 0, error: message, errorRecorded };
  } finally {
    clearTimeout(timeout);
  }
}

// Shared pages are fetched once per run, including on failure. Each room keeps its
// own validation, error state and transaction. Never cache HTML between runs.
async function syncPages(sources: AvailabilitySourceRecord[], errors: SourceFailure[]) {
  const pages = [...Map.groupBy(sources, source => source.sourceUrl).values()];
  const results: Awaited<ReturnType<typeof syncSource>>[] = [];
  for (let i = 0; i < pages.length; i += CONCURRENCY) {
    await Promise.all(pages.slice(i, i + CONCURRENCY).map(async group => {
      const page = { controller: new AbortController() };
      for (const source of group) results.push(await syncSource(source, errors, page));
    }));
  }
  return results;
}

async function syncBatch() {
  const availabilityPrisma = getAvailabilityPrisma();
  const startedAt = new Date();
  const run = await availabilityPrisma.availabilitySyncRun.create({ data: { startedAt } });
  const sourceErrors: SourceFailure[] = [];
  try {
    const allActive = await availabilityPrisma.availabilitySource.findMany({ where: { active: true }, orderBy: { targetSlug: "asc" } });
    const dueSources = allActive.filter((source) =>
      isAvailabilitySourceDue(source.lastCheckedAt, source.syncFrequencyMinutes, startedAt));
    // Run the independent regional hosts during Bern's mandatory 40s stagger.
    const queues = Map.groupBy(dueSources, source => source.connectorKey);
    const results = (await Promise.all([...queues.values()].map(group =>
      syncPages(group as AvailabilitySourceRecord[], sourceErrors)))).flat();

    const successfulSources = results.filter((result) => result.ok).length;
    const failedSources = results.length - successfulSources;
    const completedAt = new Date();

    await availabilityPrisma.availabilitySyncRun.update({
      where: { id: run.id },
      data: {
        completedAt,
        status: failedSources === 0 ? "success" : successfulSources === 0 && failedSources > 0 ? "failed" : "partial",
        checkedSources: results.length,
        successfulSources,
        failedSources,
        metadata: {
          activeSources: allActive.length,
          skippedNotDue: allActive.length - dueSources.length,
          changedSources: results.filter((result) => result.changed).length,
          ...(sourceErrors.length ? { sourceErrors } : {}),
        },
      },
    });

    return {
      runId: run.id,
      activeSources: allActive.length,
      checkedSources: results.length,
      successfulSources,
      failedSources,
      changedSources: results.filter((result) => result.changed).length,
      results,
    };
  } catch {
    const failedRun = {
      completedAt: new Date(), status: "failed",
      metadata: { error: "Availability batch failed", ...(sourceErrors.length ? { sourceErrors } : {}) },
    };
    try {
      await availabilityPrisma.availabilitySyncRun.update({ where: { id: run.id }, data: failedRun });
    } catch {
      await availabilityPrisma.availabilitySyncRun.update({ where: { id: run.id }, data: failedRun });
    }
    throw new Error("Availability batch failed");
  }
}

export async function runAvailabilitySync() {
  const db = getAvailabilityPrisma();
  // The lock transaction reserves one connection. Source writes use independent,
  // short transactions. Transaction pooling and disconnects release this lock.
  // Five Bern requests: 40s stagger + 25s last request + time for database writes.
  return db.$transaction(async (lock) => {
    const [result] = await lock.$queryRaw<{ acquired: boolean }[]>
      `SELECT pg_try_advisory_xact_lock(1937006964, 19) AS acquired`;
    if (!result.acquired) {
      return { skippedConcurrent: true, checkedSources: 0, successfulSources: 0, failedSources: 0 };
    }
    // Only the lock owner recovers runs left behind by terminated processes.
    await db.availabilitySyncRun.updateMany({
      where: { status: "running" },
      data: { status: "failed", completedAt: new Date(), metadata: { error: "Previous sync interrupted" } },
    });
    return syncBatch();
  }, { timeout: 80_000, maxWait: 2_000 });
}
