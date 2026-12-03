import type {
  AvailabilityConnector,
  AvailabilitySourceRecord,
  NormalizedAvailabilitySlot,
} from "./types";

const MONTHS: Record<string, number> = {
  januar: 0,
  februar: 1,
  märz: 2,
  maerz: 2,
  april: 3,
  mai: 4,
  juni: 5,
  juli: 6,
  august: 7,
  september: 8,
  oktober: 9,
  november: 10,
  dezember: 11,
};

function decodeHtml(value: string) {
  return value
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&auml;|&#228;/gi, "ä")
    .replace(/&ouml;|&#246;/gi, "ö")
    .replace(/&uuml;|&#252;/gi, "ü")
    .replace(/&Auml;|&#196;/g, "Ä")
    .replace(/&Ouml;|&#214;/g, "Ö")
    .replace(/&Uuml;|&#220;/g, "Ü")
    .replace(/&amp;/gi, "&")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function parseGermanPublishedDates(html: string): NormalizedAvailabilitySlot[] {
  const markup = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  const blocks = /<(h[1-6]|li|p)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi;
  const datePattern = /^(0?[1-9]|[12]\d|3[01])\.\s+(Januar|Februar|März|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)(?:\s+(20\d{2}))?\b/i;
  const byDate = new Map<string, NormalizedAvailabilitySlot>();
  let sectionYear = 0;

  for (const [, tag, content] of markup.matchAll(blocks)) {
    const text = decodeHtml(content);
    if (tag.toLowerCase().startsWith("h")) {
      sectionYear = Number(text.match(/^(?:Trau)?termine\s+(20\d{2})$/i)?.[1] ?? 0);
      continue;
    }
    const match = sectionYear && text.match(datePattern);
    if (match) {
      const day = Number(match[1]);
      const monthName = match[2].toLowerCase();
      const year = match[3] ? Number(match[3]) : sectionYear;
      if (year !== sectionYear) continue;
      const month = MONTHS[monthName];
      if (month === undefined) continue;

      const date = new Date(Date.UTC(year, month, day));
      if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) continue;

      const statusText = text.slice(match[0].length)
        .replace(/^\s*\(\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2}\s*Uhr\)/i, "")
        .replace(/^[\s(–—-]+|[\s)]+$/g, "")
        .toLowerCase();
      // A dated range is a schedule, not evidence for its first day.
      if (/\b(?:bis|jeden|jeweils)\b|^\d{1,2}\./.test(statusText)) continue;
      const unavailable = /^(ausgebucht|belegt|nicht verfügbar|keine freien termine)$/.test(statusText);
      const explicitlyAvailable = /^(frei|verfügbar)$/.test(statusText);
      const dateKey = isoDate(date);

      const slot: NormalizedAvailabilitySlot = {
        externalKey: dateKey,
        date,
        status: unavailable ? "unavailable" : explicitlyAvailable ? "available" : "unknown",
        precision: "published_wedding_day",
        rawReference: match[0],
      };

      const existing = byDate.get(dateKey);
      if (!existing || slot.status === "unavailable" || existing.status === "unknown") byDate.set(dateKey, slot);
    }
  }

  return [...byDate.values()].sort((a, b) => a.date.getTime() - b.date.getTime());
}

export class AvailabilitySourceError extends Error {}

// The two Bern pages share the same host and its robots.txt specifies 10 seconds.
let nextBernRequestAt = 0;

const officialPublishedDatesHtmlConnector: AvailabilityConnector = {
  key: "official-published-dates-html",
  async fetch(source, signal) {
    if (new URL(source.sourceUrl).hostname === "www.zivilstand.sid.be.ch") {
      const now = Date.now();
      const requestAt = Math.max(now, nextBernRequestAt);
      nextBernRequestAt = requestAt + 10_000;
      if (requestAt > now) {
        const { setTimeout } = await import("node:timers/promises");
        await setTimeout(requestAt - now, undefined, { signal });
      }
    }
    const response = await fetch(source.sourceUrl, {
      signal,
      redirect: "error",
      headers: {
        accept: "text/html,application/xhtml+xml",
        "user-agent": "hochzeitstandesamt.ch availability sync (+https://www.hochzeitstandesamt.ch)",
      },
      cache: "no-store",
    });
    if (!response.ok) throw new AvailabilitySourceError(`Source returned HTTP ${response.status}`);
    return response.text();
  },
  async normalize(payload) {
    const slots = parseGermanPublishedDates(payload);
    if (!slots.length) {
      throw new AvailabilitySourceError("No published wedding dates found; source layout may have changed");
    }
    return slots;
  },
};

const manualConnector: AvailabilityConnector = {
  key: "manual",
  async fetch() {
    throw new AvailabilitySourceError("Manual availability sources are not fetched automatically");
  },
  async normalize() {
    return [];
  },
};

const connectors = new Map<string, AvailabilityConnector>([
  [officialPublishedDatesHtmlConnector.key, officialPublishedDatesHtmlConnector],
  [manualConnector.key, manualConnector],
]);

export function getAvailabilityConnector(source: AvailabilitySourceRecord) {
  const connector = connectors.get(source.connectorKey);
  if (!connector) throw new AvailabilitySourceError("Unknown availability connector");
  return connector;
}

export const availabilityConnectorKeys = [...connectors.keys()];
