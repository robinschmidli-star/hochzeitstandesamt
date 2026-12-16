"use client";

import { useEffect, useState } from "react";
import { track } from "@/components/Analytics";
import Link from "next/link";
import { shortlistText } from "@/lib/shortlist-copy";
import { isLocale, withLocalePath } from "@/lib/i18n";

import { favorites, favoritesChanged, type FavoriteType } from "@/lib/favorites";

export function FavoriteButton({ venueId, venueSlug, labels, entityType = "venue" }: {
  venueId: string;
  entityType?: FavoriteType;
  venueSlug: string;
  labels: { add: string; remove: string; saved: string };
}) {
  const [saved, setSaved] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; href: string; label: string; temporary: string } | null>(null);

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
    const { added, persisted } = favorites.toggle(venueId, entityType);
    setSaved(added);
    window.dispatchEvent(new Event(favoritesChanged));
    const rawLocale = document.documentElement.lang.split("-")[0];
    const locale = isLocale(rawLocale) ? rawLocale : "de";
    setFeedback({ message: shortlistText(locale, added ? "added" : "removed"), href: withLocalePath("/merkliste", locale), label: shortlistText(locale, "view"), temporary: persisted ? "" : shortlistText(locale, "temporary") });
    track(added ? "favorite_added" : "favorite_removed", { entity_type: entityType, ...(entityType === "venue" ? { venue_id: venueId, venue_slug: venueSlug } : { vendor_id: venueId }) });
  }
  return <div className="grid gap-2"><button type="button" aria-pressed={saved} aria-label={saved ? labels.remove : labels.add} onClick={toggle}
    className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-lg border border-sage/20 bg-white px-4 py-2 text-sm font-semibold text-sage">
    <span aria-hidden="true">{saved ? "♥" : "♡"}</span>{saved ? labels.saved : labels.add}
  </button>{feedback ? <p role="status" className="max-w-sm text-xs leading-5 text-soft-ink">{feedback.message}. <Link className="focus-ring text-sage underline" href={feedback.href}>{feedback.label}</Link>{feedback.temporary ? <span className="block">{feedback.temporary}</span> : null}</p> : null}</div>;
}

