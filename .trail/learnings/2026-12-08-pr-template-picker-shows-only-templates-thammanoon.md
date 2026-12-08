---
title: PR template picker shows only templates whose workflow the user can start
author: Thammanoon
date: 2026-12-08
branch: main
cost: { minutes: 8, tokens: 250576 }
id: l-2a04cb83
scope: repo
status: active
src: agent
touches:
  - routes/procurement/purchase-request/from-template/from-template-content.tsx
  - hooks/use-workflow.ts
---

## Decided
2026-12-08: the user asked that "create PR from template" show only workflows the user may create. The page gate only checks that the user can start *at least one* PR workflow, but a PR made from a template has its workflow locked to the template's, so every template must be filtered by that same per-user `can_create` list. Templates with no workflow are hidden too (they could never be submitted).

## Watch out
- Any new "start document from X" picker (template, duplicate, etc.) needs the same per-item filter; the page-level gate is not enough.
- To check which workflows a user can start in the browser, open the blank /new page and read the Workflow dropdown; the workflow-by-type query is cached long, so it may not show up in the network log on other pages.

In the code:
- filter: routes/procurement/purchase-request/from-template/from-template-content.tsx uses useCreatableWorkflows(WORKFLOW_TYPE.PR) from hooks/use-workflow.ts
- lock: pr-form.tsx (workflow editable only when !template)
- PR #807
