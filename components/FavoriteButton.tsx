"use client";

import Link from "next/link";
import { useState } from "react";
import { track } from "./Analytics";
import { useFavorites } from "./useFavorites";
import { favorites, favoritesChanged, type FavoriteType } from "@/lib/favorites";
import { withLocalePath, type Locale } from "@/lib/i18n";
import { planningText } from "@/lib/planning-copy";

export function FavoriteButton({ venueId, entityType = "venue", locale, compact, remove }: {
  venueId: string; entityType?: FavoriteType; locale: Locale; compact?: boolean; remove?: string;
}) {
  const items = useFavorites();
  const saved = items.some(item => item.id === venueId && item.type === entityType);
  const [feedback, setFeedback] = useState(false);
  const t = (key: Parameters<typeof planningText>[1]) => planningText(locale, key);

  function toggle() {
    if (remove && !favorites.read(entityType).includes(venueId)) return;
    const { added } = favorites.toggle(venueId, entityType);
    const refs = favorites.all();
    window.dispatchEvent(new Event(favoritesChanged));
    setFeedback(added);
    const props = { entity_type: entityType, entity_id: venueId, selection_count: refs.length,
      ...(entityType === "venue" ? { venue_id: venueId } : { vendor_id: venueId }) };
    track(!added ? "favorite_removed" : entityType === "vendor" ? "vendor_favorite_added" : "favorite_added", props);
    if (!added) return;
    if (entityType === "venue" && favorites.read().length === 1) track("first_venue_favorite_added", props);
    if (refs.length === 2) track("second_favorite_added", props);
  }

  return <div className="grid justify-items-start gap-1">
    <button type="button" aria-pressed={remove ? undefined : saved} onClick={toggle}
      className={`focus-ring inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${remove ? "text-sage underline" : saved ? "bg-sage text-white" : "border border-sage/30 bg-white text-sage"}`}>
      {!remove && <span aria-hidden="true" className="text-xl leading-none">{saved ? "♥" : "♡"}</span>}
      {remove ?? (saved ? t("saved") : t(compact ? "compact" : "add"))}
    </button>
    {!remove && <div role="status" className="text-xs leading-5 text-soft-ink">
      {feedback && saved ? <>
        <Link href={withLocalePath("/merkliste", locale)} className="focus-ring font-semibold text-sage underline">
          {items.length === 1 ? t(entityType === "venue" ? "firstVenue" : "firstVendor") : items.length} · {items.length >= 2 ? t("email") : t("view")} →
        </Link>
        {favorites.temporary() && <p>{t("temporary")}</p>}
      </> : !compact && t("account")}
    </div>}
  </div>;
}
