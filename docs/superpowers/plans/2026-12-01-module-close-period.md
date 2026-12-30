# Close Period ต่อโมดูลบัญชี Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เมนู Close Period ใต้ GL / AP / AR / Asset ที่ปิดได้เฉพาะงวดถัดไป และ backend บังคับลำดับข้ามปี

**Architecture:** BE แก้ `GlPeriodService` 4 method (ไม่มี schema/endpoint ใหม่) · FE ทำ logic ลำดับเป็นฟังก์ชัน pure ใน `lib/`
+ action hook ใน `hooks/` + `ClosePeriodPanel` ใน `components/` แล้วใช้ทั้งใน route ใหม่ใต้ `routes/accounting/` และหน้า System Admin

**Tech Stack:** NestJS + Prisma (micro-business) · Vite + React 19 + React Router 7 + TanStack Query/Table + use-intl

**Spec:** `docs/superpowers/specs/2026-12-01-module-close-period-design.md`

## Global Constraints

- **ไม่เขียน test ใหม่** (นโยบายผู้ใช้) — แต่ละ task: implement → typecheck/lint → commit · suite เดิมต้องผ่านก่อน merge
- commit message ภาษาไทย · PR ภาษาอังกฤษ
- ไม่มี migration / seed / allowlist / error code ใหม่ — ใช้ `GL_PERIOD_SEQUENCE`, `GL_PERIOD_MODULE_SEQUENCE`, `GL_PERIOD_MODULE_GL_CLOSED`
- "ปีก่อน/ปีถัดไป" = ปีที่มีแถว `tb_gl_period` (deleted_at null) ใกล้ที่สุดที่ต่ำกว่า/สูงกว่า · ไม่มี = ไม่บล็อก
- แถวโมดูลของงวดที่ GL `status !== open` ถือว่า "ผ่าน" ในการตรวจลำดับ (ทั้ง BE และ FE)
- GL มีงวด 1–13, โมดูลมี 1–12 (`LAST_MODULE_PERIOD = 12`) · GL งวด 13 ไม่รอโมดูล
- FE: import ข้าม `routes/<module>/` ห้าม (ESLint) — ของที่ใช้ทั้ง `routes/accounting/` และ `routes/system-admin/` อยู่ `components/` `hooks/` `lib/` เท่านั้น
- FE: ตารางใช้ `"use no memo";` + memo columns/data (`routes/CLAUDE.md`) · ข้อความสถานะใช้ `text-success-ink`/`text-warning-ink` · ขนาดตัวอักษรใน ladder · อ่านออกทั้ง light/dark
- i18n: แก้ทั้ง `messages/en.json` และ `messages/th.json` · ห้ามมี `{{` หรือ `<คำ>` ในข้อความ

## Review Focus

1. BU ที่ยังไม่เคยปิดงวดเลยและมีหลายปี → งวดถัดไปคือ งวด 1 ของ**ปีเก่าสุด** ไม่ใช่ปีปัจจุบัน
2. ปีล่าสุดปิดครบทุกงวด → การ์ดบอกให้สร้างปีถัดไป ไม่ใช่การ์ดว่าง/crash
3. แถวโมดูลเปิดค้างใต้ GL ที่ปิดแล้ว (license ซื้อทีหลัง) → FE ข้ามงวดนั้น และ BE ยอมให้ปิดงวดถัดไป
4. `modules` เป็น undefined (backend เก่า) → หน้าโมดูลแสดง empty state `noModuleData` ไม่ใช่บอกว่างวด 1 ต้องปิด
5. ผู้ใช้มีสิทธิ์ view แต่ไม่มี close/reopen → เห็นการ์ดและประวัติ ไม่มีปุ่ม

(ตรวจทั้ง 5 ข้อด้วยมือใน Task 6)

---

### Task 1: Backend — ลำดับข้ามปี + แถวโมดูลใต้ GL ที่ปิดถือว่าผ่าน

รีโป `carmen-turborepo-backend` branch `feature/module-close-period` (แตกจาก `main`)

**Files:**
- Modify: `apps/micro-business/src/gl/gl-period/gl-period.service.ts` (`close` ~179, `closeModule` ~251, `reopenModule` ~319, `reopen` ~390)

**Interfaces:**
- Produces (private ใน `GlPeriodService`):
  - `findAdjacentYear(db: Pick<Prisma.TransactionClient,'tb_gl_period'>, fiscalYear: number, direction: 'prev' | 'next'): Promise<number | null>` — `findFirst` ที่ `fiscal_year lt/gt`, `deleted_at: null`, orderBy `fiscal_year desc/asc`
  - `modulePeriodPasses(row: { status } | null, glStatus: enum_gl_period_status): boolean` — `glStatus !== open || row?.status === closed`

- [ ] **Step 1: `close` (GL)** — เมื่อ `period.period_no === 1`: `prev = findAdjacentYear(tx, fy, 'prev')`; ถ้ามี ให้หา GL งวด 13 ของ `prev`; ไม่เจอ หรือ `status === open` → `GL_PERIOD_SEQUENCE` params `{ period_no, fiscal_year: prev }`
- [ ] **Step 2: `closeModule`** — แทนเงื่อนไขงวดก่อนหน้าเดิม: หางวดก่อนหน้า = (`period_no - 1` ปีเดียวกัน) หรือ (งวด 12 ของ `prev` เมื่อ `period_no === 1` และมี `prev`) โดย include แถวโมดูลของ `module` · ไม่เจองวด หรือ `!modulePeriodPasses(row, prevPeriod.status)` → `GL_PERIOD_MODULE_SEQUENCE` `{ period_no, module }` (period 1 ไม่มีปีก่อน = ผ่าน)
- [ ] **Step 3: `reopenModule`** — หลังเช็ก `laterClosed` เดิม: `next = findAdjacentYear(tx, fy, 'next')`; ถ้ามี และมีแถว `module` ของปี `next` ที่ `closed` **ภายใต้ GL งวดที่ `open`** → `GL_PERIOD_MODULE_SEQUENCE`
- [ ] **Step 4: `reopen` (GL)** — หลังเช็ก `laterNotOpen` เดิม: `next` มีงวด GL ที่ `status !== open` → `GL_PERIOD_SEQUENCE` `{ period_no, reason: 'later year periods must be open first' }`
- [ ] **Step 5: อัปเดต JSDoc** ของ 4 method (EN/TH ตามสไตล์ไฟล์) ให้บอกกฎข้ามปี
- [ ] **Step 6: ตรวจ** — `cd apps/micro-business && bun run check-types && bun run lint` → ไม่มี error · `bun run test` → ผลเท่ากับบน `main` (ดู memory known-failing-tests)
- [ ] **Step 7: Commit** — `git commit -m "feat(gl-period): บังคับลำดับปิด/เปิดงวดข้ามปี และให้งวดโมดูลใต้ GL ที่ปิดแล้วถือว่าผ่าน"`

### Task 2: FE — logic ลำดับงวด + action hook (shared layer)

**Files:**
- Create: `lib/accounting-period/period-sequence.ts`
- Create: `hooks/use-period-action.ts`
- Modify: `types/accounting-master.ts` (เพิ่ม `export type PeriodLedger = "gl" | AccountingPeriodModule;`)

**Interfaces:**
- Produces (`lib/accounting-period/period-sequence.ts`):
  - `sortPeriods(periods: GlPeriodMaster[]): GlPeriodMaster[]` — เรียง `(fiscal_year, period_number)` asc
  - `ledgerStatus(p: GlPeriodMaster, ledger: PeriodLedger): "open" | "closed" | "locked" | "passed" | null` — GL: `p.status` · โมดูล: งวด 13 → `null`; GL ไม่ open → `"passed"`; ไม่งั้น `p.modules?.[ledger]?.status ?? null`
  - `nextPeriodToClose(periods: GlPeriodMaster[], ledger: PeriodLedger): GlPeriodMaster | null` — ตัวแรกใน `sortPeriods` ที่ `ledgerStatus === "open"`
  - `closedHistory(periods, ledger): GlPeriodMaster[]` — `ledgerStatus` เป็น `closed`/`locked` เรียงใหม่→เก่า (ไม่รวม `passed`)
  - `canReopen(p: GlPeriodMaster, history: GlPeriodMaster[], ledger): { ok: boolean; reason?: "notLatest" | "locked" | "glClosed" }` — ต้องเป็น `history[0]`; GL `locked` → locked; โมดูลที่ GL ไม่ open → glClosed
  - `blockingModules(p: GlPeriodMaster, licensed: AccountingPeriodModule[]): AccountingPeriodModule[]` — งวด ≤12 และมี `modules`: โมดูลใน `licensed` ที่ status ไม่ใช่ `closed`
  - `hasModuleData(periods): boolean` — `periods.some(p => !!p.modules)`
- Produces (`hooks/use-period-action.ts`): `usePeriodAction(): { run(id: string, ledger: PeriodLedger, action: "close" | "reopen"): Promise<void>; pendingId: string | null }` — GL ยิง `${API_ENDPOINTS.GL_PERIODS(bu)}/${id}/${action}`, โมดูลยิง `API_ENDPOINTS.GL_PERIOD_MODULE_ACTION(bu, id, ledger, action)` · โยน `ApiError` · invalidate `["accounting-master","gl-periods",buCode]` (รวมของ `use-module-period-action.ts` + `updatePeriod` ใน `gl-period-tab.tsx`)

- [ ] **Step 1:** เขียน `period-sequence.ts` ตาม signature ข้างบน (ไม่มี React)
- [ ] **Step 2:** เขียน `use-period-action.ts`
- [ ] **Step 3: ตรวจ** — `bun run typecheck && bunx eslint lib/accounting-period hooks/use-period-action.ts` → ผ่าน
- [ ] **Step 4: Commit** — `feat(accounting-period): logic งวดถัดไป/ประวัติ และ hook ปิด-เปิดงวดรวม GL กับโมดูล`

### Task 3: FE — `ClosePeriodPanel`

**Files:**
- Create: `components/accounting-period/close-period-panel.tsx`
- Create: `components/accounting-period/close-period-history.tsx` (ตาราง)
- Modify: `messages/en.json`, `messages/th.json` — namespace ใหม่ `closePeriod` ระดับบนสุด

**Interfaces:**
- Consumes: Task 2 ทั้งหมด · `useGlPeriods` · `useAccountingPeriodTabs().licensedPeriodModules` **ห้าม** (อยู่ใน routes/) → ย้าย logic `licensedPeriodModules` ออกมาเป็น `hooks/use-licensed-period-modules.ts` `useLicensedPeriodModules(): AccountingPeriodModule[]` แล้วให้ `use-accounting-period-tabs.ts` เรียกตัวนี้
- Produces: `export function ClosePeriodPanel({ ledger }: { ledger: PeriodLedger }): JSX.Element`

พฤติกรรม (ค่าจาก spec):
- โหลด/ error → `ErrorState` ตามแบบ `gl-period-tab.tsx`
- โมดูลและ `!hasModuleData` → empty state ใช้ข้อความ `noModuleData`/`noModuleDataDesc` (ย้ายมา namespace ใหม่)
- การ์ด: "งวดถัดไปที่ต้องปิด" `งวด {period}/{year}` + ช่วงวันที่ (รูปแบบวันที่จากโปรไฟล์ — ใช้ตัว format เดียวกับ `module-period-tab.tsx`) + ปุ่ม **Close Period** (มีเมื่อ `can(close)`)
  - GL และ `blockingModules(...)` ไม่ว่าง → ปุ่ม disabled + `text-warning-ink` "รอ {modules} ปิดงวด {period}" (ชื่อโมดูล AP/AR/Asset)
  - `nextPeriodToClose === null` → ข้อความ "ปิดครบทุกงวดแล้ว — สร้างปีบัญชีถัดไป" + ลิงก์ `/system-admin/accounting-period` เมื่อ `can(PERMISSIONS.accounting.config.gl.create)`
- ตาราง `closedHistory`: คอลัมน์ งวด/ปี · ช่วงวันที่ · สถานะ (`StatusDotBadge`) · ปิดเมื่อ/โดย · แถวแรกมีปุ่ม Reopen เมื่อ `can(reopen)` และ `canReopen().ok` · `reason === "glClosed"` → ปุ่ม disabled + tooltip "เปิด GL งวดนี้ก่อน"
- ยืนยันด้วย `WarningDialog`/dialog แบบเดียวกับ `module-period-tab.tsx` (ข้อความ confirm เดิมย้ายมา) · สำเร็จ → toast `closedToast`/`reopenedToast` · ล้มเหลว → toast `getUserErrorMessage(err)`
- สิทธิ์: `PERMISSIONS.accounting.config[ledger].close/reopen` (GL ใช้ `.gl`)
- จัดหน้าตาม skill `carmen-blue-ui-design` (5 ขนาดจอ)

- [ ] **Step 1:** `hooks/use-licensed-period-modules.ts` + ให้ `use-accounting-period-tabs.ts` ใช้
- [ ] **Step 2:** `close-period-history.tsx` (`"use no memo";`, memo columns/data)
- [ ] **Step 3:** `close-period-panel.tsx`
- [ ] **Step 4:** i18n en/th
- [ ] **Step 5: ตรวจ** — `bun run typecheck && bun run lint` → ผ่าน · `bun test:run components/ui/type-ladder.test.ts lib/__tests__/status-ink-contrast.test.ts` → ผ่าน
- [ ] **Step 6: Commit** — `feat(accounting-period): ClosePeriodPanel การ์ดงวดถัดไปและประวัติการปิด`

### Task 4: FE — route + เมนู 4 โมดูล

**Files:**
- Create: `routes/accounting/close-period/close-period.route.tsx`
- Modify: `routes/router.tsx` — เพิ่ม `{ path: "close-period", lazy: () => import("./accounting/close-period/close-period.route") }` ใต้ `general-ledger` (~924), `accounts-payable` (~1005), `accounts-receivable` (~1071), `asset` (~1158)
- Modify: `constant/module-list.ts` — leaf `closePeriod` ท้ายแต่ละ section (GL: ก่อน `accountingSettings`)
- Modify: `messages/en.json` + `th.json` — label เมนู `closePeriod` ใน namespace เดียวกับ `glDashboard` (~en.json:8270)

**Interfaces:**
- Consumes: `ClosePeriodPanel` (Task 3)
- Produces: `export function Component()` — อ่าน segment แรกของ `useLocation().pathname` → map `{ "general-ledger": "gl", "accounts-payable": "ap", "accounts-receivable": "ar", asset: "asset" }` แล้วห่อด้วย `ListPageShell` (title จาก i18n "{ledger} Close Period")

ค่าใน leaf:
- `path: "/<module-path>/close-period"`, `icon: CalendarRange`
- `permission: PERMISSIONS.accounting.config.<gl|ap|ar|asset>.view`
- `licenseFeature: "accounting.config.<gl|ap|ar|asset>"`

- [ ] **Step 1:** route file + router 4 จุด
- [ ] **Step 2:** module-list 4 leaf + i18n
- [ ] **Step 3: ตรวจ** — `bun run typecheck && bun run lint` → ผ่าน · `bun test:run constant/` → `module-list.permission.test.ts` และ `module-list.license-feature.test.ts` ผ่าน
- [ ] **Step 4: Commit** — `feat(accounting): เมนู Close Period ใต้ GL, AP, AR และ Asset`

### Task 5: FE — หน้า System Admin ใช้ panel ใหม่

**Files:**
- Modify: `routes/system-admin/accounting-period/accounting-period-page.tsx`
- Create: `routes/system-admin/accounting-period/period-year-table.tsx` — ตารางงวดทั้งปีอ่านอย่างเดียว `PeriodYearTable({ ledger, year }: { ledger: PeriodLedger; year: number })` คอลัมน์ งวด · ช่วงวันที่ · สถานะ (`ledgerStatus`) · GL: จุด AP/AR/Asset (เฉพาะ licensed)
- Delete: `gl-period-tab.tsx`, `module-period-tab.tsx`, `use-module-period-action.ts`

แต่ละแท็บ = `<ClosePeriodPanel ledger={tab} />` ตามด้วยตัวเลือกปีเดิม + `<PeriodYearTable ledger={tab} year={selectedYear} />` · Generate year คงเดิม · `?tab=` คงเดิม

- [ ] **Step 1:** แก้หน้า + สร้างตาราง + ลบไฟล์เก่า (`trail grep` ชื่อ export ที่ลบ ต้องไม่เหลือผู้ใช้)
- [ ] **Step 2: ตรวจ** — `bun run typecheck && bun run lint` → ผ่าน · `bun test:run routes/system-admin` → ผ่าน
- [ ] **Step 3: Commit** — `refactor(accounting-period): หน้า System Admin ใช้ ClosePeriodPanel และตารางงวดแบบอ่านอย่างเดียว`

### Task 6: ตรวจรวม + PR

- [ ] **Step 1:** FE `bun test:run` ทั้งชุด → ผลเท่ากับ `main` · `trail check` → ไม่มี conflict
- [ ] **Step 2:** ตรวจมือด้วยเบราว์เซอร์ (ผู้ใช้หรือ Chrome) บน `bun dev` + backend dev ที่ BU T02: Review Focus 1–5, เมนูขึ้นครบ 4 โมดูล, light/dark, ขนาด 1366 และมือถือ — **ห้ามกดปิดงวดจริงบน dev DB โดยไม่ถามผู้ใช้** (DB ใช้ร่วม)
- [ ] **Step 3:** curl ข้ามปีบน BE (หลังผู้ใช้ deploy dev): ปิดโมดูลงวด 1 ปีใหม่ขณะงวด 12 ปีก่อนเปิด → 409 `GL_PERIOD_MODULE_SEQUENCE`
- [ ] **Step 4:** เปิด PR BE + FE (ภาษาอังกฤษ) อ้าง spec · ระบุว่าไม่มี migration/seed/allowlist และ deploy ลำดับไหนก็ได้
