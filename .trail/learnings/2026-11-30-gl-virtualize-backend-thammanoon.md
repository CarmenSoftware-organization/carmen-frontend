---
title: "หน้างบ GL แก้ตารางยาวหน่วงด้วยการแสดงแถวทีละช่วงจากข้อมูลที่โหลดครบแล้ว ไม่ใช่ virtualize หรือแบ่งหน้าที่ backend"
author: Thammanoon
date: 2026-11-30
branch: feature/gl-budget-lazy-load
cost: { minutes: 6, tokens: 95775 }
id: l-36226b7e
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-11-30-gl-budget-lazy-load-design.md
  - routes/accounting/budget/budget-list.tsx
  - components/share/list-load-more.tsx
---

## Decided
2026-11-30 ผู้ใช้บอกว่าตารางบรรทัดงบยาวจนเลื่อนแล้วหน่วง และให้ทำฝั่ง FE อย่างเดียว จึงเลือกแสดงทีละ 50 แถวด้วย ListLoadMore จากแถวที่รวมกลุ่มครบแล้วในเบราว์เซอร์ รีเซ็ตเฉพาะตอนเปลี่ยนปีหรือ revision

## Tried and ruled out
- virtualize ด้วย @tanstack/react-virtual: DataGridTable ยังไม่รองรับ ความสูงแถวไม่เท่ากันเพราะ badge dimension และต้องจัด header sticky ใหม่ งานใหญ่เกินไปสำหรับงบหลักร้อยบรรทัด
- แบ่งหน้าที่ backend: ผู้ใช้ไม่เอา อีกทั้งแถวมาจาก GET detail ชุดเดียวแล้วค่อยรวมกลุ่มและเรียงในเบราว์เซอร์ ถ้าจะแบ่งหน้าต้องมี endpoint ใหม่ที่คืนผลเป็นกลุ่มบรรทัด

## Watch out
- ไม่ต้อง remount ด้วย key แบบ Running Code เพราะไม่มี state สะสมจาก useInfiniteQuery ลบบรรทัดแล้วอย่ารีเซ็ต ไม่งั้นตารางเด้งกลับไปบนสุด

In the code: routes/accounting/budget/budget-list.tsx (rows → slice), components/share/list-load-more.tsx, spec docs/superpowers/specs/2026-11-30-gl-budget-lazy-load-design.md
