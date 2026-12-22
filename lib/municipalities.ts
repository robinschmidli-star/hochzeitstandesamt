import { swissRegistryOffices } from "@/lib/registry-data";

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const assignments = swissRegistryOffices.flatMap((office) =>
  office.responsibleMunicipalities.map((municipality) => ({
    name: municipality,
    slug: slugify(`${municipality}-${office.canton}`),
    canton: office.canton,
    cantonName: office.cantonName,
    officeSlug: office.slug
  }))
);

// Multiple offices can list the same municipality. Preserve the route's first match.
const pagesBySlug = new Map<string, (typeof assignments)[number]>();
for (const page of assignments) {
  if (!pagesBySlug.has(page.slug)) pagesBySlug.set(page.slug, page);
}

export const municipalityPages = Array.from(pagesBySlug.values());

export function getMunicipalityPage(slug: string) {
  return pagesBySlug.get(slug);
}
