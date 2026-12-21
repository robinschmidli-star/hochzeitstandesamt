"use client";
import { useEffect, useState } from "react";
import { favorites, favoritesChanged, favoriteStorageKey, vendorFavoriteStorageKey, type FavoriteRef } from "@/lib/favorites";
export function useFavorites() {
  const [items, setItems] = useState<FavoriteRef[]>([]);
  useEffect(() => {
    const update = () => setItems(favorites.all());
    const storage = (event: StorageEvent) => { if ([favoriteStorageKey, vendorFavoriteStorageKey, null].includes(event.key)) update(); };
    update(); window.addEventListener("pageshow", update); window.addEventListener(favoritesChanged, update); window.addEventListener("storage", storage);
    return () => { window.removeEventListener("pageshow", update); window.removeEventListener(favoritesChanged, update); window.removeEventListener("storage", storage); };
  }, []);
  return items;
}
