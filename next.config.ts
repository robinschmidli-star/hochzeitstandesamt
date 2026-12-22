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

const nextConfig: NextConfig = {
  experimental: {},
  async redirects() {
    return [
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
