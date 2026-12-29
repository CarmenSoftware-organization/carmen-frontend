---
title: "หน้า landing แบบหลายคอลัมน์: คุมหมวดละ 2–3 การ์ด เพราะหมวดยาวหมวดเดียวทำให้จอกว้างเหลือคอลัมน์เปล่า"
author: Thammanoon
date: 2026-12-29
branch: feature/system-admin-landing-layout
cost: { minutes: 1, tokens: 0 }
id: l-f1195280
scope: repo
status: active
src: agent
touches:
  - routes/system-admin/landing-types.ts
  - components/share/landing/landing-viz.tsx
---

## Decided
2026-12-29 แยกหมวด 5 การ์ดของ landing System Admin เป็นสองหมวด (ข้อความที่ส่งออก / การเชื่อมต่อ) เพิ่มการ์ด Period ที่ตกหล่น และเรียงหมวดเป็น 3-3-2-2-3-2 ใบ เพราะหมวดตัดข้ามคอลัมน์ไม่ได้ หมวดยาวจึงดันความสูงทุกคอลัมน์ จอ 2550px เคยเหลือที่ว่างหนึ่งในสาม
## Watch out
- เพิ่มการ์ดหรือสลับลำดับหมวดแล้วต้องวัดจำนวนคอลัมน์ใหม่ทุกขนาดจอ
- สีอ่อนในภาพประกอบต้องผสมแบบ oklab ถ้าใช้ oklch สีน้ำเงินกลายเป็นชมพูม่วง
In the code: routes/system-admin/landing-types.ts `CHAPTERS` · components/share/landing/landing-viz.tsx `VIZ_ACCENT`
