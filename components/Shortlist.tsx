"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { favorites, type FavoriteRef } from "@/lib/favorites";
import { withLocalePath, type Locale } from "@/lib/i18n";
import { planningText } from "@/lib/planning-copy";
import { sharedSelection, selectionHash, type Fact, type SelectionItem } from "@/lib/selection";
import { track, TrackOnMount } from "./Analytics";
import { FavoriteButton } from "./FavoriteButton";
import { SafeMediaFrame } from "./SafeMediaFrame";
import { useFavorites } from "./useFavorites";

const primary = "focus-ring min-h-11 rounded-lg bg-sage px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const secondary = "focus-ring inline-flex min-h-11 items-center rounded-lg border border-sage/30 bg-white px-4 py-2 text-sm font-semibold text-sage";
const link = "focus-ring text-sage underline underline-offset-4";

function Value({ fact, locale }: { fact: Fact; locale: Locale }) {
  if (!fact.value) return <span className="text-soft-ink">{planningText(locale, "unknown")}</span>;
  if (!fact.href) return fact.value;
  if (fact.href.startsWith("/")) return <Link className={link} href={fact.href}>{fact.value}</Link>;
  return <a className={link} href={fact.href} target="_blank" rel="noopener noreferrer" data-analytics-purpose={fact.booking ? "booking" : "source"}>{fact.value} ↗</a>;
}

function Comparison({ venues, locale }: { venues: SelectionItem[]; locale: Locale }) {
  return <div role="region" tabIndex={0} aria-label={planningText(locale, "compare")}
    className="focus-ring max-w-full overflow-x-auto rounded-xl border border-linen bg-white">
    <table className="w-full border-collapse text-left text-sm leading-6">
      <thead><tr><th className="sticky left-0 hidden w-36 bg-paper p-3 sm:table-cell" scope="col">{planningText(locale, "venues")}</th>
        {venues.map(v => <th className="min-w-36 p-3 align-top [overflow-wrap:anywhere] sm:min-w-44" scope="col" key={v.id}><Link href={v.href} className={link}>{v.name}</Link></th>)}
      </tr></thead>
      <tbody>{venues[0].facts.map((fact, index) => <Fragment key={fact.label}>
        <tr className="border-t border-linen bg-paper sm:hidden"><th colSpan={venues.length} className="px-3 py-1.5 text-xs font-semibold">{fact.label}</th></tr>
        <tr className="border-t border-linen align-top">
        <th scope="row" className="sticky left-0 hidden min-w-40 bg-paper p-3 font-medium [hyphens:auto] sm:table-cell">{fact.label}</th>
        {venues.map(v => <td key={v.id} className="p-3 [overflow-wrap:anywhere]"><Value fact={v.facts[index]} locale={locale} /></td>)}
      </tr></Fragment>)}</tbody>
    </table>
  </div>;
}

function SelectionActions({ refs, locale }: { refs: FavoriteRef[]; locale: Locale }) {
  const t = (key: Parameters<typeof planningText>[1]) => planningText(locale, key);
  const [key, setKey] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState("");
  const sending = useRef(false);
  if (refs.length > 50) return <p role="status">{t("tooMany")}</p>;

  async function share() {
    const url = location.origin + withLocalePath("/merkliste", locale) + selectionHash(refs);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      track("selection_shared", { selection_count: refs.length });
    } catch { setManual(url); }
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || status) return;
    sending.current = true;
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const properties = { selection_count: refs.length };
    track("selection_email_requested", properties);
    try {
      const response = await fetch("/api/selection-email", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestKey: key, email: form.get("email"), marketingConsent: form.has("marketing"), locale, items: refs })
      });
      const result = await response.json();
      if (response.ok && ["accepted", "delivered"].includes(result.status)) {
        setStatus(t("accepted"));
        track("selection_email_accepted", properties);
      } else if (["stored", "sending", "unknown"].includes(result.status)) {
        setStatus(t("uncertain"));
      } else {
        setStatus(t(response.status === 429 ? "limited" : result.status === "not_configured" ? "unavailable" : "error"));
        track("selection_email_failed", properties);
      }
    } catch { setStatus(t("uncertain")); }
    finally { sending.current = false; setBusy(false); }
  }

  return <section id="email" className="grid min-w-0 scroll-mt-24 grid-cols-1 gap-3 rounded-xl border border-sage/20 bg-sage/5 p-5">
    <h2 className="text-xl font-semibold">{t("emailTitle")}</h2>
    <p className="text-sm text-soft-ink">{t("invite")}</p>
    <div className="flex flex-wrap gap-3">
      {!key && <button type="button" className={primary} onClick={() => {
        setKey(crypto.randomUUID());
        track("selection_email_form_opened", { selection_count: refs.length });
      }}>{t("email")}</button>}
      <button type="button" className={secondary} onClick={share}>{copied ? t("copied") : t("share")}</button>
    </div>
    <p className="text-xs text-soft-ink">{t("shareHint")}</p>
    {manual && <input readOnly value={manual} aria-label={t("share")} onFocus={e => e.target.select()}
      onCopy={() => track("selection_shared", { selection_count: refs.length })} className="focus-ring min-w-0 rounded-lg p-3" />}
    {key && <form className="grid max-w-xl gap-3 text-sm" onSubmit={send}>
      <label className="grid gap-1">{t("emailAddress")}<input name="email" type="email" required maxLength={254} autoComplete="email"
        disabled={busy || !!status} className="focus-ring min-w-0 rounded-lg border border-linen p-3 text-base" /></label>
      <p>{t("privacy")}</p>
      <label className="flex items-center gap-2"><input type="checkbox" name="marketing" disabled={busy || !!status} />{t("marketing")}</label>
      <div className="flex flex-wrap gap-2">
        <button disabled={busy || !!status} className={primary}>{busy ? "…" : t("email")}</button>
        <button type="button" disabled={busy} className={secondary} onClick={() => { setKey(""); setStatus(""); }}>{t("close")}</button>
      </div>
      <p role="status">{status}</p>
    </form>}
  </section>;
}

export function Shortlist({ labels, locale }: {
  labels: { remove: string; unavailable: string; directory: string }; locale: Locale;
}) {
  const t = (key: Parameters<typeof planningText>[1]) => planningText(locale, key);
  const own = useFavorites();
  const [shared, setShared] = useState<FavoriteRef[] | null | undefined>();
  const [catalog, setCatalog] = useState<{ key: string; items: SelectionItem[]; error?: boolean }>();
  const [checked, setChecked] = useState<string[] | null>(null);
  const [compare, setCompare] = useState(false);
  useEffect(() => {
    const sync = () => { setShared(sharedSelection(location.hash)); if (location.hash !== "#email") { setChecked(null); setCompare(false); } };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const refs = shared ?? own;
  const request = JSON.stringify({ locale, items: refs.filter(r => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(r.id)) });
  useEffect(() => {
    const controller = new AbortController();
    const { items }: { items: FavoriteRef[] } = JSON.parse(request);
    async function load() {
      const entries: SelectionItem[] = [];
      for (let i = 0; i < items.length; i += 50) {
        const response = await fetch("/api/selection", { method: "POST", signal: controller.signal,
          headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale, items: items.slice(i, i + 50) }) });
        if (!response.ok) throw new Error();
        entries.push(...(await response.json()).items);
      }
      if (!controller.signal.aborted) setCatalog({ key: request, items: entries });
    }
    load().catch(() => { if (!controller.signal.aborted) setCatalog({ key: request, items: [], error: true }); });
    return () => controller.abort();
  }, [request, locale]);

  const items = catalog?.items ?? [];
  const valid = items.map(({ type, id }) => ({ type, id }));
  const venues = items.filter(i => i.type === "venue");
  const selected = venues.filter(v => checked === null || checked.includes(v.id)).slice(0, 4);
  const ready = shared !== undefined && catalog?.key === request;

  return <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-8 sm:px-6">
    <TrackOnMount eventName="shortlist_opened" />
    <div className="grid justify-items-start gap-2">
      <h1 className="text-3xl font-semibold sm:text-4xl">{t(shared ? "shared" : "title")}</h1>
      <p className="text-sm text-soft-ink">{t("note")}</p>
      {shared && <a className={link} href={withLocalePath("/merkliste", locale)} onClick={() => setShared(null)}>{t("own")} · {own.length}</a>}
      {shared?.length === 0 && <p role="alert">{t("invalid")}</p>}
      {ready && favorites.temporary() && <p role="status">{t("temporary")}</p>}
    </div>
    {!ready ? <p role="status">{t("loading")}</p> : catalog.error ? <p role="alert">{labels.unavailable}</p> : <>
      {!shared && valid.length >= 2 && valid.length <= 50 && <a className={link + " w-fit"} href="#email">{t("email")} ↓</a>}
      {refs.length > valid.length && <p role="status">{t("missing")}</p>}
      {(["venue", "vendor"] as const).map(type => {
        const isVenue = type === "venue";
        const group = refs.filter(r => r.type === type);
        return <section key={type} className="grid min-w-0 grid-cols-1 gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold">{t(isVenue ? "venues" : "vendors")} · {items.filter(i => i.type === type).length}</h2>
            <Link className={link} href={withLocalePath(isVenue ? "/" : "/anbieter-finden", locale)}>{isVenue ? t("find") : labels.directory} →</Link>
          </div>
          {!group.length && <p className="text-soft-ink">{t(isVenue ? "emptyVenues" : "emptyVendors")}</p>}
          {isVenue && venues.length >= 2 && <>
            <div className="flex flex-wrap items-center gap-3">
              <button className={primary} disabled={selected.length < 2} aria-expanded={compare} onClick={() => {
                if (!compare) track("comparison_opened", { selection_count: selected.length });
                setCompare(!compare);
              }}>{compare ? t("close") : t("compare")} · {selected.length}</button>
              <span className="text-sm text-soft-ink">{t("limit")}</span>
            </div>
            {compare && selected.length >= 2 && <Comparison venues={selected} locale={locale} />}
          </>}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {group.map(ref => {
              const entry = items.find(item => item.type === type && item.id === ref.id);
              const active = selected.some(v => v.id === ref.id);
              return <article key={ref.id} className="grid min-w-0 content-start gap-3 rounded-xl border border-linen bg-white p-5 shadow-soft">
                {entry ? <>
                  {entry.photo && <SafeMediaFrame media={entry.photo} imageClassName="h-44 w-full rounded-lg" placeholderLabel={t("unknown")} />}
                  <h3 className="text-xl font-semibold"><Link className={link} href={entry.href}>{entry.name}</Link></h3>
                  {isVenue ? <dl className="grid gap-2 text-sm">
                    {entry.facts.map(fact => <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 border-b border-linen pb-2 [overflow-wrap:anywhere]" key={fact.label}>
                      <dt className="text-soft-ink">{fact.label}</dt><dd><Value fact={fact} locale={locale} /></dd>
                    </div>)}
                  </dl> : <p className="text-sm text-soft-ink">{[entry.category, entry.place].filter(Boolean).join(" · ")}</p>}
                  {isVenue && venues.length >= 2 && <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" checked={active} disabled={!active && selected.length === 4} onChange={() => {
                      const ids = selected.map(v => v.id);
                      const next = active ? ids.filter(id => id !== ref.id) : [...ids, ref.id];
                      setChecked(next);
                      if (next.length < 2) setCompare(false);
                    }} />{t("select")}
                  </label>}
                  {isVenue && <Link className={link} href={withLocalePath("/anbieter-finden", locale) + "?venue=" + ref.id}>{labels.directory} →</Link>}
                </> : <p>{labels.unavailable}</p>}
                {(!shared || entry) && <FavoriteButton venueId={ref.id} entityType={type} locale={locale} remove={shared ? undefined : labels.remove} />}
              </article>;
            })}
          </div>
        </section>;
      })}
      {valid.length > 0 && <SelectionActions key={selectionHash(valid)} refs={valid} locale={locale} />}
    </>}
  </main>;
}

