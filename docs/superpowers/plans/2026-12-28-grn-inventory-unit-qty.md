# GRN Inventory Unit Qty + Expiry Date Alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** รายการรับของ GRN แสดงจำนวนตาม inventory unit ใต้ช่อง Received และ FOC และค่า Expiry Date อยู่แนวเดียวกับช่องอื่น

**Architecture:** ฟังก์ชันล้วนเลือกตัวคูณและคำนวณจำนวน component เล็กอ่านค่าจากฟอร์มกับ `useProductUnits` แล้ววาดบรรทัดใต้ `QtyUnitCell` ฟอร์มพกหน่วยและตัวคูณของ PO กับหน่วยที่บันทึกไว้เป็นค่าแสดงผลเท่านั้น

**Tech Stack:** React 19, react-hook-form, zod, React Query, Tailwind v4

**Spec:** `docs/superpowers/specs/2026-12-28-grn-inventory-unit-qty-design.md`

## Global Constraints

- แก้เฉพาะ frontend ใต้ `routes/procurement/goods-receive-note/` · ไม่แก้ `components/ui/date-picker.tsx`
- ไม่เขียนเทสต์ใหม่ (ค่าเริ่มต้นของผู้ใช้) · type-check, lint และเทสต์เดิมต้องผ่าน
- ช่องใหม่ในฟอร์มห้ามเข้า `mapDetailToPayload` และห้ามเปลี่ยนค่าหลังโหลด (ไม่งั้นแถวถูกนับว่าแก้ ใบ saved ลงสต๊อกใหม่)
- ปัด 2 ตำแหน่ง ไม่เติมศูนย์ท้าย · หาตัวคูณไม่ได้ = ไม่แสดง ห้ามเดา 1:1
- component ที่ใช้ `useWatch` ในเซลล์ใส่ `"use no memo";` ตามไฟล์ข้างเคียง
- `package.json` / `bun.lock` ที่ค้างใน tree ไม่ใช่ของงานนี้ ห้าม stage
- commit message ภาษาไทย

## Review Focus

ไม่มีเทสต์ใหม่ จึงตรวจในเบราว์เซอร์ที่ Task 1 Step 6

1. สลับหน่วยไปแล้วกลับ: ตัวเลขกลับค่าเดิม และไม่ใช้ตัวคูณของหน่วยก่อนหน้า
2. ลบจำนวนจนว่าง (NaN): บรรทัดหายไป ไม่ขึ้น `NaN`
3. หน่วยที่บันทึกถูกถอดออกจาก master แล้ว: ยังแสดงจากตัวคูณที่บันทึก
4. บรรทัดเพิ่มเองที่ยังไม่เลือกสินค้าหรือหน่วย: ไม่แสดงและไม่ error
5. จำนวนที่แปลงแล้วเป็นเศษ: แสดงเศษตามจริง ไม่ถูกปัดเป็นจำนวนเต็ม

---

### Task 1: จำนวนตาม inventory unit ใต้ Received และ FOC

**Files:**
- Create: `routes/procurement/goods-receive-note/grn-inventory-qty.ts`
- Create: `routes/procurement/goods-receive-note/grn-item-cells/inventory-qty-sub.tsx`
- Modify: `routes/procurement/goods-receive-note/grn-form-schema.ts` (schema, map จาก API)
- Modify: `routes/procurement/goods-receive-note/grn-item-table.tsx` (`mapPoDetailToItems` ทั้งสองทางออก)
- Modify: `routes/procurement/goods-receive-note/grn-item-cells/qty-cell.tsx` (`QtyUnitCell`)

**Interfaces:**
- Consumes: `useProductUnits(productId)` → `ProductUnit[]` (เรียงตามชื่อ · inventory unit หาด้วย `findInventoryUnit` = หน่วยเดียวที่ `conversion` เป็น 1), `CellSub`
- Produces: `resolveUnitFactor`, `toInventoryQty`, `<InventoryQtySub control index qtyField unitField disabled />`

- [x] **Step 1: เพิ่มช่องแสดงผลใน schema** ทุกช่อง optional และไม่ใส่ใน `EMPTY_DETAIL`:
  `po_unit_id: string | null`, `po_unit_factor: number`, `stored_received_unit_id: string | null`, `stored_foc_unit_id: string | null` พร้อม comment ว่าแสดงอย่างเดียว ไม่ส่ง API

- [x] **Step 2: เติมค่า**
  - map จาก API: `stored_*_unit_id` = `item.received_unit?.id` / `item.foc_unit?.id` · `po_unit_id` / `po_unit_factor` = `item.order_unit?.id` / `item.order_unit_conversion_factor` เฉพาะเมื่อมี `detail.purchase_order_detail`
  - `mapPoDetailToItems`: `po_unit_id: d.order_unit_id`, `po_unit_factor: d.order_unit_conversion_factor`

- [x] **Step 3: เขียนฟังก์ชันล้วนใน `grn-inventory-qty.ts`**

```ts
export interface UnitFactorSources {
  unitId: string;
  /** ช่องแก้ไม่ได้ → เชื่อค่าที่บันทึกก่อน */
  readOnly: boolean;
  stored?: { unitId?: string | null; factor?: number };
  po?: { unitId?: string | null; factor?: number };
  units: readonly ProductUnit[];
}
export function resolveUnitFactor(s: UnitFactorSources): number | undefined;
export function toInventoryQty(qty: number, factor: number): number; // Math.round(qty * factor * 100) / 100
```

  ลำดับ: readOnly = stored → po → master · แก้ได้ = po → master → stored
  แหล่ง stored / po ใช้ได้เมื่อ `unitId` ตรงกันและ factor > 0 · master ใช้ `conversion` เมื่อ > 0

- [x] **Step 4: เขียน `InventoryQtySub`** props `{ control: Control<GrnFormValues>; index: number; qtyField: "received_qty" | "foc_qty"; unitField: "received_unit_id" | "foc_unit_id"; disabled: boolean }`
  - คืน `null` เมื่อ: ไม่มีสินค้า / หน่วย / ชื่อ inventory unit, หน่วยเท่ากับ inventory unit, จำนวนไม่ใช่เลขบวก, หรือไม่มี factor
  - วาด `<CellSub className="text-right tabular-nums">` ข้อความ `= 60 BTL` จัดเลขด้วย `Intl.NumberFormat` ใช้ `defaultBu?.config?.quantity_format?.locales ?? "en-US"` และ `maximumFractionDigits: 2`

- [x] **Step 5: วางใน `QtyUnitCell`** ใต้ทั้งโหมดอ่านและช่องกรอก เฉพาะเมื่อ `qtyField !== "approved_qty"` (ช่อง Order ไม่แสดง) · ในช่อง Received จึงอยู่เหนือป้าย AI และคำเตือนรับเกิน

- [x] **Step 6: ตรวจ**
  - `bun run typecheck`, `bunx eslint routes/procurement/goods-receive-note`, `bun run test:run routes/procurement` → ผ่านทั้งหมด
  - เบราว์เซอร์: หาใบที่รับเป็นหน่วยอื่น (GRN261000002 รับเป็น KG ซึ่งเป็น inventory unit จึงต้อง**ไม่**แสดง) เทียบเลขกับ Stock Movement · กด Edit แล้วไล่ Review Focus ข้อ 1–5 และบรรทัดจาก PO · จอมือถือ · ธีมสว่างและมืด · **ไม่กด Save / Commit**

- [x] **Step 7: Commit** `feat(grn): แสดงจำนวนตาม inventory unit ใต้จำนวนที่รับและ FOC`

### Task 2: แนวของค่า Expiry Date

**Files:**
- Modify: `routes/procurement/goods-receive-note/grn-item-cells/expiry-date-cell.tsx`

- [x] **Step 1:** ส่ง `className="min-h-0"` ให้ `DatePicker` ตัว `readOnly` พร้อม comment สั้นว่าทำไม

- [x] **Step 2: ตรวจ** typecheck + eslint ผ่าน · เบราว์เซอร์ที่ GRN261000002: ขอบบนของค่า Expiry Date ต่างจากช่อง FOC ในแถวเดียวกันไม่เกิน 1px (เดิม 8px) · ดูใบที่มีวันที่และใบที่หมดอายุแล้วด้วย · โหมดแก้ไขหน้าตาเดิม

- [x] **Step 3: Commit** `fix(grn): ค่า Expiry Date อยู่แนวเดียวกับช่องอื่นในแถว`
