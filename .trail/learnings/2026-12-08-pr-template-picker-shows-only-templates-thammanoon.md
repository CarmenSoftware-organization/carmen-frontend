---
title: PR template picker shows only templates whose workflow the user can start
author: Thammanoon
date: 2026-12-08
branch: main
cost: { minutes: 32, tokens: 380741 }
id: l-2a04cb83
scope: repo
status: active
src: agent
touches:
  - routes/procurement/purchase-request/from-template/from-template-content.tsx
  - hooks/use-workflow.ts
  - routes/procurement/purchase-request-template/use-prt-table.tsx
  - components/share/audit-cell.tsx
  - components/ui/data-grid/data-grid-table.tsx
  - routes/procurement/purchase-request-template/prt-component.tsx
  - messages/en.json
  - messages/th.json
  - routes/procurement/purchase-request-template/prt-card.tsx
  - routes/procurement/purchase-request/use-purchase-request.ts
---

## Decided
2026-12-08: the user asked that "create PR from template" show only workflows the user may create. The page gate only checks that the user can start *at least one* PR workflow, but a PR made from a template has its workflow locked to the template's, so every template must be filtered by that same per-user `can_create` list. Templates with no workflow are hidden too (they could never be submitted).
2026-12-08: the user picked "add information that helps choose a template" over reshaping the columns. The list now has an Items column (right-aligned, "No Items Yet" in warning colour when empty), an Items row on the grid card, the count in the mobile compact card summary, and an Items column in the Excel export. The list API already returns every template's detail rows, so the count needs no backend change.
2026-12-08 (follow-up): the user also asked to show the Updated column by default and to sort the list by last updated, newest first (`updated_at:desc`). Created stays hidden by default. Because Updated is now visible by default, it counts toward the column width budget: Created By shows from 1260px, Workflow from 1100px, Items from 940px, and Updated from 840px.
2026-12-08: the user chose option A for the "create PR from template" picker: cards fill the width (as many columns as fit, each at least 24rem), "N items" uses plural forms, "0 unit" is hidden from the item preview (template quantities are 0 because the real quantity is entered in the next step), each card shows last-updated date and person, and the cards are sorted by last updated.

## Watch out
- Any new "start document from X" picker (template, duplicate, etc.) needs the same per-item filter; the page-level gate is not enough.
- To check which workflows a user can start in the browser, open the blank /new page and read the Workflow dropdown; the workflow-by-type query is cached long, so it may not show up in the network log on other pages.

In the code:
- filter: routes/procurement/purchase-request/from-template/from-template-content.tsx uses useCreatableWorkflows(WORKFLOW_TYPE.PR) from hooks/use-workflow.ts
- lock: pr-form.tsx (workflow editable only when !template)
- PR #807
- Items cannot be sorted: there is no count column on the backend, so server-side sort would do nothing.
- The column-hiding breakpoints moved because the new column adds 100px: Created By shows from 1100px, Workflow from 940px, and Items from 780px (box width, not screen width). At a 768 screen the box is 662px, which fits the narrowest tier (643).

- routes/procurement/purchase-request-template/use-prt-table.tsx (column `item_count`, columnTier)
- prt-card.tsx, prt-component.tsx (export)
- messages en/th: procurement.purchaseRequestTemplate.itemsCount
- The DataGrid row-clamp wrapper puts `line-clamp-2` on every cell child that has no `data-slot`. That overrides `display` and broke AuditCell's two-line layout in every table (date, time and name ran together on one line). AuditCell now sets `data-slot="audit-cell"` to opt out. A new multi-line cell component needs the same opt-out.

- components/share/audit-cell.tsx (data-slot)
- components/ui/data-grid/data-grid-table.tsx (rowClamp wrapper rule)
- prt-component.tsx: useDataGridState({ defaultSort: "updated_at:desc" })
- Any list call without perpage gets 10 rows from the backend, silently.
- More than 100 creatable templates would still be cut; there is no paging on the picker.

- routes/procurement/purchase-request/use-purchase-request.ts usePurchaseRequestTemplates(params, enabled)
- from-template/from-template-content.tsx TEMPLATE_PAGE_SIZE = 100, sort updated_at:desc
- backend default: carmen-turborepo-backend apps/micro-business/src/libs/paginate.query.ts perpage = 10

## Tried and ruled out
- Narrowing Description and turning Workflow into a chip: it would undo the 18 Nov decision to keep Description as the stretching middle column, so the user did not choose it.
- Adding an Updated column: it already exists (Created/Updated are hidden by default and can be turned on from Toggle Columns).
- Filtering creatable workflows on the frontend (the first fix, PR #807): the picker sent no perpage, so the backend returned only 10 templates (its default). Templates beyond 10 never reached the filter, so a user could see none even though usable templates existed. The workflow filter now goes to the backend (`workflow_id|string:<ids>`).
- perpage=-1: the team stopped fetching whole tables (lazy lookup work); 100 per request is the cap.
- 20rem minimum card width: product names in the preview were cut mid-word.
