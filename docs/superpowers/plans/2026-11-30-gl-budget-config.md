# GL Budget Config Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** หน้าตั้งค่างบประมาณ GL ที่ทำได้ครบเท่า Carmen4 (list ชุดงบ, แก้ทีละกลุ่ม 12 งวดพร้อมยอดปีก่อน, คัดลอก, เทียบ revision, ล็อกงวดปิด) และบรรทัดงบมี dimension ตามกฎของบัญชี

**Architecture:** คงโครง `tb_gl_budget` (ชุดงบ = ปี × revision) เดิม เพิ่ม `dimension_key` + ตารางลูก `tb_gl_budget_detail_dimension` แบบเดียวกับ JV,
ตรวจล็อกงวดปิดใน service, และ endpoint `copy` ฝั่ง server · FE เพิ่มโมดูล `routes/accounting/budget/` (URL `/general-ledger/budget`)
ที่จัดแถวงวดเป็น "กลุ่ม" (cost center × บัญชี × dimension_key) และบันทึกทีละกลุ่มด้วย delta ≤ 12 แถว

**Tech Stack:** BE — NestJS micro-business + backend-gateway, Prisma (tenant schema), rpc-contract generator, error-catalog · FE — Vite + React 19 + React Router 7, TanStack Query, react-hook-form/zod, next-intl style `messages/{en,th}.json`

**Spec:** `docs/superpowers/specs/2026-11-30-gl-budget-config-design.md` (อ่านคู่กันเสมอ โดยเฉพาะ §5.5)

**Repos / branches:** BE `carmen-turborepo-backend` สร้าง branch `feature/gl-budget-config` จาก `origin/main` · FE `carmen-frontend` branch `feature/gl-budget-config` (มีอยู่แล้ว, spec commit `db937eb6`)

## Global Constraints

- **ไม่เขียน test ใหม่** (ความต้องการของผู้ใช้) — ทุก task: implement → static check (typecheck/build/lint) → commit · test เดิมที่เกี่ยวต้องยังผ่าน
- commit message เป็นภาษาไทย (`feat(gl-budget): …`) · PR ภาษาอังกฤษ
- dimension_key = `dimensionRowKey()` ของทุกค่า เรียงตาม `dimension_id` คั่นด้วย `|` · ไม่มี dimension = `''`
- ตัวระบุบรรทัด = `cost_center_id ?? '' | chart_of_accounts_id | dimension_key | period_no`
- งวดล็อก = แถว `tb_gl_period(fiscal_year, period_no)` สถานะ `closed` หรือ `locked` · ไม่มีแถว = เปิด
- error ใหม่ `GL_BUDGET_PERIOD_CLOSED` (HTTP 409) พร้อม `period_no`
- copy: `target: 'next_revision' | 'next_year'`, revision ปลายทาง = max+1 ของปีปลายทาง (1 ถ้าไม่มี), `name` ไม่ส่ง = `"<ชื่อเดิม> (copy)"`, คัดลอกแถวที่อ้างของที่ปิดใช้แล้วตามเดิม
- FE: URL `/general-ledger/budget`, โค้ด `routes/accounting/budget/`, `licenseFeature: "accounting.gl.budget"`, permission resource `accounting.gl.budget` × view/create/update/delete/activate
- FE UI: ปุ่มหลักตัวเดียวต่อหน้า, dark mode, i18n TH/EN ครบ (ห้ามมี `{}`/`<คำ>` ในข้อความ ICU ที่ไม่ใช่ placeholder), สีสถานะข้อความใช้ `text-*-ink`, ตาราง memo `columns`/`data`
- deploy order: migration → micro-business + gateway → allowlist `gl-budgets.copy` → assign license → FE

## Review Focus

1. **งบที่มี dimension ซ้ำชุดแต่ลำดับต่างกัน** (`[A,B]` กับ `[B,A]`) ต้องได้ `dimension_key` เดียวกัน → ถือว่าซ้ำ (409 `GL_BUDGET_DETAIL_DUPLICATE`) — ตรวจด้วย curl ใน Task 2
2. **ลบกลุ่มที่มียอดในงวดปิด** ต้อง 409 `GL_BUDGET_PERIOD_CLOSED` ทั้งคำขอ ไม่ใช่ลบบางแถว — ตรวจด้วย curl ใน Task 3
3. **ปีที่ยังไม่สร้างงวด GL** ต้องสร้าง/แก้ได้ทุกงวด — ตรวจด้วย curl ใน Task 3
4. **บัญชีที่ไม่มีกฎ dimension** ตัวแก้กลุ่มต้องไม่แสดงแถบ dimension และบันทึกได้โดย `dimensions: []` — ตรวจในเบราว์เซอร์ Task 9
5. **ชุดงบที่ไม่ใช่ draft** ทุกปุ่มแก้/ลบกลุ่ม/เพิ่มกลุ่มต้องหาย (อ่านอย่างเดียว) — ตรวจในเบราว์เซอร์ Task 8

---

## Backend (`carmen-turborepo-backend`)

### Task 1: Schema — `dimension_key` + `tb_gl_budget_detail_dimension`

**Files:**
- Modify: `packages/prisma-shared-schema-tenant/prisma/schema.prisma` (model `tb_gl_budget_detail` ~L4745, `tb_dimension` ~L6997, `tb_dimension_value` ~L7035)
- Create: `packages/prisma-shared-schema-tenant/prisma/migrations/20261130120000_gl_budget_detail_dimension/migration.sql`

**Interfaces:**
- Produces: `tb_gl_budget_detail.dimension_key String @default("") @db.VarChar`, relation `tb_gl_budget_detail_dimension[]`; model `tb_gl_budget_detail_dimension` (คอลัมน์/relation/unique/index เหมือน `tb_gl_jv_detail_dimension` ทุกตัว แต่ FK ชื่อ `gl_budget_detail_id` → `tb_gl_budget_detail` onDelete Cascade, map ชื่อ `glbudgetdetaildimension_u`, `glbudgetdetaildimension_value_idx`)

- [ ] **Step 1:** สร้าง branch `git switch -c feature/gl-budget-config origin/main`
- [ ] **Step 2:** แก้ schema: เพิ่ม field + model ใหม่ + back-relation ที่ `tb_dimension`/`tb_dimension_value`; เปลี่ยน `@@unique` ของ detail เป็น `[budget_id, cost_center_id, chart_of_accounts_id, dimension_key, period_no, deleted_at]` (map เดิม `glbudgetdetail_key_u`); อัปเดต comment `///` ให้บอก partial unique ใหม่
- [ ] **Step 3:** เขียน `migration.sql` (additive): `ALTER TABLE tb_gl_budget_detail ADD COLUMN dimension_key varchar NOT NULL DEFAULT ''`; `DROP INDEX glbudgetdetail_key_live_u` แล้ว `CREATE UNIQUE INDEX glbudgetdetail_key_live_u ON tb_gl_budget_detail (budget_id, COALESCE(cost_center_id,'00000000-0000-0000-0000-000000000000'::uuid), chart_of_accounts_id, dimension_key, period_no) WHERE deleted_at IS NULL` (ใช้ nil-uuid แบบเดียวกับ migration `20260915043038_gl_core_budget_template` — เปิดดูแล้วลอกรูปแบบ); drop/recreate constraint `glbudgetdetail_key_u`; `CREATE TABLE tb_gl_budget_detail_dimension` ลอกจาก DDL ของ `tb_gl_jv_detail_dimension` ใน migration ที่สร้างมัน
- [ ] **Step 4:** ตรวจ: `bunx prisma validate --schema packages/prisma-shared-schema-tenant/prisma/schema.prisma` และ `bunx prisma generate --schema packages/prisma-shared-schema-tenant/prisma/schema.prisma` → ไม่มี error
- [ ] **Step 5:** commit `feat(gl-budget): เพิ่ม dimension_key และตาราง dimension ของบรรทัดงบ`

### Task 2: บรรทัดงบรับ/คืน dimension และกันซ้ำด้วย `dimension_key`

**Files:**
- Modify: `apps/micro-business/src/gl/gl-budget/interface/gl-budget.interface.ts`, `gl-budget.service.ts` (`validateLines` L34, `findOne` L76, `create` L145, `update` L201), `dto/gl-budget.serializer.ts`
- Modify: `apps/backend-gateway/src/common/dto/gl-budget/gl-budget.dto.ts`, `apps/backend-gateway/src/application/gl-budgets/swagger/{request,response}.ts`
- Create: `apps/micro-business/src/gl/gl-budget/gl-budget-dimension-key.ts`

**Interfaces:**
- Consumes: Task 1 models; `validateLineDimensions(db, lines, onDate, existing?)` และ `dimensionRowKey(ref)` (ดูการใช้ใน `gl-jv.service.ts` L239, L377–385 เป็นต้นแบบการเขียนแถวลูก + snapshot `lookupColumns`)
- Produces:
  - `IGlBudgetDetailInput.dimensions?: IDimensionRef[]` (ชนิดเดียวกับ JV detail input)
  - `budgetDimensionKey(refs: IDimensionRef[]): string` ใน `gl-budget-dimension-key.ts`
  - response detail แต่ละแถวมี `dimension_key: string` และ `dimensions: { dimension_id, dimension_code, dimension_name, dimension_value_id, value_code, value_name, value_text, value_number, value_date, value_boolean }[]`
  - `details.update[*].dimensions` ถ้าส่งมา = แทนที่ชุดทั้งหมดของแถวนั้น

- [ ] **Step 1:** เขียน `budgetDimensionKey` (sort by `dimension_id`, map `dimensionRowKey`, join `|`)
- [ ] **Step 2:** `validateLines` → async, รับ `fiscalYear` + แถวเดิมของชุด; เรียก `validateLineDimensions` ด้วย `onDate = new Date(Date.UTC(fiscal_year, 0, 1))`; คีย์ซ้ำใช้ตัวระบุบรรทัดใน Global Constraints ทั้งในคำขอและเทียบกับแถว live ที่ไม่ได้ถูก remove/update ในคำขอเดียวกัน
- [ ] **Step 3:** `create`/`update` เขียน `dimension_key` และ `tb_gl_budget_detail_dimension` (update ที่มี `dimensions` = deleteMany ลูกของแถวนั้นแล้ว createMany ใหม่) ใน transaction เดิม; `findOne` include ลูก + ชื่อ dimension/ค่า แล้ว serialize ตาม Produces
- [ ] **Step 4:** gateway DTO (zod) รับ `dimensions` แบบเดียวกับ DTO บรรทัด JV ใน gateway; อัปเดต swagger request/response
- [ ] **Step 5:** static check: `cd apps/micro-business && bun run build` และ `cd apps/backend-gateway && bun run build` ผ่าน
- [ ] **Step 6 (curl บน local :4000 — ใช้ BU ทดสอบเท่านั้น):** สร้าง draft ที่มีสองกลุ่มบัญชีเดียวกัน dimension ต่างกัน → 200; ส่งชุดซ้ำโดยสลับลำดับ dimension → 409 `GL_BUDGET_DETAIL_DUPLICATE` (Review Focus 1)
- [ ] **Step 7:** commit `feat(gl-budget): บรรทัดงบมี dimension ตามกฎบัญชีและกันซ้ำตามชุด dimension`

### Task 3: ล็อกงวดที่ปิดแล้ว

**Files:**
- Modify: `packages/error-catalog/src/catalog.ts` (ต่อจาก `GL_BUDGET_PERIOD_INVALID` ~L1949, id `makeId(MODULE.GL_BUDGET, <ถัดไป>)`, HTTP 409, ข้อความ EN/TH), แล้ว regenerate `packages/error-catalog/reference/error-codes.{json,md}` ตามสคริปต์ของแพ็กเกจ
- Modify: `apps/micro-business/src/gl/gl-budget/gl-budget.service.ts`
- Create: `apps/micro-business/src/gl/gl-budget/gl-budget-period-lock.ts`

**Interfaces:**
- Produces: `findLockedPeriods(db, fiscalYear: number): Promise<Set<number>>`; `assertClosedPeriodsUnchanged(locked: Set<number>, before: Map<string, Decimal>, after: Map<string, Decimal>): Result<null>` — map key = ตัวระบุบรรทัด, ค่าไม่มี = 0, ต่างกันในงวดที่ล็อก → `GL_BUDGET_PERIOD_CLOSED` `{ period_no }`

- [ ] **Step 1:** เพิ่ม error catalog entry + regenerate reference
- [ ] **Step 2:** เขียนสองฟังก์ชันใน `gl-budget-period-lock.ts` (ใช้ `Decimal.equals`)
- [ ] **Step 3:** เรียกใน `create` (before = ว่าง) และ `update` (before = แถว live ของชุด, after = หลังใช้ add/update/remove) ก่อนเขียน DB
- [ ] **Step 4:** static check build micro-business ผ่าน
- [ ] **Step 5 (curl):** ปีที่ไม่มีงวด GL → สร้างทุกงวดได้ (Review Focus 3); ปี T02 ที่มีงวดปิด → แก้ยอดงวดปิด 409, ลบกลุ่มที่มียอดในงวดปิด 409 และ DB ไม่เปลี่ยน (Review Focus 2), แก้งวดเปิด 200
- [ ] **Step 6:** commit `feat(gl-budget): ห้ามแก้ยอดงบของงวดที่ปิดหรือล็อกแล้ว`

### Task 4: `copy` endpoint + `total_amount` ใน list

**Files:**
- Modify: `apps/micro-business/src/gl/gl-budget/{gl-budget.controller.ts,gl-budget.service.ts,interface/gl-budget.interface.ts}`
- Modify (generated): `packages/rpc-contract/src/contracts/gl-budget.ts` ผ่าน `bun run gen:rpc-contract` (ทำ 3 ขั้นตามหัวไฟล์)
- Modify: `apps/backend-gateway/src/application/gl-budgets/{gl-budgets.controller.ts,gl-budgets.service.ts,swagger/*}`, `apps/backend-gateway/src/common/dto/gl-budget/gl-budget.dto.ts`
- Modify: `packages/prisma-shared-schema-backstage/prisma/permission.route-map.ts` (ถัดจาก `'app:gl-budgets:activate'` L362: `'app:gl-budgets:copy': 'create'`)

**Interfaces:**
- Produces: micro `GlBudgetService.copy(id: string, data: { target: 'next_revision' | 'next_year'; name?: string }): Promise<Result<{ id: string; fiscal_year: number; revision: number }>>`; RPC `GlBudget.copy`; gateway `POST api/:bu_code/gl-budgets/:gl_budget_id/copy` guard `new AppIdGuard('gl-budgets.copy')`, `@Permission({ [GL_BUDGET_RESOURCE]: ['create'] })`, HTTP 201; list rows มี `total_amount: string` (Decimal เป็น string)

- [ ] **Step 1:** `copy` ใน service: transaction เดียว สร้าง header status draft + คัดลอกทุก live detail (+ลูก dimension, `dimension_key`) — `next_year` ใช้ `fiscal_year + 1` และตรวจล็อกงวดของปีปลายทางด้วย `assertClosedPeriodsUnchanged` (before ว่าง)
- [ ] **Step 2:** handler micro + gen contract + gateway route/service/swagger (ลอกรูปแบบ `activate`) + route-map
- [ ] **Step 3:** `findAll`: `groupBy` `tb_gl_budget_detail` `_sum.amount` where `budget_id in ids, deleted_at null` แล้ว merge เป็น `total_amount`
- [ ] **Step 4:** static check build ทั้งสอง app ผ่าน
- [ ] **Step 5 (curl):** copy next_revision → revision +1, แถว+dimension ครบ; copy next_year → ปี +1; list มี `total_amount`
- [ ] **Step 6:** commit `feat(gl-budget): คัดลอกชุดงบเป็น revision หรือปีถัดไป และยอดรวมใน list`
- [ ] **Step 7:** push + เปิด PR (EN) ระบุ deploy order และ allowlist `gl-budgets.copy`

---

## Frontend (`carmen-frontend`)

### Task 5: โครงโมดูล — สิทธิ์ เมนู route repository hooks i18n

**Files:**
- Modify: `constant/permissions.ts` (ข้าง `gl_jv_template` L210: `gl_budget: { ...crud("accounting.gl.budget"), activate: "accounting.gl.budget.activate" }`)
- Modify: `constant/api-endpoints.ts` (ข้าง `GL_JV_TEMPLATES` L204: `GL_BUDGETS: (buCode) => \`/api/proxy/api/${buCode}/gl-budgets\``)
- Modify: `constant/module-list.ts` (leaf ใต้ `/general-ledger` หลัง template/allocation: path `/general-ledger/budget`, permission `PERMISSIONS.accounting.gl_budget.view`, licenseFeature `"accounting.gl.budget"`)
- Modify: `routes/router.tsx` (ใกล้ `template-voucher` L936: `budget`, `budget/compare`, `budget/:id` — `compare` ต้องมาก่อน `:id`)
- Modify: `messages/en.json`, `messages/th.json` (namespace `glBudget` ข้าง `jvTemplate` L880)
- Create: `routes/accounting/budget/{budget-types.ts,budget-repository.ts,use-budget.ts,budget-list.route.tsx,budget-detail.route.tsx,budget-compare.route.tsx}` (route files เป็น stub ใน task นี้)

**Interfaces:**
- Produces (`budget-types.ts`): `BudgetStatus = "draft" | "active" | "superseded"`; `Budget { id; doc_version; fiscal_year; revision; name; note: string | null; status; total_amount: number; created_at; updated_at; created_by_name?; updated_by_name? }`; `BudgetLine { id; cost_center_id: string | null; chart_of_accounts_id; period_no; amount: number; dimension_key: string; dimensions: DimensionRef[] }`; `BudgetDetail = Budget & { lines: BudgetLine[] }`; `BudgetLineInput = Omit<BudgetLine, "id" | "dimension_key">`; `BudgetLinesDelta { add: BudgetLineInput[]; update: (BudgetLineInput & { id: string })[]; remove: { id: string }[] }`
- Produces (`budget-repository.ts`, ลอกรูปแบบ `jv-template-repository.ts`): `budgetRepository.{list(bu, params), get(bu, id), create(bu, {fiscal_year, name, note}), update(bu, id, docVersion, { name?, note?, details?: BudgetLinesDelta }), remove(bu, id), activate(bu, id), copy(bu, id, { target, name? })}`
- Produces (`use-budget.ts`, ลอกรูปแบบ `use-jv-template.ts`): `useBudgets(params)`, `useBudget(id?)`, `useBudgetsOfYear(year?: number)` (list filter `fiscal_year`, perpage -1 ได้เพราะชุดต่อปีมีน้อย), `useCreateBudget`, `useUpdateBudget`, `useDeleteBudget`, `useActivateBudget`, `useCopyBudget` — invalidate list+detail

- [ ] **Step 1:** เพิ่ม permission / endpoint / menu / routes / i18n keys ที่ task นี้ใช้
- [ ] **Step 2:** types + repository + hooks
- [ ] **Step 3:** `bun run typecheck` และ `bun test:run constant/` (test เดิมของ module-list permission/license ต้องผ่าน)
- [ ] **Step 4:** commit `feat(gl-budget): โครงโมดูลงบประมาณ สิทธิ์ เมนู และตัวเรียก API`

### Task 6: หน้า list ชุดงบ

**Files:**
- Create: `routes/accounting/budget/budget-list.tsx`, `use-budget-table.tsx`, `budget-create-dialog.tsx`
- Modify: `routes/accounting/budget/budget-list.route.tsx`

**Interfaces:**
- Consumes: Task 5 hooks · list-page-shell + `useListFilters` แบบ `jv-template-list.tsx`
- Produces: ไม่มี (หน้า)

- [ ] **Step 1:** ตารางคอลัมน์ ปี · Revision · ชื่อ · สถานะ (chip ใช้ `bg-[var(--status-*)]`) · ยอดรวม (`useNumberFormatter`) · Created/Updated (skill `add-list-audit-columns`); ตัวกรองปี+สถานะ; แถวคลิกไป `/general-ledger/budget/:id`
- [ ] **Step 2:** ปุ่ม New → dialog (ปี default = ปีปัจจุบัน + 1, ชื่อ, หมายเหตุ) → create → navigate ไป detail; ปุ่ม "Compare revisions" → `/general-ledger/budget/compare?year=<ปีที่กรอง หรือปีปัจจุบัน>`; ปุ่มทั้งสองซ่อนตาม `useCan`
- [ ] **Step 3:** `bun run typecheck` + `bun run lint` ผ่าน
- [ ] **Step 4:** commit `feat(gl-budget): หน้ารายการชุดงบประมาณ`

### Task 7: จัดกลุ่มบรรทัดและคำนวณ delta (logic ล้วน)

**Files:**
- Create: `routes/accounting/budget/budget-groups.ts`

**Interfaces:**
- Produces:
  - `BudgetGroup { key: string; cost_center_id: string | null; chart_of_accounts_id: string; dimension_key: string; dimensions: DimensionRef[]; amounts: number[] /* length 12, index = period_no-1 */; lineIds: (string | null)[] /* length 12 */; total: number }`
  - `groupKey(costCenterId: string | null, accountId: string, dimensionKey: string): string` → `${cc ?? ""}|${acc}|${dimKey}`
  - `groupBudgetLines(lines: BudgetLine[]): BudgetGroup[]` (เรียง cost center, บัญชี, dimension_key)
  - `groupDelta(original: BudgetGroup | null, next: { cost_center_id; chart_of_accounts_id; dimensions: DimensionRef[]; amounts: number[] }, identityChanged: boolean): BudgetLinesDelta` — กติกา: identityChanged หรือ original null → remove ทุก `lineIds` ที่มี + add งวดที่ amount ≠ 0; ไม่งั้นต่องวด: มีแถว & amount เปลี่ยน & ≠ 0 → update (ส่ง `dimensions` ด้วย), มีแถว & amount = 0 → remove, ไม่มีแถว & ≠ 0 → add
  - `identityChanged(original: BudgetGroup, next): boolean` — เทียบ cost center, บัญชี, และชุด `dimension_id→ค่า` (ไม่สนลำดับ)

- [ ] **Step 1:** เขียนฟังก์ชันตาม Interfaces
- [ ] **Step 2:** `bun run typecheck` ผ่าน
- [ ] **Step 3:** commit `feat(gl-budget): จัดแถวงบเป็นกลุ่มและคำนวณ delta ต่อกลุ่ม`

### Task 8: หน้ารายละเอียดชุดงบ

**Files:**
- Create: `routes/accounting/budget/budget-detail.tsx`, `budget-header-card.tsx`, `budget-group-table.tsx`, `use-previous-year-groups.ts`
- Modify: `routes/accounting/budget/budget-detail.route.tsx`

**Interfaces:**
- Consumes: Task 5 hooks, Task 7 `groupBudgetLines`, `groupKey`; `lookup-chart-of-account-by-id`, cost center lookup สำหรับแสดงชื่อ
- Produces: `usePreviousYearGroups(fiscalYear: number): { byKey: Map<string, BudgetGroup>; isLoading: boolean }` (ชุด `active` ของ `fiscalYear - 1`; ไม่มี = map ว่าง); `BudgetGroupTable` props `{ budget: BudgetDetail; prevByKey; readOnly: boolean; onEdit(group); onAdd(); onRemove(group) }`

- [ ] **Step 1:** การ์ดหัวเอกสาร (แบบ PR-style document card): ปี, revision, ชื่อ, หมายเหตุ, สถานะ · actions inline (ไม่ยุบเป็น ⋯): Activate (draft, primary), Copy ▸ (Next revision / Next year), Delete (draft), Comment/Activity ถ้ามี registry
- [ ] **Step 2:** `BudgetGroupTable` คอลัมน์ Cost center · Account · Dimensions (ชิปอ่านอย่างเดียว) · ปีก่อน · ปีนี้ · actions; `readOnly = status !== "draft"` ซ่อน edit/remove/add และแสดงข้อความแนะนำให้ Copy (Review Focus 5) · memo `columns`/`data`
- [ ] **Step 3:** remove กลุ่ม = `update` ด้วย `groupDelta(group, {...amounts: zeros}, true)` หลัง confirm; แสดง error `GL_BUDGET_PERIOD_CLOSED` ผ่าน error catalog เดิม
- [ ] **Step 4:** `bun run typecheck` + `bun run lint`
- [ ] **Step 5:** ตรวจในเบราว์เซอร์ (`bun dev`, BU ทดสอบ): draft แก้ได้, active อ่านอย่างเดียว, คอลัมน์ปีก่อนตรงกับชุด active ปีก่อน
- [ ] **Step 6:** commit `feat(gl-budget): หน้ารายละเอียดชุดงบแบบกลุ่มบรรทัด`

### Task 9: ตัวแก้กลุ่ม (12 งวด + dimension + ปีก่อน + ล็อกงวด)

**Files:**
- Create: `routes/accounting/budget/budget-group-editor.tsx`, `budget-group-form-schema.ts`
- Modify: `routes/accounting/budget/budget-detail.tsx` (เปิด editor จาก `onEdit`/`onAdd`)

**Interfaces:**
- Consumes: Task 7 `groupDelta`, `identityChanged`; Task 8 `usePreviousYearGroups`; `useGlPeriods()` (`hooks/use-accounting-master.ts`) → งวดที่ `fiscal_year` ตรงและ `status` เป็น `closed|locked` = ล็อก; `useGlDimensions`, `readCoaRules`/`coaRulesKey` (`lib/coa-dimension-rules.ts`), `visibleLineDimensions` (`lib/visible-line-dimensions.ts`), `LineDimensionStrip` (`components/dimension/line-dimension-strip.tsx`) — ลอกการคำนวณ `requiredIds`/`invalidIds` จาก `accounting-document-detail.tsx` L2215–2240
- Produces: `BudgetGroupEditor` props `{ open; onOpenChange; budget: BudgetDetail; group: BudgetGroup | null; prev: BudgetGroup | undefined }`

- [ ] **Step 1:** zod schema: `cost_center_id` nullable, `chart_of_accounts_id` required, `dimensions: DimensionRef[]`, `amounts: number[]` ยาว 12 — ไม่บังคับ ≥ 0 (backend รับค่าติดลบ) แสดงผล 2 ตำแหน่ง
- [ ] **Step 2:** Sheet: แถว cost center + บัญชี → `LineDimensionStrip` (ซ่อนเมื่อ `visibleLineDimensions` ว่าง — Review Focus 4) → ตาราง 12 งวด (Period · วันสิ้นงวด · ปีก่อน · ปีนี้ input) แถวรวม; งวดล็อก = input disabled + ไอคอนกุญแจ + tooltip; ปุ่ม "คัดลอกจากปีก่อน" เติมเฉพาะงวดที่ไม่ล็อก; footer Cancel + Save (primary)
- [ ] **Step 3:** Save → `useUpdateBudget` ด้วย `groupDelta(...)` และ `doc_version` ของชุด; สำเร็จปิด sheet; 409 แสดงข้อความ catalog; ป้ายเตือนเมื่อบัญชี/cost center/ค่า dimension ของกลุ่มเป็น inactive
- [ ] **Step 4:** `bun run typecheck` + `bun run lint`
- [ ] **Step 5:** ตรวจในเบราว์เซอร์: เพิ่มกลุ่มใหม่ที่บัญชีมีกฎ mandatory (ชิปแดงเมื่อขาด), บัญชีไม่มีกฎ (ไม่มีแถบ), แก้ยอด, เปลี่ยนบัญชีของกลุ่มเดิม, งวดปิดล็อก — dark mode + มือถือ/1366/4K
- [ ] **Step 6:** commit `feat(gl-budget): ตัวแก้กลุ่มงบ 12 งวดพร้อม dimension และยอดปีก่อน`

### Task 10: หน้าเทียบ revision

**Files:**
- Create: `routes/accounting/budget/budget-compare.tsx`
- Modify: `routes/accounting/budget/budget-compare.route.tsx`

**Interfaces:**
- Consumes: `useBudgetsOfYear(year)`, `useQueries` ของ `budgetRepository.get` ต่อชุด, Task 7 `groupBudgetLines`/`groupKey`
- Produces: หน้า

- [ ] **Step 1:** ตัวเลือกปี (query `?year=`), ตารางแถว = union ของกลุ่มทุก revision (key `groupKey`), คอลัมน์ = revision ทุกชุดเรียงน้อย→มาก (หัวคอลัมน์ `R<n> · ชื่อ`, ชุด active ไฮไลต์), ค่า = total ของกลุ่ม หรือ "—"; แถวขยายดู 12 งวด; memo data
- [ ] **Step 2:** `bun run typecheck` + `bun run lint`
- [ ] **Step 3:** ตรวจในเบราว์เซอร์กับปีที่มี ≥ 2 revision (สร้างจาก copy next_revision)
- [ ] **Step 4:** commit `feat(gl-budget): หน้าเทียบงบทุก revision ของปี`
- [ ] **Step 5:** `trail check`, push, เปิด PR (EN) ระบุว่า BE PR ต้อง deploy + allowlist `gl-budgets.copy` + assign license ก่อน
