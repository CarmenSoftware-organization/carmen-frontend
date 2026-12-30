# Asset Batch Disposal (expired assets) — design

Gap item 5 of the Asset FRD UI review. FRD: Disposal v1.2, button "Batch Disposal (Expired Assets)".

## Intent

Accountants write off many fully-used assets at year end. Today each needs its own disposal form.
Batch Disposal picks the expired ones in one screen and creates the disposal documents in one go,
still as drafts, so nothing reaches approvers until each one is checked and submitted.

## Decided (user)

- Result: **one draft per asset**, never submitted automatically (2026-12-17).
- Approach A: two new backend endpoints; drafts are created all-or-nothing (2026-12-17).

## Approaches

- **A (chosen)** — `GET expired-candidates` + `POST batch` that creates every draft in one transaction.
  All-or-nothing; reuses `buildRow`, so amounts equal a single disposal. Two new api_names to allowlist.
- B — FE loops over the existing create. Less backend, but a failure part-way leaves half the drafts
  behind and 50 assets means 50 requests. Rejected.

## Definitions

- **Expired date** of a unit (`tb_asset`) = `depreciation_start_date ?? acquisition_date` + `useful_life_months`.
  Units with no useful life (non-depreciable) never expire and are never candidates.
- **Candidate** = expired date within the chosen range, status `active` or `fully_depreciated`,
  `remain_qty > 0`, not deleted, and no disposal in `draft` / `in_review` for the same asset.

## Backend (carmen-turborepo-backend)

- `GET api/:bu_code/asset-disposal/expired-candidates?from=YYYY-MM-DD&to=YYYY-MM-DD` (from optional) →
  rows `{ asset_id, asset_no, name, category_code, category_name, asset_group_name, expired_date,
  remain_qty, cost, accum_dep, nbv }`, ordered by expired date. Guard copies the disposal list route.
  api_name `asset-disposal.findExpiredCandidates`.
- `POST api/:bu_code/asset-disposal/batch` body
  `{ asset_ids[], disposal_type, doc_date, disposal_date, sale_amount (per document), vat_rate,
  cash_account_id?, gain_loss_account_id?, description? }` → creates one draft per asset with
  `quantity = remain_qty`, through the same `buildRow` as `create`, in one transaction.
  On any violation nothing is written; the error names the asset no and the reason.
  Max 100 assets per call. Guard copies `create`. api_name `asset-disposal.createBatch`.
- Returns `{ created: [{ id, doc_no, asset_id }] }`.

## Frontend (carmen-frontend)

- Disposal list: "Batch Disposal" button next to New Disposal (needs create permission),
  and a KPI card "Expired, awaiting disposal" = candidates with expired date ≤ today.
- Dialog step 1: Expired Date From / To (From optional = everything up to To; To defaults to today), Apply Filter,
  selectable table (Asset No., Name, Category, Group, Expired Date, Remain Qty, Cost, NBV), select all.
- Dialog step 2: shared values — Disposal Type, Doc Date, Disposal Date, Sale Amount per document,
  VAT Rate, Cash account, Gain/Loss account, Remark — plus a count and total cost of the selection.
  "Back" keeps the selection. Confirm → POST batch → toast with the count and a link to the list
  filtered to drafts.

## Not in scope

- Tax Profile / editable tax amount (gap item 6). Submitting the drafts in bulk.

## Deploy order

Backend → allowlist the two api_names → frontend.
