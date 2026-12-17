# Asset extra columns and cards (gap item 7, groups A + B) — design and plan

> **For agentic workers:** implement task by task; skip writing new tests (user preference) but run typecheck, lint and existing suites.

**Goal:** Close the column / card gaps the FRD review found that the data already supports.

**Decided (user, 2026-12-17):** do group A (FE only) and group B (small backend). Group C is out of scope and becomes "ต่างโดยตั้งใจ" in the gap doc: Pre-Register Total incl. VAT (lines store no VAT) and Depreciation tab Days / Dept / Location (monthly method; no location snapshot on depreciation lines).

## Global Constraints

- Follow each page's existing column / Kpi patterns; no new colours or font sizes (design system, dark mode).
- i18n en + th for every new label; no `{{}}` or `<word>` in messages.
- New api_name must be allowlisted before FE deploys. Backend change ships before FE.
- Bilingual EN/TH JSDoc in backend like the surrounding code. Commits in Thai.

## Task 1 — Backend (carmen-turborepo-backend, worktree `worktrees/asset-extra`, branch `feature/asset-extra-columns` from `origin/main`)

1. **Group members**: `AssetGroupMemberSchema` (micro-business `asset-group/dto/asset-group.serializer.ts`) and the query that feeds it add
   `location_name: string|null`, `department_name: string|null`, `holder_name: string|null`.
   Source: the member's `tb_asset` row — prefer `tb_asset_location.name` / `tb_asset_department.name` via `asset_location_id` / `asset_department_id`; fall back to the denormalised `location_name` / `department_name` columns. Gateway serializer/swagger must pass the new keys through (gateway strips unknown keys).
2. **Pre-Register KPI**: `GET api/:bu_code/asset-pre-register/kpi` → `data: { pending_count, pending_amount, registered_count, void_count, last_import_at: ISO string|null }`
   over live rows (`deleted_at` null) of the BU; amounts are `total_amount` sums; `last_import_at` = max `created_at`. Guard copies the pre-register list route (`findAll`). api_name `asset-pre-register.getKpi`. Declare before any `:id` GET route. Contract entry by hand (do not run gen:rpc-contract); regenerate the app api catalog.
3. Checks: check-types micro-business + gateway, eslint on changed files, `bunx jest src/asset`, `audit:app-api-catalog-drift`, `audit:tcp-drift`. Commit, push; no PR.

## Task 2 — Frontend (carmen-frontend, branch `feature/asset-extra-columns`)

1. `asset-disposal-list.route.tsx`: columns **Disposed Cost** (`cost_out`) and **Tax Amt** (`vat_amount`), money-formatted, right-aligned, placed after Quantity and after Sale Price respectively; include them in the grid-card view if that view lists amounts.
2. `asset-group-list.route.tsx`: column **Total Accum. Depre.** (`summary.total_accum_dep`) between Total Cost and Total NBV, list + grid card.
3. `asset-group-members.tsx`: columns **Location / Department** (one column, `location_name · department_name`) and **Holder**; types in `use-asset-group.ts` get the three optional nullable fields.
4. `asset-pre-register-list.route.tsx` + `use-asset-pre-register.ts`: `useAssetPreRegisterKpi()` reading the endpoint above; cards become Total · Pending (count) · Pending amount · Registered · Void · Last import (date-time in the user's format, "–" when null). Pending count/amount come from the KPI endpoint, not the current page.
5. Checks: `bun run typecheck`, eslint on changed files, `bun test:run routes/accounting/asset`. Commit, push; no PR.

## Review Focus

1. Group member rows for assets with no location / department / holder render empty, not "null".
2. Pre-Register KPI reflects the whole BU, not the visible page; it refreshes after register / void / import (invalidate with the pre-register query key).
3. Gateway passes the new member keys (missing them = silently empty columns).
4. `GET asset-pre-register/kpi` is not swallowed by a `:id` route.
5. Card grid stays readable at mobile / tablet widths with 6 cards.

## Deploy order

Backend → allowlist `asset-pre-register.getKpi` → frontend.
