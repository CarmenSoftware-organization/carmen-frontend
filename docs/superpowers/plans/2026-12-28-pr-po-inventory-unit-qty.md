# PR / PO Inventory Unit Qty Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** รายการของ PR และ PO แสดงจำนวนตาม inventory unit ใต้จำนวน เมื่อหน่วยไม่ใช่ inventory unit

**Architecture:** ย้ายฟังก์ชันและบรรทัดเล็กของ GRN ไป `routes/procurement/shared/` เป็น component ที่รับค่าผ่าน props ไม่ผูกกับฟอร์มใด แต่ละโมดูลอ่านค่าจากฟอร์มตัวเองแล้วส่งเข้าไป

**Tech Stack:** React 19, react-hook-form, React Query, Tailwind v4

**Spec:** `docs/superpowers/specs/2026-12-28-pr-po-inventory-unit-qty-design.md`

## Global Constraints

- แก้เฉพาะ frontend ใต้ `routes/procurement/` · ห้ามเพิ่มช่องในฟอร์มหรือ payload ของ PR/PO
- ตัวคูณของ PR/PO มาจาก `useProductUnits` เท่านั้น ห้ามใช้ `order_unit_conversion_factor`
- GRN ต้องแสดงผลเหมือนเดิมทุกกรณี
- ปัด 2 ตำแหน่ง ไม่เติมศูนย์ท้าย · หาตัวคูณไม่ได้ = ไม่แสดง ห้ามเดา 1:1
- component ที่ใช้ `useWatch` ในเซลล์ใส่ `"use no memo";`
- ไม่เขียนเทสต์ใหม่ (ค่าเริ่มต้นของผู้ใช้) · type-check, lint และเทสต์เดิมต้องผ่าน
- `package.json` / `bun.lock` ที่ค้างใน tree ไม่ใช่ของงานนี้ ห้าม stage · commit message ภาษาไทย

## Review Focus

ไม่มีเทสต์ใหม่ จึงตรวจในเบราว์เซอร์ที่ Task 4

1. PO ใบเดิมที่ยังไม่มี `foc_unit_id`: FOC ใช้หน่วยสั่งซื้อ เหมือนชื่อหน่วยที่แสดงอยู่
2. PO ที่ `base_unit` เก็บหน่วยสั่งซื้อไว้แทน: ยังแสดงบรรทัดถูก เพราะดูจาก master ก่อน
3. ลบจำนวนจนว่าง (NaN) หรือเป็น 0: บรรทัดหายไป
4. สลับหน่วยไปแล้วกลับ: ตัวเลขตามหน่วยปัจจุบัน
5. PR บรรทัดที่ยังไม่เลือกสินค้า: ไม่แสดงและไม่ error · บรรทัดที่ถูกล็อก: แสดงแบบโหมดอ่าน

---

### Task 1: ย้ายของ GRN เป็นของกลาง

**Files:**
- Move: `goods-receive-note/grn-inventory-qty.ts` -> `shared/inventory-qty.ts` (`git mv`)
- Create: `shared/inventory-qty-line.tsx`
- Modify: `goods-receive-note/grn-item-cells/inventory-qty-sub.tsx`, `goods-receive-note/grn-item-cells/qty-cell.tsx`

**Interfaces:**
- Produces, `shared/inventory-qty-line.tsx`:
  - `INVENTORY_QTY_FIELD_CLASS = "has-[>[data-slot=cell-sub]]:pt-3.75"` ครอบช่องกรอกในโหมดแก้
  - `InventoryQtyLine(props: { productId?: string | null; unitId?: string | null; qty: unknown; fallbackUnit?: { id?: string | null; name?: string | null }; resolveFactor?: (units: readonly ProductUnit[]) => number | undefined })`

- [ ] **Step 1:** `git mv` ไฟล์ helper เนื้อหาคงเดิม แก้ import ใน GRN
- [ ] **Step 2:** เขียน `InventoryQtyLine` โดยยกส่วนคำนวณและวาดจาก `InventoryQtySub` มา
  - inventory unit = `findInventoryUnit(units)` แล้วจึง `fallbackUnit` (ชื่อว่างให้หาจาก `units` ด้วย id)
  - ไม่ส่ง `resolveFactor` = `conversion` ของหน่วยนั้นใน `units` เมื่อมากกว่า 0
  - คืน `null` เมื่อ: ไม่มีหน่วย · ไม่มีชื่อ inventory unit · หน่วยตรงกับ inventory unit · `!(Number(qty) > 0)` · ไม่มีตัวคูณ
- [ ] **Step 3:** `InventoryQtySub` ของ GRN เหลือแค่ `useWatch` แล้วส่ง `resolveFactor` ที่เรียก `resolveUnitFactor` ไม่ส่ง `fallbackUnit` · `qty-cell.tsx` ใช้ `INVENTORY_QTY_FIELD_CLASS`
- [ ] **Step 4:** Run: `bun run typecheck` และ `bun test:run routes/procurement/goods-receive-note` Expected: ผ่านทั้งหมด
- [ ] **Step 5:** Commit `refactor(procurement): ย้ายบรรทัดจำนวนตาม inventory unit เป็นของกลาง`

### Task 2: PR

**Files:**
- Create: `purchase-request/pr-item-cells/inventory-qty-sub.tsx`
- Modify: `purchase-request/pr-item-cells/requested-cell.tsx`, `approved-cell.tsx`, `foc-cell.tsx`

**Interfaces:**
- Consumes: `InventoryQtyLine`, `INVENTORY_QTY_FIELD_CLASS`
- Produces: `InventoryQtySub({ control, index, role }: { control: Control<PrFormValues>; index: number; role: "requested" | "approved" | "foc" })`

- [ ] **Step 1:** `InventoryQtySub` watch `product_id`, `${role}_qty`, `${role}_unit_id`, `inventory_unit_id`, `inventory_unit_name` ส่งสองตัวหลังเป็น `fallbackUnit`
- [ ] **Step 2:** ทั้งสามเซลล์วางบรรทัดใต้จำนวน: โหมดอ่านใช้ fragment · โหมดแก้ครอบด้วย `<div className={cn("w-full", INVENTORY_QTY_FIELD_CLASS)}>`
- [ ] **Step 3:** Run: `bun run typecheck` และ `bun test:run routes/procurement/purchase-request` Expected: ผ่านทั้งหมด
- [ ] **Step 4:** Commit `feat(pr): แสดงจำนวนตาม inventory unit ใต้ Requested, Approved และ FOC`

### Task 3: PO

**Files:**
- Create: `purchase-order/po-item-cells/inventory-qty-sub.tsx`
- Modify: `purchase-order/po-item-cells/qty-cell.tsx`

**Interfaces:**
- Consumes: `InventoryQtyLine`, `INVENTORY_QTY_FIELD_CLASS`
- Produces: `InventoryQtySub({ control, index, role }: { control: Control<PoFormValues>; index: number; role: "order" | "foc" })`

- [ ] **Step 1:** `InventoryQtySub` watch `product_id`, `${role}_qty`, `order_unit_id`, `foc_unit_id`, `base_unit_id`, `base_unit_name` · role `foc` ใช้ `foc_unit_id || order_unit_id` · base unit เป็น `fallbackUnit`
- [ ] **Step 2:** `QtyUnitCell` และ `FocQtyCell` วางบรรทัดเป็นลูกตรงของ `<div className="w-full">` เหนือ `ReceivedSubtext` / `FocReceivedSubtext` ทั้งโหมดอ่านและแก้ · div โหมดแก้เพิ่ม `INVENTORY_QTY_FIELD_CLASS`
- [ ] **Step 3:** Run: `bun run typecheck` และ `bun test:run routes/procurement/purchase-order` Expected: ผ่านทั้งหมด
- [ ] **Step 4:** Commit `feat(po): แสดงจำนวนตาม inventory unit ใต้ Order และ FOC`

### Task 4: ตรวจรวม

- [ ] **Step 1:** Run: `bunx eslint routes/procurement` และ `bun test:run routes/procurement` Expected: 0 errors ผ่านทั้งหมด
- [ ] **Step 2:** เบราว์เซอร์บน dev T02 โดยไม่กดบันทึก: PR และ PO ทั้งโหมดดูและแก้ไข ใช้สินค้าที่มี BOX12/LT `10 BOX12` ต้องได้ `= 120 LT` · LT ไม่แสดง · Review Focus 1-5 · ช่องกรอกไม่ขยับเมื่อบรรทัดโผล่ · การ์ดมือถือ · ธีมมืด · console ไม่มี error
- [ ] **Step 3:** GRN `DRAFT-00000024` ยังแสดง `10 BOX12` = `120 LT`
- [ ] **Step 4:** `trail check` ไม่มี conflict
