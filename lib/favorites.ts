export const favoriteStorageKey = "hs_favorite_venues";
export const vendorFavoriteStorageKey = "hs_favorite_vendors";
export const favoritesChanged = "hs_favorites_changed";
export type FavoriteType = "venue" | "vendor";
export type FavoriteRef = { type: FavoriteType; id: string };
// Keep the original venue array intact for older components and browser tabs.
export function createFavoritesStore(storage: () => Pick<Storage, "getItem" | "setItem">) {
  const memory: Record<FavoriteType, string[]> = { venue: [], vendor: [] };
  const unavailable = new Set<FavoriteType>();
  const key = (type: FavoriteType) => type === "venue" ? favoriteStorageKey : vendorFavoriteStorageKey;
  return {
    read(type: FavoriteType = "venue") {
      if (unavailable.has(type)) return memory[type];
      try { const value: unknown = JSON.parse(storage().getItem(key(type)) ?? "[]"); if (Array.isArray(value)) memory[type] = [...new Set(value.filter((id): id is string => typeof id === "string"))]; }
      catch { /* Retain the temporary selection. */ }
      return memory[type];
    },
    all(): FavoriteRef[] { return (["venue", "vendor"] as const).flatMap(type => this.read(type).map(id => ({ type, id }))); },
    isTemporary() { return unavailable.size > 0; },
    toggle(id: string, type: FavoriteType = "venue") {
      const ids = new Set(this.read(type)); const added = !ids.has(id); if (added) ids.add(id); else ids.delete(id);
      memory[type] = [...ids]; let persisted = false;
      try { storage().setItem(key(type), JSON.stringify(memory[type])); persisted = true; unavailable.delete(type); } catch { unavailable.add(type); }
      return { added, persisted };
    }
  };
}
export const favorites = createFavoritesStore(() => localStorage);

