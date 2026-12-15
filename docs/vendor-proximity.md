# Regional vendor links

Use canonical PostgreSQL `web_public_vendors` assignments. The website does not
geocode, substitute office coordinates, or invent missing links. The canonical
data manager prepares additions through `scripts/refresh_vendor_proximity.py`,
stages raw evidence, and requires fingerprinted decisions before applying them.
It preserves vendor profiles, UUIDs, existing approvals and source history.

`config/vendor-proximity.yaml` in the data manager remains authoritative:
photography 25 km, floristry 15 km, styling 20 km, cakes 15 km, restaurants 5 km,
mobile catering 25 km with confirmed external-catering permission. The original
Winterthur discovery circle must not clip distances from actual business branches.
Multiple branch/category links are retained as evidence; the public UI displays
one vendor or venue and the minimum eligible distance.

Vendor profiles show six venues followed by an expandable list, with municipality,
distance and responsible office. Venue and office profiles show up to three
vendors with category diversity and link to a contextual directory. The office
filter takes the union of actual venue assignments, never an office-centred radius.
All new copy and links support DE, FR, IT and EN. Native details elements support
keyboard operation and narrow screens. Unknown data and unavailable catalogues
have distinct honest empty states.

UNICO retains its special URL, content and images and uses the same venue list.
The confirmed generic Schloss Andelfingen duplicate resolves through the explicit
UUID alias in `lib/venue-aliases.ts`; both old profile slugs and UUID routes resolve
to the existing primary profile. Saved aliases retain working links. No entity UUID
is replaced or deleted. Similar names alone never establish equivalence.
Evidence: https://www.zivba.ch/heirat/schloss-andelfingen.html/36 (2026-11-28).
The two Rathaus-Saal Bülach records also share the same exact room name,
municipality, office and official reference. Their legacy slug and saved UUID
resolve to the existing primary profile through the same explicit alias mechanism.
Evidence: https://www.buelach.ch/dienstleistungen/100840 (2026-12-04), which
distinguishes this single Rathaus-Saal from the separate Stadthaus Trau-Zimmer.

Language switching already retains the query string. Category/location filtering
and reset retain the current venue or office context. The production source at
32d0b27 has a shared venue/vendor shortlist but no selection-email endpoint;
there is no existing email flow to exercise or extend in this change.

Proximity is editorial discovery, with no assertion of partnership, experience,
availability or delivery. Restaurants host at their own premises. Mobile services
and any destination restrictions must be agreed directly.

Release checks: TypeScript; `tsx --test tests/public-venues.test.ts
tests/vendor-proximity.test.ts tests/home-search.test.ts tests/data-quality.test.ts`;
Next production build; canonical Python tests, Ruff, Alembic check and Compose
validation. An offline build may use an unreachable process-local availability
URL solely to satisfy constructor validation. This is not a runtime database test.
No environment file or deployed connection is changed.
