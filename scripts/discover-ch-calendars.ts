import inventory from "../data/availability/ch-offices-discovery.json";
import { setTimeout } from "node:timers/promises";
import { parseGermanPublishedDates } from "../lib/availability/connectors";
import { availabilityMvpSources } from "../lib/availability/mvp-sources";

type CalendarStatus = "api" | "ics" | "booking" | "published_dates_html" | "manual" | "none" | "unverified";

interface Evidence {
  office_id: string;
  calendar_status: CalendarStatus;
  calendar_url: string | null;
  checked_at: string;
  confidence: "high" | "medium" | "low";
  access_requires_login: boolean | null;
  provider: string | null;
  reason: string;
  checked: boolean;
  active_in_registry?: boolean;
  public_availability_verified: boolean;
  published_days?: number;
}

const bernOrigin = "https://www.zivilstand.sid.be.ch";
const bernPath = "/de/start/heirat/externe-trauungslokale/";
const bernRobotsUrl = bernOrigin + "/robots.txt";
const bernTermsUrl = "https://www.sid.be.ch/de/tools/rechtliches.html";
const bernCandidates = [
  ["Oberland West", "schloss-oberhofen"],
  ["Oberland West", "schloss-spiez"],
  ["Oberland West", "schloss-schadau"],
  ["Oberland West", "schlossberg-thun"],
  ["Oberland West", "hotel-blausee"],
  ["Bern-Mittelland", "schloss-jegenstorf"],
  ["Bern-Mittelland", "trauungslokal-schloss-holligen"],
  ["Bern-Mittelland", "schloss-wyl"],
  ["Emmental", "schloss-burgdorf"],
  ["Seeland", "rathaus-aarberg"],
  ["Seeland", "st-petersinsel"],
] as const;

// Only official public information pages were reviewed. The booking flows were not opened.
const manualReviews = [
  ["Zivilstandsamt Basel-Stadt", "booking",
    "https://www.bs.ch/themen/persoenliches-und-wohnen/heiraten/wir-moechten-heiraten-was-ist-zu-tun/ehevorbereitungsverfahren-einleiten/trauung-im-zivilstandsamt-basel",
    "Kanton Basel-Stadt", "Amtliche Seite beschreibt eine Online-Reservation mit Gesuch. Anbieter, Login und öffentlicher Lesepfad sind ungeklärt."],
  ["Zivilstandsamt Zürich", "booking",
    "https://www.stadt-zuerich.ch/de/lebenslagen/einwohner-services/heiraten/hochzeitstermin-schweizer-pass/hochzeitstermin-schweizer-wohnort-zuerich.html",
    "Stadt Zürich", "Amtliche Seite beschreibt Online-Auswahl von Datum und Lokal. Anbieter, Login und öffentlicher Lesepfad sind ungeklärt."],
  ["Office de l'état civil du canton de Vaud", "manual",
    "https://www.vd.ch/population/etat-civil/mariage/informations-complementaires-concernant-la-procedure-de-mariage",
    "État de Vaud", "Amtliche Verfahrensbeschreibung nennt Vorreservation unter Voraussetzungen und die Terminvereinbarung im Verfahren."],
] as const;

function officeId(name: string) {
  const matches = inventory.offices.filter((office) => office.name === name);
  if (matches.length !== 1) throw new Error("Expected one inventory match for " + name);
  return matches[0].canonical_id;
}

async function readPublicPage(url: string, contentType: string) {
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(12_000),
    headers: { "user-agent": "hochzeitstandesamt.ch calendar discovery (+https://www.hochzeitstandesamt.ch)" },
  });
  if (!response.ok) throw new Error("HTTP " + response.status);
  if (!response.headers.get("content-type")?.startsWith(contentType)) throw new Error("Unerwarteter Inhaltstyp");
  return response.text();
}

async function probeBern(): Promise<Evidence[]> {
  let policyFailure: string | undefined;
  try {
    const robots = await readPublicPage(bernRobotsUrl, "text/plain");
    // Re-review before following changed directives. The reviewed allowlist is outside /content/.
    const reviewedDirectives = ["user-agent: *", "disallow: /content/", "allow: /content/dam/", "crawl-delay: 10"];
    const directives = robots.split("\n").map(line => line.split("#")[0].trim().toLowerCase())
      .filter(line => line && !line.startsWith("sitemap:"));
    if (JSON.stringify(directives) !== JSON.stringify(reviewedDirectives)) {
      throw new Error("robots.txt weicht vom geprüften Stand ab");
    }
  } catch (error) {
    policyFailure = error instanceof Error ? error.message : "Abruf fehlgeschlagen";
  }
  const results: Evidence[] = [];
  for (const [office, slug] of bernCandidates) {
    const calendar_url = bernOrigin + bernPath + slug + ".html";
    const base = {
      office_id: officeId("Zivilstandsamt " + office), calendar_url,
      provider: "Kanton Bern · Zivilstand (HTML)",
      active_in_registry: availabilityMvpSources.some(source => source.sourceUrl === calendar_url && source.active),
      public_availability_verified: false,
    };
    let checked = false;
    try {
      if (policyFailure) throw new Error("robots.txt: " + policyFailure);
      // Wait after every response, including robots.txt and failed requests.
      await setTimeout(10_000);
      const html = await readPublicPage(calendar_url, "text/html");
      checked = true;
      const slots = parseGermanPublishedDates(html);
      if (!slots.length) throw new Error("Keine eindeutig datierten Trautage gefunden");
      results.push({ ...base, checked_at: new Date().toISOString(), checked, calendar_status: "published_dates_html",
        confidence: "high", access_requires_login: false, published_days: slots.length,
        reason: "Amtliche HTML-Jahreslisten mit einzeln datierten Trautagen. Ein Datum ohne eindeutige Statusangabe bleibt unbekannt." });
    } catch (error) {
      results.push({ ...base, checked_at: new Date().toISOString(), checked, calendar_status: "unverified",
        confidence: "low", access_requires_login: null,
        reason: error instanceof Error ? error.message : "Prüfung fehlgeschlagen" });
    }
  }
  return results;
}

async function main() {
  const flags = process.argv.slice(2);
  if (flags.some(flag => flag !== "--probe-bern")) throw new Error("Usage: tsx scripts/discover-ch-calendars.ts [--probe-bern]");
  const checked_at = "2026-11-15";
  const evidence: Evidence[] = manualReviews.map(([name, calendar_status, calendar_url, provider, reason]) => ({
    office_id: officeId(name), calendar_status, calendar_url, provider, reason, checked_at,
    confidence: "high", access_requires_login: null, checked: true, public_availability_verified: false,
  }));
  if (flags.includes("--probe-bern")) evidence.push(...await probeBern());

  const byOffice = Map.groupBy(evidence, source => source.office_id);
  const checkedOffices = new Set(evidence.filter(source => source.checked).map(source => source.office_id));
  const verified = evidence.filter(source => source.checked && ["api", "ics", "published_dates_html"].includes(source.calendar_status));
  const verifiedOffices = new Set(verified.map(source => source.office_id));
  const offices = inventory.offices.map(({ canonical_id, name, canton_code, website }) => ({
    canonical_id, name, canton_code, website,
    ...(byOffice.get(canonical_id)?.find(source => source.calendar_status !== "unverified") ?? {
      calendar_status: "unverified", calendar_url: null, checked_at: null, confidence: "low",
      access_requires_login: null, provider: null, public_availability_verified: false,
      reason: name === "Zivilstandskreis Winterthur" ? "Von aktiver Prüfung ausgeschlossen." : "Kein bestätigter Kalendernachweis.",
    }),
  }));
  if (new Set(offices.map(office => office.canonical_id)).size !== inventory.total_offices ||
      offices.length !== inventory.total_offices) throw new Error("Inventar enthält fehlende oder doppelte Amts-IDs");

  const providerGroups = Object.fromEntries([...Map.groupBy(evidence, source => source.provider)].map(([provider, sources]) => [
    provider, { checked: sources.filter(source => source.checked).length,
      verified: sources.filter(source => verified.includes(source)).length,
      statuses: [...new Set(sources.map(source => source.calendar_status))] },
  ]));
  console.log(JSON.stringify({
    inventory: { offices: offices.length, cantons: new Set(offices.map(office => office.canton_code)).size },
    checked_offices: checkedOffices.size,
    checked_websites: new Set(evidence.filter(source => source.checked).map(source => source.calendar_url)).size,
    verified_calendar_sources: verified.length,
    offices_without_verified_calendar_source: offices.length - verifiedOffices.size,
    verified_live_availability_sources: evidence.filter(source => source.public_availability_verified).length,
    activated_calendar_sources: evidence.filter(source => source.active_in_registry).length,
    providers: providerGroups,
    top_20: [
      ...verified.sort((a, b) => Number(a.active_in_registry) - Number(b.active_in_registry) ||
        (b.published_days ?? 0) - (a.published_days ?? 0)),
      ...evidence.filter(source => source.checked && source.calendar_status === "booking"),
    ].slice(0, 20).map(source => ({ ...source, readiness: source.active_in_registry ? "existing" :
      source.calendar_status === "booking" ? "public_endpoint_and_policy_unverified" : "pilot_candidate" })),
    bern_policy: { robots_url: bernRobotsUrl, terms_url: bernTermsUrl, crawl_delay_seconds: 10,
      scope: "Nur einzelne Datumsfakten prüfen; keine HTML-Kopien, Bilder, Buchungsformulare oder externen Links." },
    failed_checks: evidence.filter(source => source.calendar_status === "unverified"),
    evidence,
    offices,
  }, null, 2));
}

void main();
