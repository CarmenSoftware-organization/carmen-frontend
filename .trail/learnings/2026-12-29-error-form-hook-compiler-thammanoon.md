---
title: "ฟอร์มที่อ่าน error จาก form ตรง ๆ ให้ใช้ hook กลางแทน ไม่ต้องปิด compiler ทั้งหน้า"
author: Thammanoon
date: 2026-12-29
branch: fix/silent-form-errors
cost: { minutes: 14, tokens: 224303 }
id: l-e514f351
scope: repo
status: active
src: agent
touches:
  - routes/inventory-management/spot-check/sc-form-schema.ts
---

## Decided
2026-12-29 ไล่ตรวจทั้งแอปหาช่องที่กด Save แล้วเงียบ แก้ 18 ไฟล์ด้วย hook กลางที่ subscribe error และคืน object ใหม่ทุก render จุดที่เรียกยังได้ memo ตามเดิม
## Tried and ruled out
- ปิด compiler ทั้งคอมโพเนนต์: แก้ได้ แต่ค่าที่ไม่ถูกจำอาจทำให้ effect วนหรือหน้าช้า
- นับจากการค้นข้อความ: เจอ 269 บรรทัดแต่ส่วนใหญ่ปกติ ต้องดูผลหลังผ่าน compiler ว่าการอ่าน error ติดอยู่หลังเงื่อนไข memo ที่ไม่มี error อยู่ในนั้น
## Watch out
- พอ error เริ่มแสดง ข้อความดิบของ zod จะโผล่ ช่องตัวเลขที่เว้นว่างได้ NaN ต้องใส่ข้อความแปลที่ชนิดตัวเลขเอง
- ตอนทดสอบให้กดปุ่มชนิด submit อย่าหาจากชื่อปุ่ม หน้า Role มีปุ่มสิทธิ์ชื่อ Create หลายปุ่ม
In the code: hooks/use-form-errors.ts `useFormErrors` · routes/inventory-management/spot-check/sc-form-schema.ts `createSpotCheckSchema`
