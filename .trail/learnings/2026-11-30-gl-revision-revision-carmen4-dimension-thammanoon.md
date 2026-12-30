---
title: "งบประมาณ GL ใช้ revision เป็นชุดงบทั้งปี ไม่ใช่คอลัมน์ revision ต่อบัญชีแบบ Carmen4 และ dimension เป็นส่วนหนึ่งของตัวระบุบรรทัดงบ"
author: Thammanoon
date: 2026-11-30
branch: feature/gl-budget-config
cost: { minutes: 40, tokens: 262943 }
id: l-dfa0479c
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/plans/2026-11-30-gl-budget-config.md
  - docs/superpowers/specs/2026-11-30-gl-budget-config-design.md
  - ".superpowers/sdd/2026-11-30-gl-budget-config/progress.md"
  - ".superpowers/sdd/2026-11-30-gl-budget-config/common-context.md"
  - routes/accounting/budget/budget-create-dialog.tsx
  - routes/accounting/budget/budget-groups.ts
  - routes/accounting/budget/budget-types.ts
  - routes/accounting/budget/use-budget.ts
  - routes/accounting/budget/budget-compare.tsx
  - messages/en.json
---

## Decided
2026-11-30 ผู้ใช้เลือกคงโครง backend เดิม: revision คือชุดงบทั้งปี (draft → active → superseded, active ได้ชุดเดียวต่อปี) และให้หน้าจอทำได้ครบเท่า Carmen4 ด้วยการคัดลอกชุด คอลัมน์ยอดปีก่อน และหน้าเทียบ revision ผู้ใช้ขอแค่ฟังก์ชันครบ ไม่ต้องหน้าตาเหมือน Carmen4
dimension เป็นส่วนหนึ่งของตัวระบุบรรทัดงบ (cost center × บัญชี × ชุด dimension × งวด) บัญชีเดียวกันจึงตั้งงบแยกตาม event หรือโครงการได้ และพร้อมให้รายงาน budget vs actual ในอนาคต
งวดที่ปิดหรือล็อกแล้วแก้ยอดงบไม่ได้ ส่วนปีที่ยังไม่ได้สร้างงวด GL ถือว่าเปิดทุกงวด
2026-11-30 (GL budget pages): when a page needs all rows of a small set, such as every budget revision of one year, send `perpage: 100`, not -1. Numeric filters use `field|number:value`.

## Tried and ruled out
- ทำ Revision 1–4 เป็นคอลัมน์ต่อบัญชีแบบ Carmen4: ต้องรื้อ schema และ API ที่ merge ไปแล้ว (PR #617) และจำกัด revision ไว้ที่ 4
- ใช้ dimension เป็นแค่ป้ายกำกับ: บัญชีหนึ่งจะมีงบได้ชุดเดียว แยกยอดตาม dimension ไม่ได้
- ผูก dimension ที่ระดับชุดงบ: ชนกับกติกาที่ให้แต่ละปี active ได้ชุดเดียว
- `perpage: -1` for "fetch all": the gateway PaginateSchema only accepts 1–100. -1 returns 400 INVALID_PERPAGE, and a page that treats the failure as "no data" hides the error (the previous-year column silently showed nothing).
- `fiscal_year|int:2026`: the backend QueryParams has no `int` type, so it falls through to the default string `contains`, which does not work on an Int column.

## Watch out
`localhost:4000` คือฐาน dev ที่ใช้ร่วมกัน ตอน implement จึงไม่ได้ migrate และไม่ได้ทดสอบด้วย curl หรือเบราว์เซอร์ ต้องตรวจมือหลัง deploy
deploy ตามลำดับ: migration → BE → allowlist `gl-budgets.copy` → assign license `accounting.gl.budget` → FE

In the code: spec docs/superpowers/specs/2026-11-30-gl-budget-config-design.md, plan docs/superpowers/plans/2026-11-30-gl-budget-config.md; BE `tb_gl_budget_detail.dimension_key` + `tb_gl_budget_detail_dimension`; FE routes/accounting/budget/ (URL /general-ledger/budget)
Both mistakes pass typecheck and per-task review. Only a reviewer reading the gateway paginate DTO caught them. Check it before adding any new list call.

In the code: backend apps/backend-gateway/src/shared-dto/paginate.dto.ts (MAX_PERPAGE=100), apps/micro-business/src/common/libs/paginate.query.ts castFilterValue (number/num, bool/boolean, date/datetime, contains/like, enum); FE routes/accounting/budget/use-budget.ts useBudgetsOfYear
