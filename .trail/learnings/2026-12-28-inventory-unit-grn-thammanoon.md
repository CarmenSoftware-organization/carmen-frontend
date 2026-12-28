---
title: "จำนวนตาม inventory unit ในรายการรับ GRN: บรรทัดเล็กใต้จำนวน และใช้ตัวคูณลำดับเดียวกับหลังบ้าน"
author: Thammanoon
date: 2026-12-28
branch: feature/grn-inventory-unit-qty
cost: { minutes: 5, tokens: 143573 }
id: l-5ad69550
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-12-28-grn-inventory-unit-qty-design.md
---

## Decided
2026-12-28 ผู้ใช้เลือกให้แสดงจำนวนที่แปลงแล้วเป็นบรรทัดเล็กใต้จำนวน เฉพาะเมื่อหน่วยไม่ใช่ inventory unit (design รออนุมัติ ยังไม่มีโค้ด)

ข้อเสนอใน design ที่ยังรออนุมัติ: ทำทั้งช่องรับและ FOC · ตอนดูใช้ตัวคูณที่บันทึก ตอนแก้ใช้ PO → master → ค่าที่บันทึก เพราะหลังบ้านทิ้งตัวคูณที่หน้าจอส่งไปแล้วหาใหม่ตามลำดับนี้

## Tried and ruled out
- คอลัมน์ใหม่: ตารางแน่นอยู่แล้ว และซ้ำเมื่อรับเป็น inventory unit
- แสดงเมื่อชี้เมาส์: ต้องชี้ทีละบรรทัด ไม่เหมาะกับมือถือ

## Watch out
- ตัวคูณของ PO อาจต่างจาก master ปัจจุบัน ใช้ master อย่างเดียวตัวเลขอาจไม่ตรงกับที่บันทึก
- หลังบ้านปัดจำนวนที่แปลงแล้ว 2 ตำแหน่ง ไม่ได้ปัดตามทศนิยมของหน่วย
- ตัวคูณในฟอร์มไม่เปลี่ยนตามเมื่อผู้ใช้สลับหน่วย ห้ามเอามาคูณตรง ๆ

In the code: backend `enrichConversionFactors` (good-received-note.service.ts), `calcBaseQty` (common.helper.ts); frontend `useProductUnits` แถวแรกคือ inventory unit เสมอ, `grn-item-cells/qty-cell.tsx`
