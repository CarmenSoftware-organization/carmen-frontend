---
title: "สีในกราฟของ dashboard ต้องมีความหมาย: แท่งใช้สีเดียว สถานะใช้สีสถานะ หมวดที่เกินชุดสีเป็นเทา"
author: Thammanoon
date: 2026-12-30
branch: feature/dashboard-color-meaning
cost: { minutes: 8, tokens: 220243 }
id: l-0a163ce1
scope: repo
status: active
src: agent
touches:
  - components/dashboard-widget/dashboard-widget-grid.tsx
  - routes/dashboard/status-group-card.tsx
  - routes/dashboard/status-group.ts
---

## Decided
2026-12-30 ผู้ใช้สั่งปรับทิศทางดีไซน์หน้า Dashboard (รายละเอียดเป็นการเลือกของ Claude ผู้ใช้ยังไม่ได้ review):
- กราฟแท่งชุดเดียวใช้สีเดียว เพราะชื่ออยู่บนแกนแล้ว สีต่อแท่งไม่บอกอะไร
- กราฟที่แบ่งตามสถานะเอกสารใช้สีเดียวกับชิปสถานะทั้งแอป
- วงกลมที่มีเกิน 5 หมวด หมวดที่เหลือเป็นเทา ไม่วนสีเดิม และสัดส่วนที่ปัดเป็น 0 แสดง <1%
- การ์ดสรุปสถานะเป็นแถบเดียว ไม่ใช่การ์ดซ้อนการ์ด โหลดไม่สำเร็จแสดง — ไม่ใช่ 0

## Tried and ruled out
- แถบสถานะเลื่อนข้างบนกล่องแคบ: สถานะท้ายตกขอบโดยไม่มีอะไรบอก จึงพับเป็นหลายแถว

## Watch out
- recharts วาดขอบชิ้นวงกลมเป็นสีขาวเองถ้าไม่ตั้ง ใน dark mode จะเป็นเส้นขาวจ้า
- ตารางในการ์ดต้องสูงตามการ์ด ค่าสูงคงที่ทำให้แถวท้ายโดนตัดและเลื่อนไปไม่ถึง

In the code: components/dashboard-widget/dashboard-widget-grid.tsx (sliceColor, barColor, shareText, TableCard) · routes/dashboard/status-group-card.tsx (StatusStep) · routes/dashboard/status-group.ts (groupDocLabel)
