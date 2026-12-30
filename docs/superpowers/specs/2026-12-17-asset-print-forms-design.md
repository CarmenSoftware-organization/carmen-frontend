# Asset print forms (Register · Disposal · Group) — design

Gap item 4 of the asset FRD UI review: FRD pages have **Print Form** on Register and Disposal and
**Print Group Summary** on Asset Group. Today the asset module has no document print at all (the list
"Print" is the browser's own `window.print()`).

## Decided (user, 2026-12-17)

- **Approach A — the same pipeline as every other document (PO / GRN / Spot Check)**: a dedicated
  `GET /api/:bu_code/<entity>/:id/print-viewer` that builds the payload in micro-business from the same
  service code the screen uses, rendered by micro-report from a seeded FastReport `.frx` form.
  Rejected: approach B (FE posts filters to a Postgres `f_xxx` function) — would duplicate NBV /
  accumulated depreciation / gain-loss maths in SQL, so the paper could disagree with the screen.
- All three pages, with a row each in Default Setting → **Print Forms** so a BU can pick another form.
- **Not in scope:** carmen-backstage form-group constant (admins managing asset forms there) — later.
  No signatures, no QR link on the forms.

## Shape

| Page | report_group / PrintDocumentType | api_name (AppIdGuard) | DocHeader | DocDetail rows |
|---|---|---|---|---|
| Register | `ASSET_REGISTER` | `asset-register.print` | code, name, category, register type, status, dates (register/acquire/in-service), vendor, invoice no., location, department, holder, quantity, acquisition cost, useful life, salvage, accumulated depreciation, NBV, remark | units: asset no., serial no., location, department, holder, status, cost, accum., NBV |
| Disposal | `ASSET_DISPOSAL` | `asset-disposal.print` | doc no., doc date, disposal date, type, status, description, asset no./name/register/category/location/department/holder/serial, quantity, cost taken out, accum. dep. taken out, NBV, sale price, VAT rate/amount, gain/loss | journal lines (account, cost center, description, debit, credit) when computable, else none |
| Group | `ASSET_GROUP` | `asset-group.print` | code, name, main category, location, department, status, remark, members, disposed members, total cost, total accum., total NBV | members: asset no., name, register, category, status, cost, accum., NBV |

Amounts are pre-formatted strings in the payload where the reference template does so; the backend
already owns formatting for documents.

## Deploy order

backend (gateway + micro-business) → micro-report `make seed` (3 templates) → allowlist the 3 api_names
on envs that are not allow_all → FE. FE before the allowlist logs users out (new api_name → 401).

## Left to the builder

Exact template layout (portrait A4, title band + header grid + one data band, modelled on
`Spot_Check_Document.content.xml`); fresh UUIDs for the three seed rows; whether `PrintLinkType` needs
new members (only if `renderViaMicroReport` requires a link).
