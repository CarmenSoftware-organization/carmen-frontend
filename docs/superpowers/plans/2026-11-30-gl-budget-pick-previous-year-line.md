# GL Budget: เลือกบรรทัดจากปีก่อน + คอลัมน์ปีก่อนแสดงตลอด — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** หน้าเพิ่มบรรทัดงบ GL แสดงยอดปีก่อนตลอด (แบบ Carmen4) และมี dialog ให้เลือกบรรทัดปีก่อนมาเติมฟอร์มทีละบรรทัด

**Architecture:** FE อย่างเดียว ใน `routes/accounting/budget/` · `usePreviousYearGroups` (Annual rev 0 ของปีก่อน) คืนรายการกลุ่มเพิ่ม → ฟอร์มหา "บรรทัดปีก่อนที่ตัวระบุตรงกับค่าบนฟอร์ม" เองแทนรับ `prev` ตายตัว → worksheet render คอลัมน์ปีก่อนเสมอ · dialog ใหม่เป็นตาราง `<table>` ธรรมดา คลิกแถว = เติมฟอร์ม

**Tech Stack:** React 19 + React Compiler, React Router 7, TanStack Query, use-intl, shadcn `components/ui/dialog`

**Spec:** `docs/superpowers/specs/2026-11-30-gl-budget-pick-previous-year-line-design.md`

## Global Constraints

- ไม่เขียน test ใหม่ (ตามความต้องการของผู้ใช้) — ทุก task จบด้วย `bun run typecheck` + `bunx eslint <ไฟล์ที่แก้>` แล้ว commit (commit message ภาษาไทย)
- ไม่แตะ backend · ไม่แตะ Rev 1–4 · ไม่บันทึกอัตโนมัติ
- ปีก่อน = Annual (revision 0) ของ `year - 1` เท่านั้น
- เติมยอดจากปีก่อน **ข้ามงวดที่ล็อก** (`isLocked(n)` เดิมของฟอร์ม)
- ห้ามใช้ `DataGrid` ใน dialog (กับดัก React Compiler — `routes/CLAUDE.md`)
- UI อ่านออกทั้ง light/dark · ขนาดตัวอักษรอยู่ใน type ladder (`docs/DESIGN.md`) · ข้อความทุกตัวผ่าน i18n en + th
- ข้อความเนื้อหา/เซลล์ตารางใน dialog **ไม่ใส่ class ขนาด** (ค่าตั้งต้น 12px) — อย่าใส่ `text-sm` ให้ cell (learning 2026-11-25)
- ไฟล์แปลห้ามมี `{{` `}}` หรือ `<คำ>` (ICU)

## Review Focus

1. ปีก่อนไม่มี Annual / ไม่มีบรรทัดเลย → ปุ่มเปิด dialog ปิดไว้ และคอลัมน์ปีก่อนเป็น "—" ทั้งคอลัมน์ ไม่ใช่ 0.00 (Task 1, 3)
2. เลือกแถวที่มี dimension แล้วบัญชีนั้นมีกฎ dimension — `dimensions` ต้องถูกตั้งหลัง `accountId` ไม่โดนล้างโดย handler เปลี่ยนบัญชี (Task 3)
3. ผู้ใช้เปลี่ยนบัญชีหลังเลือกจาก dialog → คอลัมน์ปีก่อนกลับเป็น "—" ทันที แต่ยอด Annual ที่เติมแล้วคงอยู่ (Task 2)
4. บรรทัดที่ปีนี้มีแล้ว (รวม Rev 1–4 ที่ไม่มีใน Annual) ต้องเลือกไม่ได้ (Task 3)
5. หน้าแก้ไข (`/:budgetId/line?key=`) ยังเห็นยอดปีก่อนเหมือนเดิม — การเปลี่ยนจาก `prev` เป็นการจับคู่ด้วยตัวระบุต้องไม่ทำให้หาย (Task 2)

ทั้ง 5 ข้อตรวจด้วยมือในขั้นสุดท้าย (ไม่มี test ตามข้อตกลง)

---

### Task 1: worksheet แสดงคอลัมน์ปีก่อนเสมอ

**Files:**
- Modify: `routes/accounting/budget/budget-line-worksheet.tsx`
- Modify: `routes/accounting/budget/budget-line-form.tsx` (ส่ง prop ใหม่)
- Modify: `messages/en.json`, `messages/th.json` (`accounting.glBudget`)

**Interfaces:**
- Produces: `BudgetLineWorksheet` รับ prop เพิ่ม `prevYear: number` · `prevAmounts: readonly number[] | undefined` ความหมายเปลี่ยนเป็น "undefined = ยังไม่ตรงบรรทัดปีก่อน" (คอลัมน์ยังแสดง)

- [ ] **Step 1:** ใน worksheet ลบเงื่อนไข `hasPrev &&` รอบ `<th>` / `<td>` / ยอดรวมของคอลัมน์ปีก่อน — render เสมอ · เมื่อ `prevAmounts === undefined` ทุกช่องและยอดรวมแสดง `"—"` (สี `text-muted-foreground` เดิม)
- [ ] **Step 2:** หัวคอลัมน์ปีก่อนเปลี่ยนเป็น `t("yearLabel", { year: prevYear })` บรรทัดบน + `t("reference")` บรรทัดล่างเหมือนเดิม · เพิ่มคีย์ `"yearLabel": "Year {year}"` (en) / `"yearLabel": "ปี {year}"` (th)
- [ ] **Step 3:** ปุ่ม ⇤ ของ Annual (n === 0) render เสมอ แต่ `disabled` เมื่อ `readOnly || !hasPrev` (n > 0 คงเดิม) · ปรับ docstring ของ component ให้ตรง
- [ ] **Step 4:** ฟอร์มส่ง `prevYear={year - 1}`
- [ ] **Step 5:** `bun run typecheck` → ผ่าน · `bunx eslint routes/accounting/budget/budget-line-worksheet.tsx routes/accounting/budget/budget-line-form.tsx` → ไม่มี error
- [ ] **Step 6:** commit `feat(gl-budget): แสดงคอลัมน์ปีก่อนในตารางบรรทัดงบตลอด แบบ Carmen4`

---

### Task 2: ฟอร์มจับคู่บรรทัดปีก่อนจากตัวระบุ

**Files:**
- Modify: `routes/accounting/budget/budget-groups.ts`
- Modify: `routes/accounting/budget/use-previous-year-groups.ts`
- Modify: `routes/accounting/budget/budget-line-page.tsx:83,131`
- Modify: `routes/accounting/budget/budget-line-form.tsx`

**Interfaces:**
- Produces:
  - `budget-groups.ts`: `export function findGroupByIdentity<G extends BudgetGroup>(groups: readonly G[], cc: string | null, accountId: string, dims: DimensionRef[]): G | null` — คืน `null` เมื่อ `accountId` ว่าง · ใช้ `!identityChanged(g, {cost_center_id: cc, chart_of_accounts_id: accountId, dimensions: dims, amounts: []})`
  - `usePreviousYearGroups(fiscalYear)` คืน `{ groups: BudgetGroup[]; byKey; isLoading }` (`groups` = `groupBudgetLines(detail.lines)` อันเดียวกับที่สร้าง `byKey`, ค่าว่างเป็นอาร์เรย์คงที่ระดับโมดูล)
  - `BudgetLineForm` props: ลบ `prev` · เพิ่ม `prevGroups: readonly BudgetGroup[]` และ `prevLoading: boolean`

- [ ] **Step 1:** เพิ่ม `findGroupByIdentity` แล้วให้ `findDuplicate` ในฟอร์มเรียกใช้มันแทนโค้ดเดิม (พฤติกรรมเท่าเดิม)
- [ ] **Step 2:** แก้ `usePreviousYearGroups` ให้คืน `groups`
- [ ] **Step 3:** `budget-line-page.tsx` ส่ง `prevGroups={prev.groups}` `prevLoading={prev.isLoading}` แทน `prev={...}`
- [ ] **Step 4:** ในฟอร์ม `const prev = findGroupByIdentity(prevGroups, costCenterId, accountId, dimensions) ?? undefined` (คำนวณทุก render — ใช้กับทั้งหน้า new และ edit) · `copyFromPrev` และ `prevAmounts` ใช้ตัวนี้
- [ ] **Step 5:** `bun run typecheck` + eslint ไฟล์ที่แก้ → ผ่าน
- [ ] **Step 6:** commit `feat(gl-budget): จับคู่ยอดปีก่อนจาก cost center/บัญชี/dimension ที่เลือกบนฟอร์ม`

---

### Task 3: dialog เลือกบรรทัดจากปีก่อน

**Files:**
- Create: `routes/accounting/budget/previous-year-line-dialog.tsx`
- Modify: `routes/accounting/budget/budget-line-form.tsx`
- Modify: `messages/en.json`, `messages/th.json`

**Interfaces:**
- Consumes: `findGroupByIdentity`, `prevGroups`, `prevLoading` (Task 2) · `useBudgetLabels()` → `labelGroups(groups): GroupLabeled[]`, `dimensionLabel(d): string`
- Produces:
  ```ts
  export function PreviousYearLineDialog(props: {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly year: number;                       // ปีก่อน (ใช้ในหัว dialog)
    readonly groups: readonly BudgetGroup[];      // prevGroups
    readonly isTaken: (g: BudgetGroup) => boolean; // ปีนี้มีแล้ว
    readonly onPick: (g: BudgetGroup) => void;
  }): JSX.Element
  ```

- [ ] **Step 1: dialog** — `Dialog` / `DialogContent` / `DialogHeader` / `DialogTitle` จาก `@/components/ui/dialog` · หัว `t("pickPrevTitle", { year, count })` · ช่องค้นหา `Input` (`t("pickPrevSearch")`) กรอง contains ไม่สนตัวพิมพ์บน `costCenter` + `account` + dimension labels ที่ join แล้ว · ตาราง `<table>` คอลัมน์ `t("costCenter")` · `t("account")` · `t("dimensions")` · `t("pickPrevTotal")` (ยอดรวม `useAmountFormatter`) · ส่วนตารางเลื่อนในตัว (`max-h-[60vh] overflow-y-auto`) · แถวที่ `isTaken` = จาง + ป้าย `t("pickPrevTaken")` + เลือกไม่ได้ · แถวเลือกได้: `role="button"` `tabIndex={0}` คลิก/Enter/Space → `onPick(g)` แล้ว `onOpenChange(false)` · ไม่มีผลค้นหา/ไม่มีบรรทัด = `t("pickPrevEmpty")` · ค่าค้นหารีเซ็ตเมื่อเปิดใหม่
- [ ] **Step 2: ปุ่มในฟอร์ม** — แสดงเมื่อ `group === null && !readOnly` อยู่เหนือแถว cost center/บัญชี · `Button variant="outline" size="sm"` ไอคอน `Copy` (lucide) ข้อความ `t("pickPrevButton", { year: year - 1 })` · `disabled={prevLoading || prevGroups.length === 0}`
- [ ] **Step 3: `isTaken`** — `(g) => findGroupByIdentity(existingGroups, g.cost_center_id, g.chart_of_accounts_id, g.dimensions) !== null` (`existingGroups` เดิมของฟอร์มรวมทุก revision ของปีนี้)
- [ ] **Step 4: `pickFromPrevious(g)`** — `setCostCenterId(g.cost_center_id)` · `setAccountId(g.chart_of_accounts_id)` · `setDimensions(g.dimensions)` · `setAmountsByRev(cur => ({...cur, 0: cur[0].map((a, i) => isLocked(i + 1) ? a : (g.amounts[i] ?? 0))}))` · ตั้ง state ตรง ๆ ไม่ผ่าน `onValueChange` ของ lookup (ไม่ให้ handler เปลี่ยนบัญชีล้าง dimension) · ไม่เรียก `checkDuplicate` (dialog กันแถวซ้ำแล้ว)
- [ ] **Step 5: i18n** (en / th):
  - `pickPrevButton`: `"Pick from {year}"` / `"เลือกจากปี {year}"`
  - `pickPrevTitle`: `"{year} budget lines (Annual) · {count}"` / `"บรรทัดงบปี {year} (Annual) · {count} บรรทัด"`
  - `pickPrevSearch`: `"Search cost center, account, dimension"` / `"ค้นหา cost center / บัญชี / dimension"`
  - `pickPrevTotal`: `"Year total"` / `"รวมทั้งปี"`
  - `pickPrevTaken`: `"Already added"` / `"มีแล้ว"`
  - `pickPrevEmpty`: `"No budget lines"` / `"ไม่มีบรรทัดงบ"`
- [ ] **Step 6:** `bun run typecheck` + `bunx eslint routes/accounting/budget/` → ผ่าน · `bun test:run components/ui/type-ladder.test.ts lib/__tests__/status-ink-contrast.test.ts` → ผ่าน (test เดิมที่ดัก design system)
- [ ] **Step 7:** commit `feat(gl-budget): dialog เลือกบรรทัดงบจากปีก่อนมาเติมฟอร์มเพิ่มบรรทัด`

---

### Task 4: ตรวจมือ

- [ ] เตรียมข้อมูล: dev DB ยังไม่มีงบปีต่อกัน — สร้างบรรทัด Annual ปี 2026 สัก 2–3 บรรทัด (หนึ่งบรรทัดมี dimension) ผ่านหน้า `/general-ledger/budget/new?year=2026`
- [ ] เปิด `/general-ledger/budget/new?year=2027` → คอลัมน์ "ปี 2026" เป็น "—" · ⇤ Annual กดไม่ได้ · ปุ่ม "เลือกจากปี 2026" ใช้ได้
- [ ] เลือกแถวใน dialog → ตัวระบุ + dimension + ยอด Annual ถูกเติม (งวดล็อกไม่ถูกเติม) · คอลัมน์ปี 2026 ขึ้นยอด · เปลี่ยนบัญชี → คอลัมน์กลับเป็น "—" ยอด Annual ยังอยู่
- [ ] Save แล้วเปิด new อีกครั้ง → แถวเดิมติด "มีแล้ว" เลือกไม่ได้
- [ ] หน้าแก้ไขของบรรทัดปี 2027 ยังเห็นยอดปี 2026 · ปีที่ปีก่อนไม่มี Annual → ปุ่มปิด, คอลัมน์ "—"
- [ ] สลับ dark mode ตรวจ dialog อ่านออก · `trail check` ก่อนเปิด PR
