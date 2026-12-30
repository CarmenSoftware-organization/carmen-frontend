---
title: "สีในกราฟของ dashboard ต้องมีความหมาย: แท่งใช้สีเดียว สถานะใช้สีสถานะ หมวดที่เกินชุดสีเป็นเทา"
author: Thammanoon
date: 2026-12-30
branch: feature/dashboard-color-meaning
cost: { minutes: 17, tokens: 284928 }
id: l-0a163ce1
scope: repo
status: active
src: agent
touches:
  - components/dashboard-widget/dashboard-widget-grid.tsx
  - routes/dashboard/status-group-card.tsx
  - routes/dashboard/status-group.ts
  - components/dashboard-widget/sortable-widget-item.tsx
  - components/dashboard-widget/widget-status.tsx
  - messages/en.json
  - messages/th.json
  - routes/dashboard/dashboard-component.tsx
  - components/ui/status-icon-label.tsx
  - components/dashboard-widget/status-meta.ts
---

## Decided
2026-12-30 ผู้ใช้สั่งปรับทิศทางดีไซน์หน้า Dashboard (รายละเอียดเป็นการเลือกของ Claude ผู้ใช้ยังไม่ได้ review):
- กราฟแท่งชุดเดียวใช้สีเดียว เพราะชื่ออยู่บนแกนแล้ว สีต่อแท่งไม่บอกอะไร
- กราฟที่แบ่งตามสถานะเอกสารใช้สีเดียวกับชิปสถานะทั้งแอป
- วงกลมที่มีเกิน 5 หมวด หมวดที่เหลือเป็นเทา ไม่วนสีเดิม และสัดส่วนที่ปัดเป็น 0 แสดง <1%
- การ์ดสรุปสถานะเป็นแถบเดียว ไม่ใช่การ์ดซ้อนการ์ด โหลดไม่สำเร็จแสดง — ไม่ใช่ 0
2026-12-30 สีตามสถานะในกราฟใช้ตารางเดียวกับชิปสถานะ สถานะที่ตารางไม่รู้จักใช้ชุดสีปกติตามลำดับ ไม่ใช่เทา (เป็นการเลือกของ Claude ตอนแก้บั๊กที่ทำเอง)

## Tried and ruled out
- แถบสถานะเลื่อนข้างบนกล่องแคบ: สถานะท้ายตกขอบโดยไม่มีอะไรบอก จึงพับเป็นหลายแถว
- ใช้ตารางไอคอนสถานะของ widget: ไม่มี active, inactive, submitted, void และคืนเทาเป็นค่าสำรอง หลายสถานะใน Price List จึงเป็นสีเดียวกันจนแยกไม่ออก

## Watch out
- recharts วาดขอบชิ้นวงกลมเป็นสีขาวเองถ้าไม่ตั้ง ใน dark mode จะเป็นเส้นขาวจ้า
- ตารางในการ์ดต้องสูงตามการ์ด ค่าสูงคงที่ทำให้แถวท้ายโดนตัดและเลื่อนไปไม่ถึง

In the code: components/dashboard-widget/dashboard-widget-grid.tsx (sliceColor, barColor, shareText, TableCard) · routes/dashboard/status-group-card.tsx (StatusStep) · routes/dashboard/status-group.ts (groupDocLabel)
- หน้า Dashboard หลักหน้าเดียวไม่พอจับบั๊กนี้ เพราะสถานะที่ขาดโผล่เฉพาะ Vendor, Inventory และ Product เทสต์ก็ผ่านทั้งที่สีซ้ำ
- ตารางไอคอนสถานะของ widget ยังใช้อยู่กับไอคอนหัวการ์ดและแถบสรุปสถานะ เพิ่มสถานะใหม่ที่นั่นต้องเช็กว่ามีในตาราง

In the code: components/dashboard-widget/dashboard-widget-grid.tsx (statusColor ใช้ lookupIcon จาก components/ui/status-icon-label.tsx) · ตารางที่ไม่ครบ: components/dashboard-widget/status-meta.ts
