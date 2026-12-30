---
title: "กราฟที่ใช้ recharts ตรง ๆ ต้องตั้งสีแกนและกล่องข้อมูลเอง ไม่งั้นอ่านไม่ออกในธีมมืด"
author: Thammanoon
date: 2026-12-30
branch: fix/chart-dark-mode-axis-tooltip
cost: { minutes: 4, tokens: 14154 }
id: l-b9a54cfb
scope: repo
status: active
src: agent
touches:
  - components/dashboard-widget/dashboard-widget-grid.tsx
  - components/ui/chart.tsx
---

## Decided
2026-12-30 ผู้ใช้สั่งแก้หลังตรวจธีมมืดของ dashboard ทุกโมดูล: ป้ายแกนและกล่องข้อมูลของการ์ด widget ใช้สีตามธีมจากค่ากลางชุดเดียว ข้อความในกล่องเป็นสีกลาง ไม่ใช่สีของ series

## Tried and ruled out
- แก้กราฟของ dashboard บัญชีด้วย: ไม่ต้อง ตัวห่อกราฟกลางตั้งสีแกนตามธีมให้อยู่แล้ว ปัญหามีเฉพาะกราฟที่ไม่ได้ใช้ตัวห่อ

## Watch out
- ค่าตั้งต้นของ recharts คือป้ายแกน #666 และกล่องพื้นขาวทั้งสองธีม ภาพนิ่งไม่เห็นกล่อง ต้องชี้กราฟจริง
- กล่องข้อมูลของแท่งล่าง ๆ ในกราฟที่เลื่อนได้ยังโดนขอบตัด (ยังไม่แก้)

In the code: components/dashboard-widget/dashboard-widget-grid.tsx (AXIS_TICK, TOOLTIP_STYLE) · ตัวห่อกลาง components/ui/chart.tsx (ChartContainer)
