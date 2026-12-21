// Both legacy records describe Schloss Andelfingen, without a distinct room identity.
// Official building/seasonal room description: https://www.zivba.ch/heirat/schloss-andelfingen.html/36
// UUIDs remain valid as aliases, including existing saved selections.
export const venueAliases: Record<string, string> = {
  "bba88098-7234-5090-9119-3c5fe9cdb1d6": "3c2e5efb-9e26-5347-ad93-2ed83c63dd07",
  // Same Rathaus-Saal, municipality, office and source URL in both legacy records.
  // https://www.buelach.ch/dienstleistungen/100840 (checked 2026-12-04)
  "ead545f7-c641-5332-a0e1-e2d4291c8d68": "0167cd92-41e4-5011-9312-e279c27081ab",
  // Already approved Volketswil redirects (2026-10-25), Alembic 0021.
  "0e1a25e3-46ae-5818-a77e-3486a0ab67da": "32e29dca-5f08-52ad-ac20-5447912407b8",
  "48d219b3-7edf-5ff7-8cd6-995ef0307639": "18d08921-2a73-575c-862c-555e3b1f01ba",
  "7a3ccaa8-3e21-572a-98a2-48477d6d4d13": "39d37718-e2dd-536f-b656-45e667246e3b",
  "861b4599-ef98-54b9-b3d3-e1ec5fdbb613": "e3b29802-63c5-5fe4-8ad6-41fd634689cd",
  // Existing 308 targets verified in canonical-drift-package-b-48-applied-20261221.
  "154837c3-4482-59ab-ab7c-ceeb4a5c7a46": "75e970d0-f21c-5447-8485-08673363d3f3",
  "1e65e534-d941-5f87-86fa-ad2a11c5c841": "5c39d839-8f64-5f76-9e23-72550ccdc2e7",
  "26acae46-98be-54b8-976b-d460450651c9": "b793d168-29b5-5dca-af54-816f0da8bfb2",
  "29d599b9-5fe1-5e00-a57c-c1b58735ae12": "0203eeb1-cbba-5eb3-9309-e5b8bae595c1",
  "29ef1842-4560-58ee-9d0d-4440b5e8bc6e": "d032933a-9be6-58b8-8059-87de3d10a1b6",
  "32c8cf2d-a76f-5b99-81be-2bd9ad092d87": "bdaa1cf5-63c9-5f47-8b25-cd90177557d4",
  "39cb2ca1-d945-56b2-b32a-3f55a6dfa949": "a8ebf642-abcb-5cad-a5d2-66f61b4b3240",
  "47e0df3f-4748-5828-9eff-482915cd1282": "d6c8a02a-917a-5538-b592-7947e5cd2c90",
  "495cb5a5-b7dc-5b8b-afdd-715bcc0e137e": "f1940883-58d3-5c45-9fe0-2e64065e89ee",
  "496296d7-ab84-5db6-9d85-701a20081046": "38476c38-10e4-5a9a-9b6d-578dba194e32",
  "4d185631-1c73-51ef-8eec-fd20c4f63845": "25abcc2d-0e75-59c6-96ef-5586f502b999",
  "4d558cbb-9959-5cc4-8fb0-0e9acee0a7e0": "22abaf1f-9675-5fd6-a214-790a698d6056",
  "56b6e96b-3205-53ce-949b-139f8b6611ca": "34a191f3-514a-5ad1-bf26-f5011c8f7a03",
  "5ecdf362-66ae-5e15-846b-92b7f0789c1d": "d032933a-9be6-58b8-8059-87de3d10a1b6",
  "61e4c272-723b-5d60-a02f-cb9f37dda9d4": "c060910c-73fd-5c67-a224-cee75141c901",
  "62780ae7-6835-5174-8f6c-fc4a2887488d": "551b96d0-5e15-577a-bc3c-c25138533928",
  "63687ff3-e088-5ba9-a680-d0563c8e5fa8": "ed5f604c-4808-5229-ac5e-c5c38f385405",
  "6af129f5-27c2-53b9-9ded-702f5d9372db": "cd9d53f4-1977-5a43-8d73-03826c2acd6c",
  "6c81c3cc-a8af-5a33-be06-f5a0912a6ff7": "cbad20fa-b8aa-5bfa-9ff3-131d667a6004",
  "6e878e08-1b97-517b-b648-6c87a5b46094": "1ae084b3-206f-5298-9d6f-dd97d29e47ae",
  "7ef9d9d2-cb25-519c-8e18-f8539caf159b": "8611709a-6597-559a-950d-a060830cf2f0",
  "8724daaf-8661-598c-903f-4cdb5da6eb4c": "b71f72e4-ff6e-5799-8ffb-f39ba5fe8db3",
  "8b5887b6-2335-576c-890b-056a3dee2467": "48da7976-d850-5a6c-8b88-dfb8d659887a",
  "8f4c566a-7ddc-5170-a8bf-7e3c66148e78": "99830b3b-9878-5199-9e14-6cf3de174e24",
  "98599a72-54cb-5f4e-861f-ae3bd71cfa3d": "d85ef651-178e-5c27-8b3f-4ce9774924aa",
  "9b721cb7-e0da-567c-93ce-e8801f3d0b07": "00344d1e-1343-559c-8bab-1587c38c2f86",
  "9bb0e7ba-d166-5090-95de-023b7fa5f423": "948aa28f-5c30-546c-9217-8f47f1ab4800",
  "a1ef430c-2563-544a-ae6b-448fb166ee0a": "50c21080-7c00-51f2-bdcd-b6ef0eb682ce",
  "aaaa499e-5be5-58d1-ad02-c7d276ed27a0": "d8b9a99b-df70-5c36-b1e4-fd6907d4462b",
  "affb85cd-34c9-530e-bd6a-235ca7a574f3": "3f7f0f1a-e75c-538f-95a2-f221820a2419",
  "c17363ad-8bf7-52aa-ab0f-4c10059a5e07": "fec90bb7-142c-5f61-a673-82958a5c2672",
  "cbc51408-7a20-5b50-9c8e-accb8998343b": "6d97b32c-9303-5860-bca6-b71f3c2d7921",
  "d0cde73b-94f6-598c-b014-33fb0293679b": "d032933a-9be6-58b8-8059-87de3d10a1b6",
  "d10ec3a2-ac56-58f1-a6a4-9a995fe9eff9": "c99be9eb-be0e-5c55-941a-6a947c9285f0",
  "efef3993-cac9-5c52-88b5-4391e81203b4": "afcb0f27-9481-5dd3-ac3b-124915ed9d19",
  "f346ad4f-c79a-5d8f-a022-4a3354d20743": "8ebae545-eed4-5093-93a5-9a0a8d1aafc0",
  "f945ffb9-f031-520d-930d-7037e74b67db": "0542a34c-29bd-57cc-be9b-f2cbf858d899",
  "fc7d5cbe-49e8-5feb-9d85-09f867d3f7a5": "bf757760-4762-51f7-822e-e5a21d195ff4",
};
export function canonicalVenueId(id: string) { return Object.hasOwn(venueAliases, id) ? venueAliases[id] : id; }
