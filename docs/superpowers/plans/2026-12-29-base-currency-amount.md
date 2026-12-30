# Base Currency Amount (PR / PO / GRN) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** แสดงยอดที่แปลงเป็นสกุลหลักของ BU ใต้ Unit Price, Total และที่ Grand Total เมื่อเป็นสกุลต่างประเทศ

**Architecture:** component กลางตัวเดียวใน `routes/procurement/shared/` รับยอด เรต และสกุลเงินผ่าน props แล้วตัดสินเองว่าจะแสดงหรือไม่ แต่ละโมดูลอ่านค่าจากฟอร์มตัวเองแล้วส่งเข้าไป

**Tech Stack:** React 19, react-hook-form, TanStack Table, Tailwind v4

**Spec:** `docs/superpowers/specs/2026-12-29-base-currency-amount-design.md`

## Global Constraints

- แก้เฉพาะ frontend · ห้ามเพิ่มช่องในฟอร์มหรือ payload และห้ามเรียก `setValue` เพื่องานนี้
- ยอด = ยอดที่แสดงอยู่ × เรตในฟอร์ม ผ่าน `round2` · ห้ามใช้ `base_*` ที่บันทึกไว้
- รูปแบบข้อความ `= 3,477.50 THB` · ใบสกุลหลักต้องหน้าตาเหมือนเดิมทุกอย่าง
- ราคาหรือยอดที่ถูก stage ซ่อน ต้องไม่มียอดสกุลหลักหลุดออกมา
- component ที่ใช้ `useWatch` ในเซลล์ใส่ `"use no memo";`
- ไม่เขียนเทสต์ใหม่ (ค่าเริ่มต้นของผู้ใช้) · type-check, lint และเทสต์เดิมต้องผ่าน · commit message ภาษาไทย

## Review Focus

ไม่มีเทสต์ใหม่ จึงตรวจในเบราว์เซอร์ที่ Task 4

1. BU ที่ไม่ได้ตั้งสกุลหลัก: ไม่แสดง (`defaultCurrencyCode` คืน `"THB"` เป็นค่าสำรอง ห้ามใช้ตัดสิน ต้องดู `defaultCurrencyId`)
2. สลับสกุลเงินไปกลับ: บรรทัด ความกว้างคอลัมน์ และยอดท้ายใบเปลี่ยนตามทันที ไม่ค้าง
3. ลบเรตหรือราคาจนว่าง: บรรทัดหายไป ไม่ขึ้น `NaN` หรือ `0.00`
4. พิมพ์ราคาต่อเนื่องในช่องกรอก: โฟกัสไม่หลุดเมื่อบรรทัดโผล่
5. PO ที่ซ่อนแค่ราคาต่อหน่วย: Total แปลงจากยอดที่ backend ส่งมา ไม่ใช่ 0

---

### Task 1: ของกลาง + PO

**Files:**
- Create: `routes/procurement/shared/base-amount-line.tsx`
- Modify: `components/ui/summary-bar.tsx`
- Modify ใต้ `routes/procurement/purchase-order/`: `po-item-cells/price-cell.tsx`, `po-item-cells/pricing-cell.tsx`, `use-po-item-table.tsx`, `po-footer-action.tsx`

**Interfaces (Produces), `shared/base-amount-line.tsx`:**
- `useBaseAmount(): (args: { amount: unknown; rate: unknown; currencyId?: string | null }) => string | null` คืน `"= 3,477.50 THB"` หรือ `null` เมื่อ: ไม่มี `defaultCurrencyId` · ไม่มี `currencyId` · เป็นสกุลหลัก · ยอดหรือเรตไม่ใช่ตัวเลขที่มากกว่า 0
- `BaseAmountLine(props: { amount: unknown; rate: unknown; currencyId?: string | null })` วาด `CellSub` ชิดขวา `tabular-nums whitespace-nowrap` หรือ `null`
- `BASE_AMOUNT_FIELD_CLASS` = `"has-[>[data-slot=cell-sub]]:pt-3.75"` ครอบเซลล์ในโหมดแก้ โดย `BaseAmountLine` ต้องเป็นลูกตรง

**Interfaces (Produces), `summary-bar.tsx`:** `SummaryItemConfig.note?: ReactNode` แสดงต่อจาก `suffix` ใน `SummaryBar` และใน popover สีจาง · ไม่แสดงในปุ่มยุบบนจอแคบ (ปุ่มนั้นที่ไม่พอ)

- [ ] **Step 1:** เขียน `base-amount-line.tsx` และเพิ่ม `note` ใน `summary-bar.tsx` ผู้เรียกที่ไม่ส่ง `note` ต้องได้ DOM เดิม
- [ ] **Step 2:** `PriceCell`: วาง `BaseAmountLine` ใต้ราคาทั้งโหมดอ่านและแก้ อ่าน `currency_id` กับ `exchange_rate` ของหัวใบด้วย `useWatch` ใน component ย่อย เพื่อไม่ให้ช่องกรอก re-mount · `isHidden` คืนค่าก่อนถึงบรรทัดนี้เหมือนเดิม
- [ ] **Step 3:** `ComputedPricingCell`: แสดงเฉพาะ `field === "total_price"` ใช้ค่าที่กำลังแสดง (รวมกรณี `useStored`) · โหมดแก้ใช้ `BASE_AMOUNT_FIELD_CLASS` ให้เลขอยู่แนวเดียวกับช่องอื่น
- [ ] **Step 4:** `usePoItemTable`: `useWatch` `currency_id` แล้วคิด `isForeign` เป็น boolean ใส่ใน deps ของ columns · คอลัมน์ Unit Price โหมดดูและ Total กว้างขั้นต่ำ 140 เมื่อ `isForeign` ไม่ใช่ก็ใช้ค่าเดิม
- [ ] **Step 5:** `po-footer-action.tsx`: ใส่ `note` ที่ `grandTotal` จาก `useBaseAmount` · `hideTotal` = ไม่ส่ง `note`
- [ ] **Step 6:** Run: `bun run typecheck` และ `bun test:run routes/procurement/purchase-order components/ui` Expected: ผ่านทั้งหมด
- [ ] **Step 7:** Commit `feat(po): แสดงยอดสกุลหลักใต้ราคา ยอดรวม และท้ายใบ`

### Task 2: GRN

**Files (ใต้ `routes/procurement/goods-receive-note/`):**
- Modify: `grn-item-cells/price-cell.tsx`, `grn-item-cells/amount-cell.tsx`, `use-grn-item-table.tsx`, `grn-summary-footer.tsx`

**Interfaces:** Consumes ทุกตัวจาก Task 1

- [ ] **Step 1:** `UnitPriceCell` ทั้งโหมดอ่านและแก้ และ `GrnAmountCell` เฉพาะ `totalPrice` แบบเดียวกับ PO · คง `Controller` ของช่องราคาไว้ตามคอมเมนต์ในไฟล์
- [ ] **Step 2:** `useGrnItemTable`: ความกว้างคอลัมน์ตาม `isForeign` แบบเดียวกับ PO
- [ ] **Step 3:** `grn-summary-footer.tsx`: ใส่ `note` ที่ `grandTotal`
- [ ] **Step 4:** Run: `bun run typecheck` และ `bun test:run routes/procurement/goods-receive-note` Expected: ผ่านทั้งหมด
- [ ] **Step 5:** Commit `feat(grn): แสดงยอดสกุลหลักใต้ราคา ยอดรวม และท้ายใบ`

### Task 3: PR

**Files (ใต้ `routes/procurement/purchase-request/`):**
- Modify: `pr-item-cells/amount-cell.tsx`, `pr-item-expand.tsx`

**Interfaces:** Consumes `BaseAmountLine` จาก Task 1

- [ ] **Step 1:** `AmountCell`: แทน `baseLine` เดิมด้วย `BaseAmountLine` โดยส่ง `items.N.currency_id` และเรตของแถว · ลบ `baseCurrencyCode` ออกจาก props ของ `AmountCell` และจากผู้เรียกเมื่อไม่มีใครใช้แล้ว
- [ ] **Step 2:** `pr-item-expand.tsx`: วาง `BaseAmountLine` ใต้ Unit Price ทั้งโหมดอ่านและแก้ · `hidePrice` = ไม่แสดง · `PrItemSummary` และแถบท้ายใบคงเดิม
- [ ] **Step 3:** Run: `bun run typecheck` และ `bun test:run routes/procurement/purchase-request` Expected: ผ่านทั้งหมด
- [ ] **Step 4:** Commit `feat(pr): แสดงราคาต่อหน่วยเป็นสกุลหลักในแถวที่กางออก`

### Task 4: ตรวจรวม

- [ ] **Step 1:** Run: `bun run typecheck`, `bun run lint`, `bun test:run`, `trail check` Expected: ผ่าน, lint 0 errors
- [ ] **Step 2:** ตรวจในเบราว์เซอร์ที่ `http://localhost:3000` ใน T02 ทั้ง PR, PO, GRN ตาม Review Focus และหัวข้อ "ตรวจรับ" ของ spec: ใบสกุลหลัก · สกุลต่างประเทศ · โหมดดูและแก้ · ยอดหลักล้าน · จอ 390px · ธีมมืด · ไม่กด Save กับเอกสารจริง
- [ ] **Step 3:** ยังไม่ push และไม่เปิด PR จนกว่าผู้ใช้จะสั่ง
