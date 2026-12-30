# Module period board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** แท็บ AP / AR / Asset ของหน้า Period แสดงงวดเป็นกระดานหลายปีแบบเดียวกับแท็บ Inventory

**Architecture:** แยก `InventoryPeriodBoard` เป็นกระดานกลาง `PeriodBoard` ที่รับรายการงวดรูปกลาง (`BoardPeriod`) + adapter สองตัว (สต๊อก / งวดบัญชีของโมดูล) แท็บโมดูลวาง `ClosePeriodPanel` + กระดาน

**Tech Stack:** React 19 · use-intl · Tailwind v4 container queries

**Spec:** `docs/superpowers/specs/2026-12-17-module-period-board-design.md`

## Global Constraints

- FE อย่างเดียว ห้ามแก้ BE/endpoint
- แท็บ Inventory ต้องหน้าตาและพฤติกรรมเหมือนเดิมทุกอย่าง (ไทล์, สรุปบรรทัดบน, พับปีที่ปิดครบ, ป้าย Current, skeleton)
- แท็บ GL ไม่แตะ (`PeriodYearTable` ยังใช้กับ GL)
- งวดโมดูล: เฉพาะ `period_number` 1–12 · สถานะจาก `ledgerStatus(p, ledger)` จาก `@/lib/accounting-period/period-sequence` · `null` = ไม่แสดง
- ป้ายงวดที่ GL ปิดแล้ว: `systemAdmin.accountingPeriod.glClosed`
- ตาม CLAUDE.md ของผู้ใช้: ไม่เขียนเทสต์ใหม่ เทสต์เดิมต้องผ่าน รัน `bun run typecheck` + `bunx eslint <files>` ทุก task · commit message ภาษาไทย
- ห้ามตั้งค่าสี/ขนาดใหม่ที่ call site ใช้ token เดิม (`--status-*`, `bg-warning`) ข้อความสถานะใช้ `text-*-ink`

## Review Focus

1. Inventory tab regression — ทุกอย่างบนกระดานสต๊อกต้องเหมือนก่อน refactor
2. งวดสถานะ `passed` นับเป็น "ปิดแล้ว" ในการพับปีและตัวนับเปิด/ปิด แต่ป้ายต้องเป็น "GL closed" ไม่ใช่ "Closed"
3. BU ที่ยังไม่มีปีบัญชี / ไม่มีงวด 1–12 — แท็บโมดูลไม่พัง (แผงแสดง empty state ของมันเอง กระดานไม่ต้องแสดงซ้อน)
4. ระหว่างโหลด `useGlPeriods` แท็บโมดูลแสดง skeleton ของกระดาน · error แสดงผ่าน `ErrorState`
5. ปุ่มเลือกปีหายในแท็บ AP/AR/Asset แต่ยังอยู่ในแท็บ GL

---

### Task 1: กระดานกลาง `PeriodBoard`

**Files:**
- Rename (`git mv`): `routes/system-admin/period/inventory-period-board.tsx` → `period-board.tsx` · `inventory-period-phase.ts` → `period-phase.ts`
- Modify: `routes/system-admin/period/use-inventory-period-view.tsx`

**Interfaces:**
- Produces (in `period-board.tsx` / `period-phase.ts`):
  - `export type BoardPeriodStatus = "open" | "closed" | "locked" | "passed"`
  - `export interface BoardPeriod { id: string; fiscalYear: number; fiscalMonth: number; code: string; startAt: string; endAt: string; status: BoardPeriodStatus }`
  - `export type PeriodPhase = "closed" | "locked" | "passed" | "overdue" | "active" | "upcoming"` and `getPeriodPhase(p: Pick<BoardPeriod,"status"|"startAt"|"endAt">, today: string): PeriodPhase` (keep `todayDateInput`)
  - `export function PeriodBoard(props: { periods: BoardPeriod[]; currentPeriodId?: string; today: string })` and `export function PeriodBoardSkeleton()`
  - `export function inventoryToBoardPeriods(rows: InventoryPeriod[]): BoardPeriod[]` (code = `period`)

- [ ] **Step 1:** `git mv` ทั้งสองไฟล์ แล้วเปลี่ยนให้กระดานทำงานบน `BoardPeriod` แทน `InventoryPeriod` — "ปิดแล้ว" สำหรับพับปี/นับ = `closed` หรือ `passed` · ไทล์ `passed`: แถบสี `bg-[var(--status-closed)]` พื้น `bg-muted/40` ชิปป้าย `t("glClosed")` จาก namespace `systemAdmin.accountingPeriod` · ชื่อเดือนยังคิดจาก `startAt`
- [ ] **Step 2:** `use-inventory-period-view.tsx` ส่ง `inventoryToBoardPeriods(periods)` เข้า `PeriodBoard`
- [ ] **Step 3:** `bun run typecheck && bunx eslint routes/system-admin/period && bun test:run routes/system-admin components/ui` → ผ่าน
- [ ] **Step 4:** Commit `refactor(period): แยกกระดานงวดเป็นของกลางเพื่อใช้กับงวดบัญชีของโมดูล`

### Task 2: แท็บ AP / AR / Asset ใช้กระดาน

**Files:**
- Create: `routes/system-admin/period/module-period-board.tsx`
- Modify: `routes/system-admin/period/period-page.tsx`

**Interfaces:**
- Consumes: `PeriodBoard`, `PeriodBoardSkeleton`, `BoardPeriod`, `todayDateInput` (Task 1)
- Produces: `export function glToBoardPeriods(rows: GlPeriodMaster[], ledger: AccountingPeriodModule): BoardPeriod[]` (period 1–12, `ledgerStatus` non-null, code = `` `P${period_number}` ``, fiscalMonth = period_number) · `export function ModulePeriodBoard({ ledger }: { ledger: AccountingPeriodModule })` — loading → skeleton, error → `ErrorState` พร้อม retry, ว่าง → `null`

- [ ] **Step 1:** เขียน `module-period-board.tsx` ตาม Interfaces (ใช้ `useGlPeriods()` — query เดียวกับแผง ไม่ยิงซ้ำเพราะ cache key เดียวกัน)
- [ ] **Step 2:** `period-page.tsx` — แท็บ `ap`/`ar`/`asset`: `ClosePeriodPanel` + `ModulePeriodBoard` แทน `PeriodYearTable` · toolbar (ปุ่มปี) แสดงเฉพาะเมื่อ `active === "gl"` · ปุ่ม Generate Year แสดงในทุกแท็บยกเว้น inventory (เหมือนเดิม)
- [ ] **Step 3:** `bun run typecheck && bunx eslint routes/system-admin/period && bun test:run` → ผ่านทั้งชุด
- [ ] **Step 4:** Commit `feat(period): แท็บ AP/AR/Asset แสดงงวดเป็นกระดานหลายปีแบบเดียวกับ Inventory`
