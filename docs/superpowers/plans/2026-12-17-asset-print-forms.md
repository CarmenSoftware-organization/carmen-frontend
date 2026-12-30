# Asset print forms Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Print Form on Asset Register and Asset Disposal detail, Print Group Summary on Asset Group detail.

**Architecture:** Same pipeline as Spot Check (`SC`): gateway `print-viewer` route → RPC → micro-business builds `DocHeader`/`DocDetail` and calls `renderViaMicroReport` → micro-report renders a seeded `.frx` form → FE opens `viewer_url`.

**Tech Stack:** NestJS (gateway + micro-business), Go micro-report seed set (FastReport XML), Vite/React FE.

**Spec:** `docs/superpowers/specs/2026-12-17-asset-print-forms-design.md`

## Global Constraints

- report_group / PrintDocumentType values: `ASSET_REGISTER`, `ASSET_DISPOSAL`, `ASSET_GROUP`.
- api_names: `asset-register.print`, `asset-disposal.print`, `asset-group.print` (regenerate the app API catalog).
- Backend work happens in a git worktree (`carmen-turborepo-backend/worktrees/…`), never by switching the main checkout: local micro-business runs from it.
- No new test files (user preference); typecheck + lint + existing suites must pass.
- Commits in Thai, PRs in English, merge commits only.

## Review Focus

- `template_id` from the BU's Print Forms setting must belong to the right report_group, else fall back to the default.
- Disposal whose journal cannot be computed (missing accounts) still prints the header with no detail rows, not a 500.
- Register with zero units / Group with zero members prints an empty table, not an error.
- A user without view permission on the entity cannot print it (route guarded like the entity's GET).
- Thai text in names renders (font in the template supports Thai, as the other forms do).

---

### Task 1: Backend print-viewer for the three entities

**Files:** gateway `apps/backend-gateway/src/application/asset-{register,disposal,group}/` (controller + service), `packages/rpc-contract/src/contracts/asset-{register,disposal,group}.ts`, micro-business `apps/micro-business/src/asset/asset-{register,disposal,group}/` (controller + service), `apps/micro-business/src/common/print-report.helper.ts` (only if `PrintLinkType`/document type unions need the new values), app API catalog.

- [ ] Route `GET :bu_code/asset-<x>/:id/print-viewer?template_id=` mirroring `spot-checks.controller.ts:1048-1086` (AppIdGuard per Global Constraints, `ParseUUIDPipe` optional `template_id`).
- [ ] RPC `asset-<x>.print-to-report` → micro-business handler loads the entity through the existing find-one code path and calls `renderViaMicroReport({documentType: 'ASSET_…', datasetPrefix: 'Doc', buildHeader, buildDetail, …})` with the columns in the spec table.
- [ ] Rebuild rpc-contract package; `bun run check-types` for gateway + micro-business; lint changed files.
- [ ] Commit.

### Task 2: micro-report seed templates

**Files:** `micro-report/db/seed/report-templates/_metadata.json`, three new `Asset_*_Document.content.xml`.

- [ ] Three rows modelled on the SC portrait row: fresh UUID, `report_group` per Global Constraints, `template_type: "form"`, `source_type: "view"`, `is_default: true`, `is_standard: true`, no `signature_config`.
- [ ] Each `.frx` declares `ADMIN_Bu`, `DocHeader`, `DocDetail` with exactly the column names Task 1 sends.
- [ ] Commit.

### Task 3: Frontend buttons + Print Forms rows

**Files:** `lib/print-document.ts`, `lib/print-form-config.ts`, `routes/system-admin/company-profile/company-profile-config-registry.ts`, `messages/{en,th}.json`, `routes/accounting/asset/asset-{register,disposal,group}-detail.route.tsx`.

- [ ] Add the three types to `PrintDocumentType`, `DEDICATED_PRINT_ENDPOINTS`, `PRINT_FORM_DOCUMENT_TYPES`, registry rows + labels.
- [ ] `<PrintDocumentButton documentType=… documentId=…>` in each detail toolbar, view mode only, once the record exists.
- [ ] typecheck, eslint, `bun test:run routes/accounting routes/system-admin lib`; commit.

### Task 4: Verify + ship

- [ ] Local: seed micro-report into the dev platform DB only with the user's approval (shared DB), then print each page in the browser.
- [ ] `trail check`, PRs in the three repos with deploy order from the spec.
