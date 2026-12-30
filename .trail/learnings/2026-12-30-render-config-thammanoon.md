---
title: "ตารางกลางวาดเซลล์โดยไม่สร้างปุ่มใหม่ทุก render หน้า config จึงไม่ต้องไล่จำคอลัมน์ทีละหน้า"
author: Thammanoon
date: 2026-12-30
branch: fix/config-list-focus
cost: { minutes: 1, tokens: 4289 }
id: l-5df786a6
scope: repo
status: active
src: agent
touches:
  - hooks/use-config-crud.ts
  - components/templates/config-list-template.tsx
---

## Decided
หน้า config list โฟกัสหลุดตอนเปลี่ยนหน้า เรียง และยกเลิกกล่องลบ แก้ที่ของกลางสองจุด: เทมเพลตคงแถวเดิมระหว่างโหลดหน้าใหม่ และตารางกลางเรียกฟังก์ชัน header/cell ภายใน component ตัวเดิมเสมอ ปุ่มจึงไม่ถูกถอดแม้ hook ของหน้าสร้างคอลัมน์ใหม่ทุก render

In the code: `components/ui/data-grid/data-grid-slot.tsx`, `keepPrevious` ใน `hooks/use-config-crud.ts`, `components/templates/config-list-template.tsx`

## Tried and ruled out
ใส่ useMemo + meta ให้ hook ตารางทีละหน้าแบบ PR/PO/SR: มีราว 20 หน้า และตัวจัดความกว้างคอลัมน์สร้างคอลัมน์ใหม่ทุก render อยู่ดี

## Watch out
- cell ที่เรียก hook ตรง ๆ ต้องเรียกชุดเดิมเสมอ ถ้าคอลัมน์ id เดิมสลับฟังก์ชันที่ใช้ hook คนละชุด (เช่น โหมดดู/แก้) React จะ error ให้แยกเป็น component ข้างใน
- cell ที่เก็บ state เองไม่ถูกล้างจากการ render อีกแล้ว ตารางที่แบ่งหน้าฝั่ง server ผูกกับ id ของข้อมูลให้แล้ว ตารางอื่นต้องใส่ key ด้วย id ของแถวเอง
- keepPrevious ห้ามเปิดกับโหมดการ์ดที่โหลดสะสม
