---
title: "ช่องติ๊กในตารางต้องไม่ถูกสร้างใหม่ทุก render ไม่งั้นคีย์บอร์ดติ๊กต่อเนื่องไม่ได้ และแถบเลือกรายการต้องไม่ดันตาราง"
author: Thammanoon
date: 2026-12-30
branch: feature/pr-list-steady-selection
cost: { minutes: 9, tokens: 220083 }
id: l-5fbf1d07
scope: repo
status: active
src: agent
touches:
  - components/empty-component.tsx
  - messages/en.json
  - messages/th.json
  - routes/procurement/my-approval/approval-component.tsx
  - routes/procurement/my-approval/approve-queue-list.tsx
  - routes/procurement/my-approval/use-approval.ts
  - routes/procurement/purchase-request/use-pr-table.tsx
---

## Decided
2026-12-30 หน้ารายการใบขอซื้อ: แถบ "เลือกไว้ n ใบ" ย้ายจากเหนือตารางไปใต้ตาราง (ติดก้นจอเมื่อรายการยาว) เพราะของเดิมดันทุกแถวลง 44px ตอนติ๊กใบแรก เกินความสูงหนึ่งแถว
ช่องติ๊กเป็น component นอก hook และรับ handler ผ่าน meta ของตาราง
In the code: `routes/procurement/purchase-request/use-pr-table.tsx` (`PrSelectHeader`, `PrSelectCell`), `pr-component.tsx`
## Tried and ruled out
สั่ง focus ไปช่องเลือกทั้งหมดหลังล้างการเลือกอย่างเดียว: โฟกัสไปถึงแล้วตกไปที่ body ทันที เพราะ flexRender ถือฟังก์ชัน header/cell เป็น component พอสร้างใหม่ทุก render React ก็ mount ใหม่
## Watch out
component ที่แยกออกมาต้องมี "use no memo" เพราะ table/row เป็นตัวเดิมแต่ค่าข้างในเปลี่ยน
ตารางอื่นที่ประกาศคอลัมน์ใน hook ที่ปิด compiler น่าจะเป็นแบบเดียวกัน ยังไม่ได้ตรวจ
