import type { FavoriteRef } from "./favorites";
import type { SafeMedia } from "./safe-media";
import { canonicalVenueId } from "./venue-aliases";

export type Fact = { label: string; value?: string; href?: string; booking?: boolean };
export type SelectionItem = FavoriteRef & {
  name: string; href: string; place: string; category?: string; photo?: SafeMedia; facts: Fact[];
};

export function selectionHash(refs: FavoriteRef[]) {
  return "#selection=" + refs.map(r => (r.type === "venue" ? "v" : "p") + r.id).join(",");
}

export function sharedSelection(hash: string): FavoriteRef[] | null {
  if (!hash.startsWith("#selection=")) return null;
  const parts = hash.slice(11).split(",");
  if (parts.length > 50 || parts.some(part => !/^[vp][\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(part))) return [];
  const result = new Map<string, FavoriteRef>();
  for (const part of parts) {
    const type = part[0] === "v" ? "venue" : "vendor";
    const raw = part.slice(1).toLowerCase();
    const id = type === "venue" ? canonicalVenueId(raw) : raw;
    result.set(type + id, { type, id });
  }
  return [...result.values()];
}
