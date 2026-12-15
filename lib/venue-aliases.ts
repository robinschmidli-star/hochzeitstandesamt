// Both legacy records describe Schloss Andelfingen, without a distinct room identity.
// Official building/seasonal room description: https://www.zivba.ch/heirat/schloss-andelfingen.html/36
// UUIDs remain valid as aliases, including existing saved selections.
export const venueAliases: Record<string, string> = {
  "bba88098-7234-5090-9119-3c5fe9cdb1d6": "3c2e5efb-9e26-5347-ad93-2ed83c63dd07",
  // Same Rathaus-Saal, municipality, office and source URL in both legacy records.
  // https://www.buelach.ch/dienstleistungen/100840 (checked 2026-12-04)
  "ead545f7-c641-5332-a0e1-e2d4291c8d68": "0167cd92-41e4-5011-9312-e279c27081ab",
};
export function canonicalVenueId(id: string) { return venueAliases[id] ?? id; }
