---
title: "จำนวนตาม inventory unit ในรายการรับ GRN: บรรทัดเล็กใต้จำนวน และหา inventory unit จากหน่วยเดียวที่ตัวคูณเป็น 1"
author: Thammanoon
date: 2026-12-28
branch: feature/grn-inventory-unit-qty
cost: { minutes: 8, tokens: 101970 }
id: l-4bd8613b
scope: repo
status: active
replaces: l-5ad69550
src: agent
touches:
  - routes/procurement/goods-receive-note/grn-item-cells/expiry-date-cell.tsx
  - routes/procurement/goods-receive-note/grn-form-schema.ts
  - routes/procurement/goods-receive-note/grn-inventory-qty.ts
  - routes/procurement/goods-receive-note/grn-item-cells/inventory-qty-sub.tsx
  - routes/procurement/goods-receive-note/grn-item-cells/qty-cell.tsx
  - routes/procurement/goods-receive-note/grn-item-table.tsx
  - docs/superpowers/plans/2026-12-28-grn-inventory-unit-qty.md
  - docs/superpowers/specs/2026-12-28-grn-inventory-unit-qty-design.md
---

## Decided
2026-12-28 ผู้ใช้เลือกและอนุมัติ: แสดงจำนวนที่แปลงแล้วเป็นบรรทัดเล็กใต้ช่องรับและ FOC เฉพาะเมื่อหน่วยไม่ใช่ inventory unit · ตอนดูใช้ตัวคูณที่บันทึก ตอนแก้ใช้ PO → master → ค่าที่บันทึก เพราะหลังบ้านทิ้งตัวคูณที่หน้าจอส่งไปแล้วหาใหม่ตามลำดับนี้

## Tried and ruled out
- คอลัมน์ใหม่: ตารางแน่นอยู่แล้ว และซ้ำเมื่อรับเป็น inventory unit
- แสดงเมื่อชี้เมาส์: ต้องชี้ทีละบรรทัด ไม่เหมาะกับมือถือ
- ถือว่าหน่วยแถวแรกจาก API คือ inventory unit: ผิด API เรียงตามชื่อ (เจอ BOX12, BOX24, LT โดย LT คือ inventory unit)

## Watch out
- API หน่วยสั่งซื้อไม่บอกว่าแถวไหนเป็น inventory unit สินค้าที่มีหลายหน่วยเป็น 1:1 แยกไม่ออก จึงไม่แสดงบรรทัดนี้ จะแก้ให้ขาดต้องให้หลังบ้านส่งตัวบอกมา
- ตัวคูณของ PO อาจต่างจาก master ปัจจุบัน และตัวคูณในฟอร์มไม่เปลี่ยนตามเมื่อสลับหน่วย ห้ามเอามาคูณตรง ๆ
- หลังบ้านปัดจำนวนที่แปลงแล้ว 2 ตำแหน่ง ไม่ได้ปัดตามทศนิยมของหน่วย
- โหมดแก้จัดเซลล์กึ่งกลางแนวตั้ง ใส่บรรทัดใต้ช่องกรอกแล้วช่องจะลอยขึ้น ต้องเว้นบนเท่ากัน

In the code: backend `enrichConversionFactors`, `calcBaseQty`, `getOrderUnitByProductId`; frontend `grn-inventory-qty.ts`, `grn-item-cells/inventory-qty-sub.tsx` · ใบทดสอบบน dev T02 ที่ตัวคูณไม่ใช่ 1 มีใบเดียว: DRAFT-00000024
