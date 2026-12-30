---
title: Running Code page searches in the browser and derives when numbers start over from the format
author: Thammanoon
date: 2026-12-30
branch: feature/running-code-restart-search
cost: { minutes: 18, tokens: 278320 }
id: l-f614ef85
scope: repo
status: active
src: agent
touches:
  - messages/en.json
  - messages/th.json
  - routes/accounting/documents/accounting-document-detail.tsx
  - routes/accounting/documents/accounting-jv-edit-lines.test.tsx
  - routes/accounting/journal-voucher/journal-voucher-http-repository.test.ts
  - routes/accounting/journal-voucher/journal-voucher-http-repository.ts
  - routes/accounting/journal-voucher/journal-voucher-source.test.ts
  - routes/accounting/journal-voucher/journal-voucher-source.ts
  - types/journal-voucher.ts
  - constant/permissions.ts
---

## Decided
2026-12-30: The Running Code list searches in the browser over what the user sees (document name, key, example number, own note). It loads 100 rows at once, still with lazy load after that. A "Starts over" column shows when the sequence goes back to 1.

There is no reset setting in the backend. It looks for the last number only among documents whose other parts are identical, so the sequence restarts whenever the date or data part changes. The column is computed from the format parts.

## Tried and ruled out
Sending the search to the backend: it only searches the raw key, so "AP Invoice", the name the page itself shows, found nothing.

## Watch out
- The backend refuses a format without exactly one sequence part. The dialog checks the same thing before saving.
- The Starts over column only shows when the table box is at least 1000px wide. Below that the 660px width budget is already used up.
- A date pattern that repeats (month without year) shows a dash, because its numbers carry on from an earlier year.

In the code:
- routes/system-admin/running-code/running-code-config.ts: restartRule, countRunning
- routes/system-admin/running-code/running-code-labels.ts: matchesSearch
- backend: common/helpers/document-number.helper.ts reserveDocumentNumbers, running-code-config.validator.ts
