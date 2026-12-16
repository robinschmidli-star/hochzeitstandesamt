import { z } from "zod";
import { createHash } from "node:crypto";
import { withLocalePath, type Locale } from "./i18n";
import { canonicalVenueId } from "./venue-aliases";
import { vendorPath, type Vendor } from "./vendor-profile";
import { shortlistText } from "./shortlist-copy";
import type { CeremonyVenue } from "./types";

export const shortlistRequest = z.object({
  requestId: z.string().uuid(),
  email: z.string().trim().toLowerCase().email().max(254),
  language: z.enum(["de", "fr", "it", "en"]),
  items: z.array(z.object({ type: z.enum(["venue", "vendor"]), id: z.string().uuid() }).strict()).min(1).max(100),
}).strict();
export type ShortlistRequest = z.infer<typeof shortlistRequest>;
export type ShortlistEntry = { type: "venue" | "vendor"; id: string; name: string; location: string; categories: string[]; path: string };

export function resolveShortlist(items: ShortlistRequest["items"], venues: CeremonyVenue[], vendors: Vendor[], locale: Locale): ShortlistEntry[] {
  const seen = new Set<string>();
  return items.flatMap<ShortlistEntry>(item => {
    const id = item.type === "venue" ? canonicalVenueId(item.id) : item.id;
    const key = `${item.type}:${id}`;
    if (seen.has(key)) return [];
    seen.add(key);
    if (item.type === "venue") {
      const venue = venues.find(v => v.canonicalId === id);
      if (!venue) throw new Error("unavailable_item");
      return [{ type: "venue" as const, id, name: venue.traulokal_name, location: venue.ort, categories: [], path: withLocalePath(`/trauort/${venue.slug}`, locale) }];
    }
    const vendor = vendors.find(v => v.id === id);
    if (!vendor) throw new Error("unavailable_item");
    return [{ type: "vendor" as const, id, name: vendor.name, location: [...new Set(vendor.locations.map(l => l.city))].join(" · "), categories: vendor.categories, path: withLocalePath(vendorPath(vendor), locale) }];
  });
}

// Scope retry identity to the validated recipient, locale and selection. An unrelated
// request cannot reuse an ID to change the email body accepted by the provider.
export function shortlistIdentity(data: ShortlistRequest) {
  const items = data.items.map(i => `${i.type}:${i.type === "venue" ? canonicalVenueId(i.id) : i.id}`).sort();
  const hash = createHash("sha256").update(JSON.stringify([data.requestId, data.email, data.language, [...new Set(items)]])).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

export function shortlistEmail(entries: ShortlistEntry[], locale: Locale, baseUrl: string, categoryName: (category: string) => string) {
  const origin = new URL(baseUrl).origin;
  const esc = (value: string) => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const sections = (["venue", "vendor"] as const).map(type => {
    const selected = entries.filter(entry => entry.type === type);
    const title = shortlistText(locale, type === "venue" ? "venues" : "vendors");
    const rows = selected.map(entry => {
      const context = [entry.location, ...entry.categories.map(categoryName)].filter(Boolean).join(" · ");
      return { text: `${entry.name}${context ? ` — ${context}` : ""}\n${origin}${entry.path}`, html: `<li><a href="${esc(origin + entry.path)}">${esc(entry.name)}</a>${context ? `<br>${esc(context)}` : ""}</li>` };
    });
    return { text: selected.length ? `${title}\n\n${rows.map(r => r.text).join("\n\n")}` : "", html: selected.length ? `<h2>${esc(title)}</h2><ul>${rows.map(r => r.html).join("")}</ul>` : "" };
  });
  return {
    subject: `${shortlistText(locale, "subject")} | hochzeitstandesamt.ch`,
    text: [shortlistText(locale, "intro"), ...sections.map(s => s.text), shortlistText(locale, "selectionNote")].filter(Boolean).join("\n\n"),
    html: `<html lang="${locale}"><body><h1>${esc(shortlistText(locale, "subject"))}</h1><p>${esc(shortlistText(locale, "intro"))}</p>${sections.map(s => s.html).join("")}<p>${esc(shortlistText(locale, "selectionNote"))}</p></body></html>`,
  };
}
