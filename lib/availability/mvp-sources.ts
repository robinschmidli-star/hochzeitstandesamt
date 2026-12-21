import { getAvailabilityPrisma } from "@/lib/availability/prisma";

function bernVenue(targetSlug: string, office: string, targetCanonicalId: string | null = null) {
  return {
    targetType: "venue",
    targetCanonicalId,
    targetSlug,
    providerType: "html",
    sourceUrl: `https://www.zivilstand.sid.be.ch/de/start/heirat/externe-trauungslokale/${targetSlug}.html`,
    connectorKey: "official-published-dates-html",
    sourceQuality: "official_webpage",
    active: true,
    syncFrequencyMinutes: 1440,
    metadata: { mvp: true, jurisdiction: "BE", office: `Zivilstandsamt ${office}` },
  } as const;
}

export const availabilityMvpSources = [
  bernVenue("schloss-spiez", "Oberland West"),
  bernVenue("schloss-oberhofen", "Oberland West"),
  bernVenue("schloss-jegenstorf", "Bern-Mittelland", "274c9242-3277-5cff-a894-77dd4f97ce25"),
  bernVenue("schloss-burgdorf", "Emmental", "379c2af8-99f9-5baa-ae7a-cc02e2d7da84"),
  bernVenue("rathaus-aarberg", "Seeland", "2b4df327-af62-51d0-9f4b-5f15174b7584"),
  {
    targetType: "office",
    targetCanonicalId: null,
    targetSlug: "zuerich",
    providerType: "structured_booking_system",
    sourceUrl: "https://www.stadt-zuerich.ch/de/lebenslagen/einwohner-services/heiraten/hochzeitstermin-schweizer-pass/hochzeitstermin-schweizer-wohnort-zuerich.html",
    connectorKey: "manual",
    sourceQuality: "official_booking_system",
    active: false,
    syncFrequencyMinutes: 1440,
    metadata: { mvp: true, discoveryStatus: "pending_verified_public_endpoint", jurisdiction: "ZH" },
  },
  {
    targetType: "office",
    targetCanonicalId: null,
    targetSlug: "basel-stadt",
    providerType: "structured_booking_system",
    sourceUrl: "https://www.bs.ch/themen/persoenliches-und-wohnen/heiraten/wir-moechten-heiraten-was-ist-zu-tun/ehevorbereitungsverfahren-einleiten/trauung-im-zivilstandsamt-basel",
    connectorKey: "manual",
    sourceQuality: "official_booking_system",
    active: false,
    syncFrequencyMinutes: 1440,
    metadata: { mvp: true, discoveryStatus: "pending_verified_public_endpoint", jurisdiction: "BS" },
  },
  {
    targetType: "office",
    targetCanonicalId: null,
    targetSlug: "winterthur",
    providerType: "structured_booking_system",
    sourceUrl: "https://stadt.winterthur.ch/gemeinde/verwaltung/sicherheit-und-umwelt/melde-und-zivilstandswesen/zivilstandsamt/heirat/lokale-daten-und-zeiten/online-reservation-traulokale",
    connectorKey: "manual",
    sourceQuality: "official_booking_system",
    active: false,
    syncFrequencyMinutes: 1440,
    metadata: { mvp: true, discoveryStatus: "pending_verified_public_endpoint", jurisdiction: "ZH", systemHint: "Planyo" },
  },
] as const;

export async function ensureAvailabilityMvpSources() {
  const availabilityPrisma = getAvailabilityPrisma();
  for (const source of availabilityMvpSources) {
    await availabilityPrisma.availabilitySource.upsert({
      where: {
        targetType_targetSlug_sourceUrl: {
          targetType: source.targetType,
          targetSlug: source.targetSlug,
          sourceUrl: source.sourceUrl,
        },
      },
      update: {
        targetCanonicalId: source.targetCanonicalId,
        providerType: source.providerType,
        connectorKey: source.connectorKey,
        sourceQuality: source.sourceQuality,
        active: source.active,
        syncFrequencyMinutes: source.syncFrequencyMinutes,
        metadata: source.metadata,
      },
      create: source,
    });
  }
}
