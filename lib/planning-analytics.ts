import { analyticsPath } from "./analytics-policy";
import { eventProperties, type ReportEvent } from "./analytics-summary";
import type { SelectionMetrics } from "./selection-metrics";

const engagedActions = new Set(["search_started", "search_filter_changed", "favorite_added", "vendor_favorite_added", "favorite_removed",
  "shortlist_opened", "comparison_opened", "selection_email_form_opened", "selection_email_requested",
  "selection_shared", "external_link_clicked", "availability_clicked", "related_venue_clicked"]);

export function planningFunnel(rows: ReportEvent[], mail?: SelectionMetrics) {
  const excluded = { internal: 0, test: 0, bot: 0, suspicious: 0, historical: 0 };
  const groups = new Map<string, ReportEvent[]>();
  for (const row of rows) {
    const props = eventProperties(row);
    if (props.traffic_type === "test") { excluded.test++; continue; }
    if (props.traffic_type === "bot") { excluded.bot++; continue; }
    if (props.traffic_type === "internal" || row.path && !analyticsPath(row.path)) { excluded.internal++; continue; }
    if (props.traffic_type === "suspicious") { excluded.suspicious++; continue; }
    if (props.planning_revision !== 1 || !row.visitorHash || !row.sessionId || !row.occurredAt) { excluded.historical++; continue; }
    const key = row.visitorHash + ":" + row.sessionId;
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  const visitors = new Set<string>(), one = new Set<string>(), two = new Set<string>(), returning = new Set<string>();
  const users = new Map<string, Set<string>>();
  let engaged = 0, views = 0, sessions = 0;
  for (const events of groups.values()) {
    const pages = events.filter(e => e.eventName === "page_view").sort((a,b) => +a.occurredAt! - +b.occurredAt!);
    if (pages.some((e, i) => i >= 60 && +e.occurredAt! - +pages[i-60].occurredAt! < 60000)) {
      excluded.suspicious += events.length;
      continue;
    }
    sessions++;
    if (pages.length >= 2 || events.some(e => engagedActions.has(e.eventName))) {
      engaged++;
      views += events.filter(e => e.eventName === "venue_opened").length;
    }
    for (const event of events) {
      const { visitorHash: id, eventName: name } = event;
      visitors.add(id);
      const set = users.get(name) ?? new Set<string>();
      set.add(id);
      users.set(name, set);
      if (name === "returning_visitor") returning.add(id);
      if (name === "page_view" || name === "favorite_added" || name === "vendor_favorite_added" || name === "favorite_removed") {
        const count = Number(eventProperties(event).selection_count);
        if (count >= 1) one.add(id);
        if (count >= 2) two.add(id);
      }
    }
  }
  const size = (key: string) => users.get(key)?.size ?? 0;
  return { selection_email_delivered: mail?.delivered, visitors: visitors.size, sessions, engaged, views, one: one.size, two: two.size, returning: returning.size,
    shortlist: size("shortlist_opened"), comparison: size("comparison_opened"), form: size("selection_email_form_opened"),
    requested: size("selection_email_requested"), profiles: size("vendor_profile_opened"), websites: size("vendor_website_clicked"),
    contact: size("vendor_contact_started"), excluded, mail };
}

export function renderPlanningFunnel(f: ReturnType<typeof planningFunnel>) {
  const rate = (n: number, d: number) => d ? (100 * n / d).toFixed(1) + "%" : "–";
  const e = f.excluded, m = f.mail;
  const rows: [string, number][] = [
    ["Mindestens ein Favorit", f.one], ["Mindestens zwei Favoriten", f.two], ["Merkliste geöffnet", f.shortlist],
    ["Vergleich geöffnet", f.comparison], ["Auswahlformular geöffnet", f.form], ["Auswahl angefordert", f.requested],
    ["Wiederkehrend", f.returning], ["Anbieterprofil", f.profiles], ["Anbieterwebsite", f.websites], ["Anbieterkontakt per Telefon- oder E-Mail-Link", f.contact]
  ];
  return "<h2>Hochzeitsplanung und Wiederkehr</h2>" + (f.sessions ?
    `<p>${f.visitors} erfasste Browser in ${f.sessions} Sitzungen. Davon ${f.engaged} engagiert (${rate(f.engaged,f.sessions)} der Sitzungen).
    Trauortaufrufe je engagierter Sitzung · ${f.engaged ? (f.views / f.engaged).toFixed(2) : "–"}. Aktive Zeit nicht zuverlässig gemessen.</p>
    <table><tr><th>Schritt</th><th>Browser</th><th>Anteil aller erfassten Browser</th></tr>
    ${rows.map(([label,n]) => `<tr><td>${label}</td><td>${n}</td><td>${rate(n,f.visitors)}</td></tr>`).join("")}</table>
    <p>Engagiert ab zwei Seitenaufrufen oder einer gezielten Aktion. Stufen können sich überschneiden. Unmarkierte Tests und Bots bleiben möglich.</p>`
    : "<p>Keine auswertbaren Sitzungen mit neuer Messung.</p>") +
    (m ? `<h3>Auswahlversand nach Anforderungsdatum</h3><p>${m.contacts} eindeutige Adressen · ${m.requests} gespeicherte Anforderungen · ${m.accepted} vom Versanddienst angenommen (${rate(m.accepted,m.requests)} der Anforderungen) · ${f.selection_email_delivered} Zustellungen bestätigt (${rate(m.delivered,m.accepted)} der Annahmen) · ${m.failed} fehlgeschlagen. Davon getrennt erfasste Anbietersuchen · ${m.vendorRequests}.</p>`
    : "<p>Versanddaten nicht verfügbar oder ausserhalb der Aufbewahrungsfrist.</p>") +
    `<p>Ausgeschlossene Ereignisse · intern ${e.internal}, Tests ${e.test}, Bots ${e.bot}, auffällig ${e.suspicious}, ohne Messgrundlage ${e.historical}. Vor dem Speichern blockierter Traffic ist nicht zählbar.</p>`;
}
