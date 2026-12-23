import { regionalCalendarSources } from "./mvp-sources";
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

// Bern's robots.txt requires 10 seconds between request starts.
let nextBernRequestAt = 0;

const officialPublishedDatesHtmlConnector: AvailabilityConnector = {
  key: "official-published-dates-html",
  async fetch(source, startRequest) {
    if (new URL(source.sourceUrl).hostname === "www.zivilstand.sid.be.ch") {
      // Recheck after waking, even if several timers fired together.
      while (Date.now() < nextBernRequestAt) {
        await new Promise(resolve => setTimeout(resolve, nextBernRequestAt - Date.now()));
      }
      nextBernRequestAt = Date.now() + 10_000;
    }
    const response = await fetch(source.sourceUrl, {
      signal: startRequest(),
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

const frenchMonths = [
  "janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
  "septembre", "octobre", "novembre", "décembre",
];

// Identify the date list by its own introduction, never by a date elsewhere on the page.
// A year in the introduction also constrains any explicit years in the rows.
const publishedLists = [
  ["Samstagtermine", /<td>\s*Samstagtermine (20\d{2})\s*<\/td>\s*<\/tr>\s*<tr>\s*<td>/gi, 6],
  ["Samstagstrauungen", /<h2>\s*Samstagstrauungen (20\d{2})\s*<\/h2>/gi, 6],
  ["Rathaus in Sursee", /<p>[^<]*Samstag im Rathaus in Sursee heiraten\?\s*<\/p>\s*<p>[^<]*Ziviltrauungen an folgenden Samstagen an:\s*<\/p>/gi, 6],
  ["Meile-Stübli", /<p>\s*Im (20\d{2}) sind an folgenden Freitagen Trauungen in Meilen im Meile-Stübli im Gasthof Löwen geplant:\s*<\/p>/gi, 5],
  ["Untervogthaus", /<p>\s*Im (20\d{2}) führen wir an folgenden Samstagen Trauungen im Untervogthaus in Männedorf durch:\s*<\/p>/gi, 6],
  ["Trauung am Samstag", /In den Sommermonaten trauen wir in Wädenswil an folgenden Samstagen:\s*<\/p>/gi, 6],
] as const;

function regionalCalendar(source: AvailabilitySourceRecord) {
  const entry = regionalCalendarSources.find(s => s.targetSlug === source.targetSlug &&
    s.targetType === source.targetType && s.targetCanonicalId === source.targetCanonicalId &&
    s.sourceUrl === source.sourceUrl);
  if (!entry) throw new AvailabilitySourceError("Unrecognized regional calendar");
  return entry.metadata;
}

function parseRegionalDates(html: string, source: AvailabilitySourceRecord) {
  const { jurisdiction, section } = regionalCalendar(source);
  // Retain the boundaries between rooms, years, list items and table cells.
  const markup = html
    .replace(/<!--[\s\S]*?-->|<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<\/?(?:span|strong|b|a|div|em|u|i)\b[^>]*>/gi, "")
    .replace(/<([a-z0-9]+)\b[^>]*>/gi, "<$1>")
    .replace(/&nbsp;|&#160;|\u00a0/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ");
  const dates = new Map<string, NormalizedAvailabilitySlot>();
  const invalid = () => new AvailabilitySourceError("Unexpected published wedding date or section");
  // An unparsed day in an otherwise valid block must not silently disappear.
  function fields(block: string, pattern: RegExp) {
    const values = Array.from(block.matchAll(pattern), match => decodeHtml(match[1])).filter(Boolean);
    if (!values.length || decodeHtml(block.replace(pattern, ""))) throw invalid();
    return values;
  }
  const schedule = markup.replace(/<br\s*\/?>/gi, " ").replace(/<p>\s*<\/p>/gi, " ");
  function add(year: number, month: number, day: number, full: boolean, weekday?: number) {
    const date = new Date(Date.UTC(year, month, day));
    if (!year || date.getUTCFullYear() !== year || date.getUTCMonth() !== month ||
        date.getUTCDate() !== day || (weekday !== undefined && date.getUTCDay() !== weekday)) throw invalid();
    const key = isoDate(date);
    if (dates.get(key)?.status === "unavailable") return;
    dates.set(key, { externalKey: key, date, precision: "published_wedding_day",
      status: full ? "unavailable" : "unknown", rawReference: key });
  }

  if (jurisdiction === "JU") {
    const room = markup.split(/<h[1-6]>/i).find(part => decodeHtml(part.split("</h4>")[0]) === section);
    const row = room?.match(/<th>\s*Dates de cérémonie\s*<\/th>(.*?)<\/tr>/i)?.[1];
    let year = 0;
    for (const line of (row ?? "").split(/<br>|<\/p>/i).map(decodeHtml).filter(Boolean)) {
      if (/^Les (?:vendredis|samedis) suivants\s*:/i.test(line)) { year = 0; continue; }
      if (/^20\d{2}$/.test(line)) { year = Number(line); continue; }
      const m = line.match(/^(\d{1,2}(?:(?:,\s*| et )\d{1,2})*) ([a-zéû]+)( \(complet\))?$/i);
      if (!m || (m[3] && /\D/.test(m[1]))) throw invalid();
      for (const day of m[1].split(/,\s*| et /)) {
        add(year, frenchMonths.indexOf(m[2].toLowerCase()), Number(day), !!m[3]);
      }
    }
  } else if (jurisdiction === "GE") {
    // Lancy publishes a rotation across four communes, not individual room availability.
    const rest = schedule.replace(/<(h[1-6])>\s*(20\d{2})\s*<\/\1>\s*<ul>(.*?)<\/ul>/gi, (block, _, year, list) => {
      if (!/:\s*samedi/i.test(list)) return block;
      for (const item of fields(list, /<li>(.*?)<\/li>/gi)) {
        const m = item.match(/^(?:Lancy|Bardonnex|Perly-Certoux|Plan-les-Ouates)\s*:\s*samedi (\d{1,2}) ([a-zéû]+) (20\d{2})( \(complet\))?$/i);
        if (!m || m[3] !== year) throw invalid();
        add(Number(year), frenchMonths.indexOf(m[2].toLowerCase()), Number(m[1]), !!m[4], 6);
      }
      return "";
    });
    if (/\bsamedi\s+\d/i.test(decodeHtml(rest))) throw invalid();
  } else {
    function germanDay(value: string, year: string, weekday: number) {
      const m = decodeHtml(value).match(/^(?:(Freitag|Samstag),?\s+)?(\d{1,2})\.\s+([a-zä]+) (20\d{2})( \(ausgebucht\))?$/i);
      if (!m || m[4] !== year || (m[1] && (m[1].toLowerCase() === "freitag" ? 5 : 6) !== weekday)) throw invalid();
      add(Number(year), MONTHS[m[3].toLowerCase()], Number(m[2]), !!m[5], weekday);
    }
    const list = publishedLists.find(([name]) => name === section);
    if (list) {
      const [, intro, weekday] = list;
      const matches = [...schedule.matchAll(intro)];
      if (matches.length !== 1) throw invalid();
      const [heading] = matches;
      const year = heading[1];
      const tail = schedule.slice(heading.index + heading[0].length);
      const cell = section === "Samstagtermine";
      const block = tail.match(cell ? /^\s*(.*?)<\/td>/i : /^\s*<ul>(.*?)<\/ul>/i);
      if (!block) throw invalid();
      const rest = tail.slice(block[0].length);
      if (cell ? !/^\s*<\/tr>\s*(?:<\/tbody>\s*)?<\/table>/i.test(rest)
        : /^\s*(?:<hr>\s*)*<(?:ul|ol|li|table)>/i.test(rest)) throw invalid();
      for (const item of fields(block[1], cell ? /<p>(.*?)<\/p>/gi : /<li>(.*?)<\/li>/gi)) {
        const rowYear = item.match(/\b20\d{2}\b/)?.[0];
        const expectedYear = year ?? rowYear;
        if (!expectedYear) throw invalid();
        const day = rowYear ? item : item.replace(/( \(ausgebucht\))?$/i, " " + year + "$1");
        germanDay(day, expectedYear, weekday);
      }
    } else if (jurisdiction === "LU") {
      // Willisau publishes one row per Saturday, followed by the named venues.
      const parts = schedule.split(/<p>\s*Samstagstrauungen\s*<\/p>/i);
      if (parts.length !== 2) throw invalid();
      const calendar = parts[1].split(/<p>\s*Spezielle Daten\s*<\/p>/i);
      if (calendar.length !== 2) throw invalid();
      let year = "";
      for (const row of fields(calendar[0], /<p>(.*?)<\/p>/gi)) {
        if (/^20\d{2}$/.test(row)) { year = row; continue; }
        const m = row.match(/^Samstag,\s*(\d{1,2}\.\s+[a-zä]+)\s+(.+)$/i);
        if (!m || !year) throw invalid();
        const venues = m[2].split(/\s*,\s*/);
        if (venues.some(v => v.includes(section) && v !== section)) throw invalid();
        if (venues.includes(section)) germanDay(m[1] + " " + year, year, 6);
      }
    } else if (jurisdiction === "UR") {
      const rest = schedule.replace(/Suworov-Haus/g, "Suworow-Haus").replace(
        /<p>\s*Verfügbare Daten "([^"]+)" im Jahr (20\d{2})\s*:\s*<\/p>((?:\s*<table>.*?<\/table>)+)/gi,
        (block, name, year, tables, offset, page) => {
          if (name !== section) return block;
          for (const cell of fields(tables, /<td>(.*?)<\/td>/gi)) germanDay(cell, year, 5);
          // A new separator can detach a second table from the same year's heading.
          const tail = page.slice(offset + block.length).split(/Verfügbare Daten "/i, 1)[0];
          if (/\b\d{1,2}\.\s+[a-zä]+\s+20\d{2}\b/i.test(decodeHtml(tail))) throw invalid();
          return "";
        });
      if (decodeHtml(rest).includes('Verfügbare Daten "' + section + '"')) throw invalid();
    } else if (jurisdiction === "SG") {
      const rest = schedule.replace(
        /<p>\s*Im Jahr (20\d{2}) werden im ([^<]+?) folgende (Freitag|Samstag)strauungen angeboten\s*:\s*<\/p>\s*<ul>(.*?)<\/ul>/gi,
        (block, year, name, day, list) => {
          if (name !== section) return block;
          for (const item of fields(list, /<li>(.*?)<\/li>/gi)) germanDay(item, year, day === "Freitag" ? 5 : 6);
          return "";
        });
      if (decodeHtml(rest).includes(section + " folgende")) throw invalid();
    } else if (jurisdiction === "ZH") {
      const parts = schedule.split(/<h2>\s*Ziviltrauung Samstag\s*<\/h2>/i);
      if (parts.length !== 2) throw invalid();
      const block = parts[1].split(/<h[1-6]>/i, 1)[0];
      const intro = block.match(/^\s*<p>[^<]*Samstagstermine[^<]*<\/p>/i);
      if (!intro) throw invalid();
      // Only adjacent tables share the year. A detached continuation is ambiguous.
      let rest = block.slice(intro[0].length).trimStart();
      let year = "";
      while (/^<table>/i.test(rest)) {
        const table = rest.match(/^<table>(.*?)<\/table>/i);
        if (!table || /<table>/i.test(table[1])) throw invalid();
        for (const field of fields(table[1], /<td>(.*?)<\/td>/gi)) {
          if (/^20\d{2}$/.test(field)) year = field;
          else germanDay(field, year, 6);
        }
        rest = rest.slice(table[0].length).trimStart();
      }
      if (/<\/?(?:table|tr|th|td)>/i.test(rest) || /\b\d{1,2}\.\s+[a-zä]+\s+20\d{2}\b/i.test(decodeHtml(rest))) throw invalid();
    }
  }
  if (!dates.size) throw invalid();
  return [...dates.values()].sort((a, b) => a.date.getTime() - b.date.getTime());
}

const regionalConnector: AvailabilityConnector = {
  key: "regional-published-dates-html",
  async fetch(source, startRequest) {
    regionalCalendar(source);
    return officialPublishedDatesHtmlConnector.fetch(source, startRequest);
  },
  async normalize(payload, source) {
    return parseRegionalDates(payload, source);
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
  [regionalConnector.key, regionalConnector],
  [manualConnector.key, manualConnector],
]);

export function getAvailabilityConnector(source: AvailabilitySourceRecord) {
  const connector = connectors.get(source.connectorKey);
  if (!connector) throw new AvailabilitySourceError("Unknown availability connector");
  return connector;
}

export const availabilityConnectorKeys = [...connectors.keys()];
