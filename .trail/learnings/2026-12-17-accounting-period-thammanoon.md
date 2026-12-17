---
title: "รวมงวดสต๊อกเข้าหน้า Accounting Period แค่ระดับหน้าจอ ปฏิทินและวิธีปิดงวดยังแยกกันเหมือนเดิม"
author: Thammanoon
date: 2026-12-17
branch: main
cost: { minutes: 4, tokens: 98148 }
id: l-466b8e7a
scope: repo
status: active
src: agent
touches:
  - routes/system-admin/accounting-period/accounting-period-page.tsx
  - constant/module-list.ts
  - routes/router.tsx
  - routes/system-admin/landing-types.ts
---

## Decided
2026-12-17 ผู้ใช้เลือกรวม Inventory Period เข้ากับหน้า Accounting Period เฉพาะระดับหน้าจอ (เป็นแท็บเพิ่ม) งวดสต๊อกยังใช้ปฏิทินของตัวเองและปิดผ่าน Period End ของ Inventory Management เหมือนเดิม งานนี้เป็น FE อย่างเดียว
ยังไม่ได้ตัดสินว่าแท็บ Inventory จะใช้กระดานหลายปีแบบเดิม (ผมแนะนำ) หรือใช้ปุ่มเลือกปีร่วมกับ GL และยังไม่ได้ตัดสินเรื่องเมนูกับสิทธิ์เข้าหน้า

## Tried and ruled out
- รวมระดับข้อมูล คือให้ Inventory เป็นโมดูลหนึ่งของปฏิทิน GL ที่ต้องปิดก่อน GL แบบ Carmen4: ผู้ใช้ไม่เลือก เพราะงานใหญ่และต้องแก้ BE งวดสต๊อกมีวันตัดรอบของตัวเอง (start_day) ซึ่งอาจไม่ตรงกับเดือนของ GL และต้องย้ายข้อมูลงวดเดิม
- วางสถานะสต๊อกเป็นคอลัมน์ในตารางงวด GL: วันตัดรอบไม่ตรงกัน แถวจะเทียบกันไม่ได้

## Watch out
- ปุ่มปีบัญชีกับปุ่ม Generate Year บนแถบบนของหน้า Accounting Period เป็นของ GL ใช้กับงวดสต๊อกไม่ได้
- เมนูหนึ่งรายการผูกได้กับ permission ตัวเดียว (accounting.config.gl.view) ผู้ใช้ที่มีแค่สิทธิ์ inventory_period.view จะไม่เห็นเมนูนี้
- เพิ่มหรือลบหน้าในเมนู System Admin ต้องแก้การ์ดบนหน้า landing ด้วย

In the code:
- routes/system-admin/accounting-period/accounting-period-page.tsx, use-accounting-period-tabs.ts
- routes/system-admin/inventory-period/ (board, component, use-inventory-period.ts)
- constant/module-list.ts (accountingPeriod / inventoryPeriod), routes/router.tsx, routes/system-admin/landing-types.ts
