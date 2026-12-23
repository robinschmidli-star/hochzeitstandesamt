import { z } from "zod";
export const categoryLabels = { photography: "Fotografie", floristry: "Floristik", food: "Apéro & Essen", cakes: "Hochzeitstorten", styling: "Hair & Make-up" } as const;
export type VendorCategory = keyof typeof categoryLabels;
const source = z.object({ url: z.string().url(), checkedAt: z.string(), citation: z.string() });
export const vendorSchema = z.object({
  id: z.string().uuid(), slug: z.string().regex(/^[a-z0-9-]+$/), name: z.string(),
  categories: z.array(z.enum(["photography", "floristry", "food", "cakes", "styling"])).min(1),
  description: z.string(), website: z.string().url().startsWith("https://"), phone: z.string().nullable(), email: z.string().email().nullable(),
  instagram: z.string().regex(/^https:\/\/(?:www\.)?instagram\.com\/[\w.]+\/?$/i).nullish(),
  serviceModes: z.array(z.enum(["in_store", "mobile", "delivery", "pickup", "setup"])),
  serviceCantons: z.array(z.string().regex(/^[A-Z]{2}$/)).optional(),
  photographyIllustration: z.boolean().optional(),
  serviceArea: z.string().nullable(), conditions: z.array(z.string()), sources: z.array(source).min(1),
  locations: z.array(z.object({ id: z.string().uuid(), address: z.string().nullable(), city: z.string(), lat: z.number().nullable(), lon: z.number().nullable(), accuracy: z.string().nullable(), sources: z.array(source) })),
  assignments: z.array(z.object({ venueId: z.string().uuid(), locationId: z.string().uuid(), category: z.enum(["photography", "floristry", "food", "cakes", "styling"]), distanceKm: z.number().nonnegative(), reason: z.string() }))
});
export type Vendor = z.infer<typeof vendorSchema> & { serviceVenueIds?: string[] };
export function vendorPath(vendor: Pick<Vendor, "slug">) { return vendor.slug === "unico-florales-design" ? "/anbieter/floristik/unico-florales-design" : `/anbieter/profil/${vendor.slug}`; }
