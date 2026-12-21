"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useFavorites } from "./useFavorites";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import de from "@/locales/de.json";
import en from "@/locales/en.json";
import fr from "@/locales/fr.json";
import it from "@/locales/it.json";
import es from "@/locales/es.json";
import pt from "@/locales/pt.json";
import nl from "@/locales/nl.json";
import sr from "@/locales/sr.json";
import sq from "@/locales/sq.json";
import tr from "@/locales/tr.json";
import hr from "@/locales/hr.json";
import bs from "@/locales/bs.json";
import uk from "@/locales/uk.json";
import pl from "@/locales/pl.json";
import { defaultLocale, isLocale, isLocalizedContentPath, type Dictionary, type Locale, withAvailableLocalePath, withLocalePath } from "@/lib/i18n";

const dictionaries: Partial<Record<Locale, Dictionary>> = { de, en, fr, it, es, pt, nl, sr, sq, tr, hr, bs, uk, pl };

function getLocaleFromPath(pathname: string): Locale | null {
  const firstSegment = pathname.split("/").filter(Boolean)[0];
  return isLocale(firstSegment) ? firstSegment : null;
}

export function SiteChrome({ children, initialLocale = defaultLocale }: { children: React.ReactNode; initialLocale?: Locale }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const locale = mounted ? getLocaleFromPath(pathname) ?? initialLocale : initialLocale;
  const fallback = de as Dictionary;
  const dictionary = { ...fallback, ...(dictionaries[locale] ?? {}) };
  const t = (key: string) => dictionary[key] ?? fallback[key] ?? key;
  const count = useFavorites().length;
  const nav: { href: string; label: string; disabled?: boolean }[] = [
    { href: "/", label: t("nav.registries") },
    { href: "/anbieter-finden", label: t("nav.venues") },
    { href: "/ratgeber", label: t("nav.guides") },
    { href: "/kontakt", label: t("nav.contact") }
  ];

  useEffect(() => {
    setMounted(true);
    setMobileMenuOpen(false);
    const firstSegment = pathname.split("/").filter(Boolean)[0];
    let savedLocale: string | null = null;
    try { savedLocale = window.localStorage.getItem("preferred-language"); } catch { /* optional */ }

    const storedLocale = isLocale(savedLocale ?? undefined) ? savedLocale as Locale : null;

    if (!isLocale(firstSegment) && storedLocale && storedLocale !== defaultLocale && isLocalizedContentPath(pathname)) {
      window.location.href = `${withLocalePath(pathname, storedLocale)}${window.location.search}${window.location.hash}`;
      return;
    }

    try { window.localStorage.setItem("preferred-language", locale); } catch { /* optional */ }
    document.documentElement.lang = locale;
  }, [locale, pathname]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-linen bg-paper/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:gap-6 sm:px-6 sm:py-4 lg:px-8">
          <Link href={withLocalePath("/", locale)} className="min-w-0 truncate text-sm font-semibold tracking-[0] text-sage min-[360px]:text-base sm:text-lg">
            hochzeitstandesamt.ch
          </Link>
          <nav className="hidden items-center gap-5 text-sm text-soft-ink lg:flex">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={withAvailableLocalePath(item.href, locale)}
                className={item.disabled ? "text-soft-ink/55 transition hover:text-soft-ink" : "transition hover:text-sage"}
                title={item.disabled ? t("nav.venues") : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Link href={withLocalePath("/merkliste", locale)} aria-label={`${t("nav.shortlist")} · ${count}`}
              className="focus-ring inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-sage/20 bg-white px-2 text-sm font-semibold text-sage sm:px-3">
              <span aria-hidden="true" className="text-lg">{count ? "♥" : "♡"}</span>
              <span className="hidden lg:inline">{t("nav.shortlist")} ·</span>{count}
            </Link>
            <button
              type="button"
              className="focus-ring inline-flex h-10 w-10 items-center justify-center rounded-full border border-linen bg-white text-sage shadow-soft lg:hidden"
              aria-label={mobileMenuOpen ? t("nav.closeMenu") : t("nav.openMenu")}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              <span className="sr-only">{mobileMenuOpen ? t("nav.closeMenu") : t("nav.openMenu")}</span>
              <span className="grid gap-1">
                <span className={`block h-0.5 w-4 rounded-full bg-current transition ${mobileMenuOpen ? "translate-y-1.5 rotate-45" : ""}`} />
                <span className={`block h-0.5 w-4 rounded-full bg-current transition ${mobileMenuOpen ? "opacity-0" : ""}`} />
                <span className={`block h-0.5 w-4 rounded-full bg-current transition ${mobileMenuOpen ? "-translate-y-1.5 -rotate-45" : ""}`} />
              </span>
            </button>
            <LanguageSwitcher currentLocale={locale} />
          </div>
        </div>
        {mobileMenuOpen ? (
          <nav className="max-h-[calc(100dvh-4rem-env(safe-area-inset-top))] overflow-y-auto border-t border-linen bg-paper px-4 py-3 shadow-soft lg:hidden">
            <div className="mx-auto grid max-w-7xl gap-2 text-sm text-soft-ink">
              {nav.map((item) => (
                <Link
                  key={item.href}
                  href={withAvailableLocalePath(item.href, locale)}
                  className={
                    item.disabled
                      ? "rounded-xl px-3 py-3 text-soft-ink/55"
                      : "rounded-xl px-3 py-3 transition hover:bg-white hover:text-sage"
                  }
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </nav>
        ) : null}
      </header>
      {children}
      <footer className="border-t border-sage/10 bg-sage text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="md:col-span-2">
            <p className="text-lg font-semibold">hochzeitstandesamt.ch</p>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">{t("footer.about")}</p>
          </div>
          <div>
            <p className="font-semibold">{t("footer.platform")}</p>
            <div className="mt-3 grid gap-2 text-sm text-white/70">
              {nav.filter((item) => item.href === "/ratgeber").map((item) => (
                <Link key={item.href} href={withAvailableLocalePath(item.href, locale)} className={item.disabled ? "text-white/45 hover:text-white/70" : "hover:text-white"}>
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
          <div>
            <p className="font-semibold">{t("footer.legal")}</p>
            <div className="mt-3 grid gap-2 text-sm text-white/70">
              <Link href={withAvailableLocalePath("/kontakt", locale)} className="hover:text-white">{t("nav.contact")}</Link>
              <Link href={withAvailableLocalePath("/datenschutz", locale)} className="hover:text-white">{t("footer.privacy")}</Link>
              <Link href={withAvailableLocalePath("/impressum", locale)} className="hover:text-white">{t("footer.imprint")}</Link>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
