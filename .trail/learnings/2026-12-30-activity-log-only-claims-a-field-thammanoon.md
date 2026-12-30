---
title: Activity Log only claims a field changed when the log really holds the values from before
author: Thammanoon
date: 2026-12-30
branch: feature/activity-log-readable
cost: { minutes: 14, tokens: 277980 }
id: l-6dcd8e20
scope: repo
status: active
src: agent
touches:
  - hooks/use-activity-log.ts
  - messages/en.json
  - messages/th.json
  - routes/system-admin/activity-log/activity-log-component.tsx
  - routes/system-admin/activity-log/use-activity-log-table.tsx
  - routes/system-admin/shared/day-range.ts
  - routes/system-admin/user-activity/use-user-activity.ts
  - routes/system-admin/user-activity/user-activity-component.tsx
  - components/list-filter/list-toolbar.tsx
  - routes/system-admin/shared/activity-action-label.tsx
---

## Decided
2026-12-30: each row says which document it was (number or name) and what changed, in place of the auto-written "update on tb_x (uuid)". When the log has no real "before" values the page says "Previous values not recorded" and lists the stored values without arrows. The raw data stays available in a closed section of the details panel.

## Tried and ruled out
Comparing before and after on every row: many rows would claim that every field changed, because their "before" is only the lookup condition of the database command.

## Watch out
- Three shapes of log exist: a full before/after, `old_data = { where }` with a full after, and bulk writes with `new_data = { data, count }`. Showing real changes for the last two needs a backend change that stores the row before it is written.
- The Activity panel on every document shares the same change list, so a field hidden there is hidden on all of them.
- Search on this page matches only the auto-written description, which holds the record id, not the document number.

In the code: routes/system-admin/activity-log/activity-record.ts, components/share/activity-changes.tsx, components/share/activity-format.ts
