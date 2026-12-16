"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { favorites, favoritesChanged, type FavoriteRef, type FavoriteType } from "@/lib/favorites";
import { shortlistText } from "@/lib/shortlist-copy";
import type { Locale } from "@/lib/i18n";
import { track } from "./Analytics";
import { useFavorites } from "./useFavorites";

type Entry = { name: string; href: string; location: string; category: string };
export function Shortlist({ entries, labels, directory, locale }: {
  entries: Record<FavoriteType, Record<string, Entry>>;
  labels: { title: string; empty: string; remove: string; unavailable: string; directory: string };
  directory: string;
  locale: Locale;
}) {
  const items = useFavorites();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [accepted, setAccepted] = useState(false);
  const sending = useRef(false);
  const attempt = useRef<{ selection: string; email: string; id: string } | null>(null);
  const t = (key: Parameters<typeof shortlistText>[1]) => shortlistText(locale, key);
  const known = items.filter(item => Object.hasOwn(entries[item.type], item.id));
  const selection = JSON.stringify(known);
  useEffect(() => { setMessage(""); setAccepted(false); }, [selection, email]);
  useEffect(() => { track("shortlist_opened"); }, []);

  function remove(item: FavoriteRef) {
    if (favorites.read(item.type).includes(item.id)) favorites.toggle(item.id, item.type);
    window.dispatchEvent(new Event(favoritesChanged));
    track("favorite_removed", { entity_type: item.type, ...(item.type === "venue" ? { venue_id: item.id } : { vendor_id: item.id }) });
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || !known.length) return;
    sending.current = true; setPending(true); setMessage("");
    const normalized = email.trim().toLowerCase();
    if (!attempt.current || attempt.current.selection !== selection || attempt.current.email !== normalized) {
      attempt.current = { selection, email: normalized, id: crypto.randomUUID() };
    }
    track("shortlist_email_requested", { result_count: known.length });
    try {
      const response = await fetch("/api/shortlist/email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requestId: attempt.current.id, email: normalized, language: locale, items: known }) });
      const result = await response.json();
      if (response.ok && result.ok && result.code === "accepted") {
        setMessage(t("accepted")); setAccepted(true);
        track("shortlist_email_accepted", { result_count: known.length });
      } else {
        const code = ["invalid", "stale", "limited", "notConfigured"].includes(result.code) ? result.code as "invalid" | "stale" | "limited" | "notConfigured" : "failed";
        setMessage(t(code)); track("shortlist_email_failed");
      }
    } catch { setMessage(t("failed")); track("shortlist_email_failed"); }
    finally { sending.current = false; setPending(false); }
  }

  return <main className="mx-auto grid max-w-4xl gap-6 px-4 py-10 sm:px-6">
    <h1 className="text-4xl font-semibold">{labels.title}</h1>
    <p className="text-sm leading-6 text-soft-ink">{t("selectionNote")}</p>
    {favorites.isTemporary() ? <p role="status" className="text-sm">{t("temporary")}</p> : null}
    {items.length === 0 ? <p>{labels.empty}</p> : (["venue", "vendor"] as const).map(type => {
      const group = items.filter(item => item.type === type);
      return group.length ? <section key={type} className="grid gap-3">
        <h2 className="text-2xl font-semibold">{t(type === "venue" ? "venues" : "vendors")}</h2>
        <ul className="grid gap-3">{group.map(item => {
          const entry = Object.hasOwn(entries[type], item.id) ? entries[type][item.id] : undefined;
          return <li key={type + ":" + item.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-linen bg-white p-4">
            <div>{entry ? <><Link className="focus-ring text-sage underline" href={entry.href}>{entry.name}</Link><p className="mt-1 text-sm text-soft-ink">{[entry.location, entry.category].filter(Boolean).join(" · ")}</p></> : <span>{labels.unavailable}</span>}</div>
            <button className="focus-ring min-h-11 text-sm underline" type="button" disabled={pending} onClick={() => remove(item)}>{labels.remove}</button>
          </li>;
        })}</ul>
      </section> : null;
    })}
    {known.length ? <section className="grid gap-4 rounded-xl border border-linen bg-white p-5">
      {!open ? <button type="button" className="focus-ring w-fit rounded-lg bg-sage px-4 py-3 font-semibold text-white" onClick={() => setOpen(true)}>{t("emailAction")}</button> : <form className="grid gap-3" onSubmit={send}>
        <h2 className="text-xl font-semibold">{t("emailAction")}</h2>
        <p className="text-sm leading-6 text-soft-ink" id="shortlist-email-note">{t("emailNote")}</p>
        <label className="grid gap-2" htmlFor="shortlist-email">{t("email")}
          <input id="shortlist-email" className="focus-ring min-h-11 w-full rounded-lg border border-sage/30 bg-white px-3 py-2 sm:max-w-md" type="email" name="email" autoComplete="email" maxLength={254} required value={email} disabled={pending} aria-describedby="shortlist-email-note" onChange={event => setEmail(event.target.value)} />
        </label>
        <button className="focus-ring min-h-11 w-fit rounded-lg bg-sage px-4 py-3 font-semibold text-white disabled:opacity-60" type="submit" disabled={pending || accepted}>{t(pending ? "sending" : "send")}</button>
      </form>}
      {message ? <p role="status" className="text-sm leading-6">{message}</p> : null}
    </section> : null}
    <Link className="focus-ring w-fit text-sage underline" href={directory}>{labels.directory}</Link>
  </main>;
}

