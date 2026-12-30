---
title: "หน้าสิทธิ์ของบทบาท: ตัวกรองไม่เอาแถวออกระหว่างแก้ และโหมดดูต้องเข้มพออ่าน"
author: Thammanoon
date: 2026-12-29
branch: fix/a11y-role
cost: { minutes: 11, tokens: 227743 }
id: l-b8289e32
scope: repo
status: active
src: agent
touches:
  - components/loader/card-skeleton.tsx
  - components/lookup/lookup-combobox.tsx
  - components/lookup/lookup-department.tsx
  - components/lookup/paged-checklist.tsx
  - components/share/list-card.test.tsx
  - components/share/list-card.tsx
  - components/ui/data-grid/columns.tsx
  - components/ui/data-grid/data-grid-row-actions.tsx
  - components/ui/data-grid/data-grid-table.tsx
  - messages/en.json
---

## Decided
2026-12-29: ตัวกรอง Granted / Missing ตัดสินจากสิทธิ์ ณ ตอนที่กดตัวกรอง ไม่ใช่ค่าสดระหว่างแก้ แถวจึงอยู่จนกว่าจะกดตัวกรองอีกครั้ง
โหมดดูแสดงสิทธิ์ที่ความทึบ 90% ไม่ใช่ 50% ตามค่าตั้งต้นของปุ่มที่ปิดอยู่ เพราะโหมดดูคือที่ที่คนอ่านว่าบทบาททำอะไรได้

## Tried and ruled out
กรองจากค่าสด: ปลดสิทธิ์ตัวสุดท้ายของแถวแล้วแถวหายทันที โฟกัสหลุดไปที่ body และกดคืนไม่ได้

## Watch out
ปุ่มสิทธิ์ทุกแถวเขียนคำเดียวกัน (View / Create) ต้องมีชื่อ resource ใน aria-label และ "Module access" ซ้ำทุกโมดูล ต้องมีชื่อโมดูลต่อท้าย

In the code: routes/system-admin/role/permission-picker.tsx (`filterBasis`, `spokenLabel`, `disabled:opacity-90`)
