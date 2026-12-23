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

// Each room has a separate calendar even when the authority publishes one shared page.
function regionalCalendars(
  jurisdiction: string, office: string, officeId: string, sourceUrl: string,
  targets: [slug: string, id: string, section: string][],
  targetType: "venue" | "office" = "venue",
) {
  return targets.map(([targetSlug, targetCanonicalId, section]) => ({
    targetType, targetCanonicalId, targetSlug, sourceUrl,
    providerType: "html",
    connectorKey: "regional-published-dates-html",
    sourceQuality: "official_webpage",
    // Keep the six Jura records for upsert, but pause sync after the hosted HTTP 403.
    active: jurisdiction !== "JU",
    syncFrequencyMinutes: 1440,
    metadata: { mvp: true, jurisdiction, office, officeId, section },
  } as const));
}

export const regionalCalendarSources = [
  ...regionalCalendars("AG", "Regionales Zivilstandsamt Schöftland", "ad1f26b9-1ab4-565d-bf89-e66b74ed0571",
    "https://www.schoeftland.ch/dienstleistungen/61243", [
      ["regionales-zivilstandsamt-schoftland-schoftland-ag", "ad1f26b9-1ab4-565d-bf89-e66b74ed0571", "Samstagtermine"],
    ], "office"),
  ...regionalCalendars("GR", "Zivilstandsamt Surselva", "1bc83d1d-3d3d-5d63-b9d9-8e0628f00335",
    "https://www.regiun-surselva.ch/de/zivilstandsamt/ehe", [
      ["zivilstandsamt-surselva-ilanz-gr", "1bc83d1d-3d3d-5d63-b9d9-8e0628f00335", "Samstagstrauungen"],
    ], "office"),
  ...regionalCalendars("LU", "Regionales Zivilstandsamt Sursee", "c50e1702-bb5a-585e-80d1-a9ce52780657",
    "https://www.sursee.ch/dienstleistungen/15202", [
      ["trauzimmer-und-burgersaal-im-rathaus-sursee", "e2484210-74d9-5a85-90b2-534f6910bf84", "Rathaus in Sursee"],
    ]),
  ...regionalCalendars("LU", "Regionales Zivilstandsamt Amt Willisau", "b05f84fa-548c-5b48-bbfc-9371310e2929",
    "https://willisau.ch/leben-wohnen/leben/zivilstandswesen/", [
      ["landvogteischloss-willisau", "27c12414-98a3-5bb5-b893-a00d57f5eefe", "Landvogteischloss Willisau"],
      ["rathaus-willisau", "69e29a74-be85-553a-8a48-3a585c8c1bdb", "Rathaus Willisau"],
      ["schloss-pfyffer-altishofen", "b7ab0c3c-abbd-571e-ad78-d60cc3696a71", "Schloss Pfyffer Altishofen"],
    ]),
  ...regionalCalendars("ZH", "Zivilstandskreis Männedorf", "b901eb10-f368-5340-a2c6-0d85ab86d10c",
    "https://www.maennedorf.ch/dienstleistungen/130", [
      ["meile-stubli-restaurant-lowen-meilen-meilen", "c060910c-73fd-5c67-a224-cee75141c901", "Meile-Stübli"],
      ["prunkzimmer-untervogthaus", "3a520885-9b7b-5194-a7f2-ddbbe7d0658b", "Untervogthaus"],
    ]),
  ...regionalCalendars("ZH", "Zivilstandskreis Wädenswil", "9b3e547d-a207-5556-bb68-f35790060f9c",
    "https://www.waedenswil.ch/dienstleistungen/20889", [
      ["zivilstandskreis-wadenswil-wadenswil-zh", "9b3e547d-a207-5556-bb68-f35790060f9c", "Trauung am Samstag"],
    ], "office"),
  ...regionalCalendars("JU", "Office de l'état civil du Jura", "e9706cca-2e04-58f1-9bb2-dfb51f1afcbd",
    "https://www.jura.ch/fr/Autorites/Administration/DSJP/SPOP/Etat-civil/Mariage/Dates-officielles/Dates-officielles-pour-la-celebration-des-mariages.html", [
      ["salle-des-mariages-hotel-de-ville-de-delemont", "3e18ae96-3b40-5ef5-932c-5943a2d12839",
        "Salle des mariages, Hôtel de ville de Delémont"],
      ["salle-des-mariages-hotel-de-ville-de-moutier", "705ffd4f-9e9f-5130-8263-8be94651aef2",
        "Salle des mariages, Hôtel de ville de Moutier"],
      ["salle-du-tribunal-2e-etage-ancienne-prefecture-saignelegier", "1e8583f8-5bd1-5298-a30c-24cf7a32b4d6",
        "Salle du Tribunal, 2e étage, Ancienne Préfecture Saignelégier"],
      ["salle-du-rez-de-chaussee-de-l-hotel-de-ville-porrentruy", "5c246778-6d59-5b9c-80ee-115ad105c41d",
        "Salle du rez-de-chaussée de l'Hôtel de ville, Porrentruy"],
      ["salle-du-rez-de-chaussee-ancienne-prefecture-saignelegier", "3674deae-820f-55fd-a32d-b26f54df85bd",
        "Salle du rez-de-chaussée, Ancienne Préfecture Saignelégier"],
      ["salle-voutee-de-l-hotel-dieu-porrentruy", "f013ac4a-4179-58bc-af08-359e3f2adccc",
        "Salle voutée de l'Hôtel Dieu, Porrentruy"],
    ]),
  ...regionalCalendars("UR", "Zivilstandsamt Uri", "83c8bead-2c9f-557e-a2dd-e996319c8a44",
    "https://www.ur.ch/ausweise/1223", [
      ["schloss-a-pro", "65c31fb9-4bc0-5a74-a878-e54c5cad29e8",
        "Schloss A Pro"],
      ["schloss-rudenz", "35b795b2-fa5b-5384-adad-75a750bdc8a7",
        "Schloss Rudenz"],
      ["suworow-haus", "07d28d53-a017-5120-b223-320195bca9fe",
        "Suworow-Haus"],
    ]),
  ...regionalCalendars("SG", "Zivilstandsamt Rapperswil-Jona", "f15ed902-6aa5-5da0-ac69-78ac35604ff5",
    "https://www.rapperswil-jona.ch/dienstleistungen/21076", [
      ["schloss-rapperswil", "ad7b549a-e537-56ca-a606-dfbaaf270e62",
        "Schloss Rapperswil"],
    ]),
  ...regionalCalendars("GE", "Arrondissement de l'état civil de Lancy", "5f2ae8a9-5cfa-5e38-a391-9b5fa9420132",
    "https://www.lancy.ch/prestations/mariage-ou-conversion-dun-partenariat-en-mariage", [
      ["arrondissement-de-l-etat-civil-de-lancy-grand-lancy-ge", "5f2ae8a9-5cfa-5e38-a391-9b5fa9420132", "Samedis"],
    ], "office"),
  ...regionalCalendars("ZH", "Zivilstandsamt Zollikon", "34a1ec02-f977-510c-9d34-326980f73327",
    "https://www.zollikon.ch/ehe-partnerschaft-scheidung-trennung/62665", [
      ["zivilstandsamt-zollikon-zollikon-zh", "34a1ec02-f977-510c-9d34-326980f73327", "Ziviltrauung Samstag"],
    ], "office"),
];

export const availabilityMvpSources = [
  bernVenue("schloss-spiez", "Oberland West"),
  bernVenue("schloss-oberhofen", "Oberland West"),
  bernVenue("schloss-jegenstorf", "Bern-Mittelland", "274c9242-3277-5cff-a894-77dd4f97ce25"),
  bernVenue("schloss-burgdorf", "Emmental", "379c2af8-99f9-5baa-ae7a-cc02e2d7da84"),
  bernVenue("rathaus-aarberg", "Seeland", "2b4df327-af62-51d0-9f4b-5f15174b7584"),
  ...regionalCalendarSources,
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
