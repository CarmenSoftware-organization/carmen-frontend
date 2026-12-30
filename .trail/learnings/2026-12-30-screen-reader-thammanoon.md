---
title: "หน้ารายการต้องคงแถวเดิมไว้ระหว่างโหลดหน้าใหม่ ไม่งั้นโฟกัสของปุ่มเปลี่ยนหน้าหลุดและ screen reader ไม่ได้ยินผล"
author: Thammanoon
date: 2026-12-30
branch: fix/my-approval-a11y
cost: { minutes: 3, tokens: 53276 }
id: l-e3d00dda
scope: repo
status: active
src: agent
touches:
  - messages/en.json
  - messages/th.json
  - routes/procurement/my-approval/approval-component.tsx
  - routes/procurement/my-approval/approve-queue-list.tsx
  - routes/procurement/my-approval/use-approval.ts
  - components/ui/data-grid/data-grid-pagination.tsx
---

## Decided
2026-12-30 ตรวจ a11y หน้า My Approval: กดเปลี่ยนหน้าแล้วโฟกัสหลุดไป body เพราะระหว่างโหลดแถบแบ่งหน้าถูกแทนด้วย skeleton แก้โดยคงข้อมูลชุดเดิมไว้ (จางลง) จนชุดใหม่มา และมีข้อความสถานะบอกจำนวนผลหรือ "ไม่พบ" ให้ screen reader
ปุ่มล้างในข้อความว่างหายไปหลังกด จึงพาโฟกัสไปช่องค้นหา

## Tried and ruled out
- คงข้อมูลเดิมแบบไม่มีเงื่อนไข: สลับ BU แล้วจะเห็นเอกสารของ BU เดิมชั่วครู่ จึงคงเฉพาะเมื่อ BU เดียวกัน

## Watch out
- ผลเดิมว่างแล้วกำลังโหลดชุดใหม่ ต้องโชว์ skeleton ไม่งั้นขึ้นข้อความว่างของเงื่อนไขเก่า
- หน้ารายการอื่นที่ไม่ได้คงข้อมูลเดิมน่าจะโฟกัสหลุดแบบเดียวกัน ยังไม่ได้ตรวจหรือแก้

In the code: routes/procurement/my-approval/use-approval.ts (placeholderData) · approval-component.tsx (resultStatus, clearFilters) · components/ui/data-grid/data-grid-pagination.tsx (skeleton ตอน isLoading)
