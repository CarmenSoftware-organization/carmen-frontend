---
title: "User Activity shows readable devices, and export stops at 2,000 rows because of the gateway rate limit"
author: Thammanoon
date: 2026-12-30
branch: feature/user-activity-readable
cost: { minutes: 10, tokens: 284287 }
id: l-b8162fe1
scope: repo
status: active
src: agent
touches:
  - components/share/display-mode-toggle.tsx
  - components/share/list-load-more.tsx
  - components/ui/data-grid/columns.tsx
  - components/ui/data-grid/data-grid-table.tsx
  - messages/en.json
  - messages/th.json
  - routes/system-admin/document/document-component.tsx
  - routes/system-admin/document/document-icon-grid.tsx
  - routes/system-admin/document/document-measure-button.tsx
  - routes/system-admin/document/document-preview-view.tsx
---

## Decided
2026-12-30: the page answers "who signed in, when, from where". Raw user agents become "Chrome 161 · Windows", IPv4-mapped IPs lose `::ffff:`, and non-browser clients (curl, node, headless) are marked "not a browser" so they stand out. The Description column is gone because it repeated Action + User on every row. Export covers every page that matches the filters, up to 2,000 rows, and says how many were left out.

## Tried and ruled out
Exporting the whole log: about 5,300 rows is 54 requests of 100, and the gateway answered 429 part way, so no file was made. The limit is per IP, and people at one site can share an IP.

## Watch out
- User name cannot be sorted on the server: names are joined in after the query, and `sort=actor_user` returns 400, which replaced the whole page with an error. The Activity Log page uses the same endpoint.
- `action` takes a single enum value; `login,logout` returns 400.
- Search only matches the description, which holds the email, so searching a person's name finds nothing. Use the User filter.
- Export on most other list pages still sends the current page only.

In the code: routes/system-admin/user-activity/describe-client.ts, routes/system-admin/user-activity/use-user-activity.ts, routes/system-admin/user-activity/use-user-activity-table.tsx, routes/system-admin/activity-log/activity-log-component.tsx
