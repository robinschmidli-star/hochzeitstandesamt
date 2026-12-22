import type { NextConfig } from "next";

// Historical Geneva URLs used the first eight characters of the second office UUID.
const genevaOfficeSlugs = {
  "b4244918": "arrondissement-de-l-etat-civil-chene-bougeries-voirons-chene-bougeries-ge",
  "4160c25f": "arrondissement-de-l-etat-civil-cologny-campagne-et-rive-gauche-du-lac-vesenaz-ge",
  "bb46004d": "arrondissement-de-l-etat-civil-pregny-chambesy-rive-droite-du-lac-chambesy-ge",
  "009d6565": "arrondissement-de-l-etat-civil-de-bernex-bernex-ge",
  "66f1e848": "arrondissement-de-l-etat-civil-de-chene-bourg-chene-bourg-ge",
  "46f3b13a": "arrondissement-de-l-etat-civil-de-lancy-grand-lancy-ge",
  "21679e0e": "arrondissement-de-l-etat-civil-de-meyrin-meyrin-ge",
  "6f56b27b": "office-de-l-etat-civil-de-carouge-carouge-ge",
  "d35f7e7c": "service-de-l-etat-civil-de-la-ville-de-geneve-geneve-ge"
};

const legacyVenueSlugs = {
  "fondazione-cattaneo-ti": "fondazione-cattaneo",
  "sala-municipale-ti-38dafcf9": "sala-municipale-ti-0ed899dc",
  "sala-consiglio-comunale-ti-7176087a": "sala-consiglio-comunale-ti-4d9d9fb8",
  "chene-bougeries-salle-de-12-places-assises": "salle-de-mariage-12-places-chene-bougeries",
  "chene-bougeries-salle-de-35-places-assises": "salle-de-mariage-35-places-chene-bougeries",
  "salle-des-mariages-de-carouge-carouge": "salle-des-mariages-de-carouge",
  "salle-des-mariages-de-troinex": "salle-des-mariages-de-troinex-troinex",
  "hotel-restaurant-du-parc-des-eaux-vives-geneve": "hotel-restaurant-du-parc-des-eaux-vives",
  "palais-anna-et-jean-gabriel-eynard-hotel-municipal-geneve": "palais-anna-et-jean-gabriel-eynard-hotel-municipal",
  "ancienne-mairie-des-eaux-vives-service-de-l-etat-civil-de-geneve": "service-de-l-etat-civil-ancienne-mairie-des-eaux-vives",
};

const nextConfig: NextConfig = {
  experimental: {},
  async redirects() {
    return [
      ...Object.entries(legacyVenueSlugs).flatMap(([previous, slug]) =>
        ["", "/fr", "/it", "/en"].map(prefix => ({
          source: `${prefix}/trauort/${previous}`,
          destination: `${prefix}/trauort/${slug}`,
          permanent: true
        }))
      ),
      ...Object.entries(genevaOfficeSlugs).flatMap(([suffix, slug]) =>
        ["", "/fr", "/it", "/en"].map(prefix => ({
          source: `${prefix}/zivilstandsamt/${slug}-${suffix}`,
          destination: `${prefix}/zivilstandsamt/${slug}`,
          permanent: true
        }))
      ),
      {
        source: "/trauort/chateau-d-aigle",
        destination: "/trauort/aigle-chateau-d-aigle",
        permanent: true
      },
      {
        source: "/trauort/trauung-in-ebikon-amtliches-trauungslokal-ebikon-8a4cface",
        destination: "/trauort/trauung-in-ebikon-amtliches-trauungslokal-ebikon",
        permanent: true
      }
    ];
  },
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }
      ]
    }];
  }
};

export default nextConfig;
