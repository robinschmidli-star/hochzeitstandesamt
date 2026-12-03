"use client";

import Link from "next/link";
import { favorites, favoritesChanged, type FavoriteRef, type FavoriteType } from "@/lib/favorites";
import { useFavorites } from "./useFavorites";

type Entry = { name: string; href: string };
export function Shortlist({ entries, labels, directory }: {
  entries: Record<FavoriteType, Record<string, Entry>>;
  labels: { title: string; empty: string; remove: string; unavailable: string; directory: string };
  directory: string;
}) {
  const items = useFavorites();
  function remove(item: FavoriteRef) {
    if (favorites.read(item.type).includes(item.id)) favorites.toggle(item.id, item.type);
    window.dispatchEvent(new Event(favoritesChanged));
  }

  return (
    <main className="mx-auto grid max-w-4xl gap-5 px-4 py-10 sm:px-6">
      <h1 className="text-4xl font-semibold">{labels.title}</h1>
      {items.length === 0 ? <p>{labels.empty}</p> : (
        <ul className="grid gap-3">
          {items.map(item => {
            const entry = Object.hasOwn(entries[item.type], item.id) ? entries[item.type][item.id] : undefined;
            return (
              <li key={`${item.type}:${item.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-linen bg-white p-4">
                {entry ? <Link className="focus-ring text-sage underline" href={entry.href}>{entry.name}</Link> : <span>{labels.unavailable}</span>}
                <button className="focus-ring text-sm underline" type="button" onClick={() => remove(item)}>{labels.remove}</button>
              </li>
            );
          })}
        </ul>
      )}
      <Link className="focus-ring w-fit text-sage underline" href={directory}>{labels.directory}</Link>
    </main>
  );
}
