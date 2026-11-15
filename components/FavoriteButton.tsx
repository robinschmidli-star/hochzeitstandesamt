"use client";

import { useEffect, useState } from "react";
import { track } from "@/components/Analytics";

import { favorites, favoritesChanged, type FavoriteType } from "@/lib/favorites";

export function FavoriteButton({ venueId, venueSlug, labels, entityType = "venue" }: {
  venueId: string;
  entityType?: FavoriteType;
  venueSlug: string;
  labels: { add: string; remove: string; saved: string };
}) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => setSaved(favorites.read(entityType).includes(venueId));
    sync();
    window.addEventListener(favoritesChanged, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(favoritesChanged, sync);
      window.removeEventListener("storage", sync);
    };
  }, [entityType, venueId]);

  function toggle() {
    const { added } = favorites.toggle(venueId, entityType);
    setSaved(added);
    window.dispatchEvent(new Event(favoritesChanged));
    if (entityType === "venue") {
      track(added ? "favorite_added" : "favorite_removed", { venue_id: venueId, venue_slug: venueSlug });
    }
  }
  return <button type="button" aria-pressed={saved} aria-label={saved ? labels.remove : labels.add} onClick={toggle}
    className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-lg border border-sage/20 bg-white px-4 py-2 text-sm font-semibold text-sage">
    <span aria-hidden="true">{saved ? "♥" : "♡"}</span>{saved ? labels.saved : labels.add}
  </button>;
}
