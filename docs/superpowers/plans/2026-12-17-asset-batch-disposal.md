# Asset Batch Disposal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create one draft disposal per expired asset from a two-step dialog on the Disposal list.

**Architecture:** micro-business gets `findExpiredCandidates` and `createBatch` on `AssetDisposalService` (batch reuses `buildRow` inside one `runAtomic`); gateway exposes them as `GET asset-disposal/expired-candidates` and `POST asset-disposal/batch`; FE adds a dialog + KPI card on the Disposal list.

**Tech Stack:** NestJS + Prisma (micro-business, backend-gateway, rpc-contract) · React 19 + TanStack Query + RHF/zod (carmen-frontend).

**Spec:** `docs/superpowers/specs/2026-12-17-asset-batch-disposal-design.md`

## Global Constraints

- Drafts only; never submit. All-or-nothing: one transaction for the whole batch.
- Max 100 asset ids per batch; empty list → 400.
- Expired date = `depreciation_start_date ?? acquisition_date` + `useful_life_months` (null life → never a candidate).
- Candidate: status `active` | `fully_depreciated`, `remain_qty > 0`, `deleted_at` null, no disposal of the asset in `draft` / `in_review` (not deleted).
- Each draft: `quantity = remain_qty`, shared `disposal_type, doc_date, disposal_date, sale_amount, vat_rate, cash_account_id, gain_loss_account_id, description`.
- api_names `asset-disposal.findExpiredCandidates` (guard like `findAll`, no `@Permission`) and `asset-disposal.createBatch` (`@Permission accounting.asset create`).
- Comments/JSDoc bilingual EN/TH like the surrounding code. Commits in Thai. Skip writing new tests (user preference); run typecheck, lint, existing suites.

## Review Focus

1. `GET expired-candidates` must be declared **before** `GET :asset_disposal_id` in the gateway, or it is routed as an id.
2. One bad asset in the batch → nothing written; error message names the asset no.
3. Same asset id twice in the body → rejected (would make two drafts for one unit).
4. Lot assets (`remain_qty > 1`) dispose the whole remaining quantity; unit assets quantity 1.
5. Expired-date math across month ends (e.g. start 31 Jan + 1 month) — use the same month-add helper depreciation uses if one exists, else clamp to last day of month.

---

### Task 1: Backend — service, micro handlers, contract, gateway routes

**Files (repo `carmen-turborepo-backend`, worktree `worktrees/asset-batch`, branch `feature/asset-batch-disposal` from `origin/main`):**
- Modify: `apps/micro-business/src/asset/asset-disposal/asset-disposal.service.ts` (add 2 methods)
- Modify: `apps/micro-business/src/asset/asset-disposal/asset-disposal.controller.ts` (2 `@MessagePattern`)
- Modify: `apps/micro-business/src/asset/asset-disposal/dto/*` (batch input schema)
- Modify: `packages/rpc-contract/src/contracts/asset-disposal.ts` (2 entries, by hand: `findExpiredCandidates` → `.rest('GET','/asset-disposal/expired-candidates')`, `createBatch` → `.rest('POST','/asset-disposal/batch')`; gen:rpc-contract rewrites 100+ files, don't run it)
- Modify: `apps/backend-gateway/src/application/asset-disposal/asset-disposal.{controller,service}.ts` (+ swagger DTO if the folder pattern needs it)
- Regenerate: app-api catalog via `bun run scripts/generate-app-api-catalog/run.ts`

**Interfaces — Produces:**
- `findExpiredCandidates({ from?: string; to: string }): Result<{ data: ExpiredCandidate[] }>` where `ExpiredCandidate = { asset_id, asset_no, name, category_code, category_name, asset_group_name: string|null, expired_date: 'YYYY-MM-DD', remain_qty: number, cost: number, accum_dep: number, nbv: number }`, ordered by expired_date then asset_no. `from`/`to` inclusive.
- `createBatch(body: { asset_ids: string[]; disposal_type; doc_date; disposal_date; sale_amount: number; vat_rate: number; cash_account_id?: string|null; gain_loss_account_id?: string|null; description?: string|null }): Result<{ created: { id, doc_no, asset_id }[] }>`; each row built by `buildRow({...shared, asset_id, quantity: remain_qty}, null)`; first error returned as `invalid('<asset_no>: <message>')` style (keep the original error code).
- REST: `GET /api/:bu_code/asset-disposal/expired-candidates?from&to`, `POST /api/:bu_code/asset-disposal/batch`.

- [ ] Step 1: create worktree from `origin/main`; implement service methods (candidates via Prisma query on `tb_asset` + filter expired date in TS; exclude assets with open disposal via a `tb_asset_disposal` lookup).
- [ ] Step 2: micro controller handlers, contract entries, gateway routes (Review Focus 1), catalog regen.
- [ ] Step 3: `bun run check-types` in micro-business and backend-gateway; eslint on changed files; `bunx jest src/asset` in micro-business; `bun run audit:app-api-catalog-drift` and `audit:tcp-drift`. Expected: all pass.
- [ ] Step 4: commit (Thai), push, report SHA.

### Task 2: Frontend — hooks, dialog, KPI card

**Files (repo `carmen-frontend`, branch `feature/asset-batch-disposal`):**
- Modify: `routes/accounting/asset/use-asset-disposal.ts` — `useExpiredDisposalCandidates(range: {from?: string; to: string}, enabled: boolean)` and `useCreateAssetDisposalBatch()` (invalidates the disposal list query key the other mutations use).
- Create: `routes/accounting/asset/asset-disposal-batch-dialog.tsx` — 2-step dialog per spec; step 2 form reuses the account pickers / disposal-type select the detail form uses.
- Modify: `routes/accounting/asset/asset-disposal-list.route.tsx` — "Batch Disposal" button (shown when `canCreate`), KPI "Expired, awaiting disposal" (candidates with `to = today`).
- Modify: `messages/en.json`, `messages/th.json` — keys under the disposal namespace (no `{{}}` / `<word>` in messages).

**Interfaces — Consumes:** Task 1 REST shapes.

- [ ] Step 1: hooks + dialog + list wiring + i18n.
- [ ] Step 2: `bun run typecheck`, eslint on changed files, `bun test:run routes/accounting/asset`. Expected: pass.
- [ ] Step 3: commit (Thai), push.

### Task 3: Manual check (browser, local backend on the batch branch)

- [ ] Open Disposal list on T02 → card shows a count; dialog lists candidates; create 2 drafts; both appear as DRAFT with the shared values; re-open dialog → those assets no longer listed; a batch with a bad account → error, no drafts created.
