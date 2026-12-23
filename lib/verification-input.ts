/** Shared, browser-safe validation for authority verification forms. */
export const booleanFields = new Set(['official_ceremony_possible', 'indoor', 'outdoor', 'wheelchair_accessible', 'reservation_required']);
export const numberFields = new Set(['capacity_min', 'capacity_max']);
export const scheduleFields = new Set(['ceremony_days', 'ceremony_times']);
export const extraVenueFields = ['parking', 'fees', 'accessibility_notes', 'capacity_notes', 'notes'] as const;
export function sameValue(a: unknown, b: unknown): boolean {
  if (a == null && b == null) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => sameValue(v, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const aa = a as Record<string, unknown>, bb = b as Record<string, unknown>;
    return Object.keys(aa).length === Object.keys(bb).length && Object.keys(aa).every(k => Object.hasOwn(bb, k) && sameValue(aa[k], bb[k]));
  }
  return a === b;
}
export function knownValue(value: unknown): boolean {
  if (value == null || value === '') return false;
  if (Array.isArray(value)) return value.some(knownValue);
  if (typeof value === 'object') return Object.values(value).some(knownValue);
  return true;
}
export function placeholderName(name: string): boolean {
  return /offizielle liste noch zu prüfen|noch zu (?:prüfen|recherchieren)|platzhalter|placeholder|^traulokale (?:des|der) /i.test(name);
}
export function inputText(value: unknown): string {
  return value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
}
export function normalizeInput(field: string, value: unknown): unknown {
  if (value == null || value === '') return null;
  if (booleanFields.has(field)) {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    throw new Error('boolean');
  }
  if (numberFields.has(field)) {
    if (typeof value !== 'number' && typeof value !== 'string') throw new Error('number');
    const count = typeof value === 'string' ? /^(\d+)(?:\s+(?:Personen|Gäste|Personnes|Invités|Persone|Ospiti))?$/i.exec(value.trim()) : null;
    const n = count ? Number(count[1]) : value;
    if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0 || n > 100000) throw new Error('number');
    return n;
  }
  if (scheduleFields.has(field)) {
    // Keep existing structured values intact; accept ordinary human text too.
    if (typeof value === 'object') {
      if (JSON.stringify(value).length > 10000) throw new Error('length');
      return value;
    }
    if (typeof value !== 'string' || value.length > 10000) throw new Error('text');
    const text = value.trim();
    if (/^[\[{]/.test(text)) { try { const parsed = JSON.parse(text); if (parsed && typeof parsed === 'object') return parsed; } catch { /* free text, not a JSON editor */ } }
    return text || null;
  }
  if (typeof value !== 'string' || value.length > 10000) throw new Error('text');
  const text = value.trim();
  if (!text) return null;
  if (['website', 'booking_url', 'information_url'].includes(field)) {
    try { const url = new URL(text); if (!['http:', 'https:'].includes(url.protocol)) throw new Error(); } catch { throw new Error('url'); }
  }
  if (field === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) throw new Error('email');
  return text;
}
export function expiryAfterDays(days = 30, now = new Date()): Date {
  if (!Number.isInteger(days) || days < 1 || days > 365) throw new Error('invalid_days');
  return new Date(now.getTime() + days * 86400000);
}

export function snapshotIssues(venues: Array<{id:string;name:string;entityType?:string;fields?:Record<string,unknown>}>) {
  const issues: string[] = [];
  if (!venues.some(venue => venue.entityType !== 'civil_registry_office')) issues.push('no_venues');
  const seen = new Map<string, string>();
  for (const venue of venues) {
    if (placeholderName(venue.name)) issues.push(`placeholder:${venue.id}`);
    for (const field of ['website','booking_url','information_url']) {
      const value=venue.fields?.[field];
      if (knownValue(value)) { try { normalizeInput(field,value); } catch { issues.push(`invalid_url:${venue.id}:${field}`); } }
    }
    const key=(venue.entityType ?? 'wedding_venue')+':'+venue.name.normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/g,' ');
    if (seen.has(key) && seen.get(key) !== venue.id) issues.push(`duplicate_name:${venue.id}`);
    seen.set(key,venue.id);
  }
  return issues;
}

export function displayInput(field: string, value: unknown, labels: Record<string,string>): string {
  if (!scheduleFields.has(field) || value == null || typeof value !== 'object') return inputText(value);
  const describe = (v:unknown):string => Array.isArray(v) ? v.map(describe).join('; ') : v && typeof v === 'object' ? Object.entries(v).map(([k,x]) => `${labels[`verification.day.${k}`] ?? k}: ${describe(x)}`).join('; ') : v === true ? labels['common.yes'] : v === false ? labels['common.no'] : v == null ? labels['verify.missing'] : String(v);
  if (Array.isArray(value)) return value.map(v => typeof v === 'string' ? labels[`verification.day.${v}`] ?? v : describe(v)).join('; ');
  return describe(value);
}
