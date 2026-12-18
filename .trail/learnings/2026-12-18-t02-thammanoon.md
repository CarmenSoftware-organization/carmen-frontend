---
title: "ทดสอบใบนับทรัพย์สินบน T02 ใช้ชิ้นทดสอบที่ผูกสถานที่ไว้แล้ว และกรณีผิดที่ต้องใช้สถานที่ที่สอง"
author: Thammanoon
date: 2026-12-18
branch: fix/input-counter-controlled-value
cost: { minutes: 3, tokens: 39255 }
id: l-66afbddd
scope: repo
status: active
src: agent
touches:
  - components/ui/input.tsx
---

## Decided
2026-12-18 ผู้ใช้สั่งให้ทดสอบกรณีสแกน "พบตรง" และ "ผิดที่" บนหน้าจอ จึงเตรียมข้อมูลทดสอบใน T02 (ฐาน dev ที่ใช้ร่วมกัน) ผ่าน API ของระบบเอง ไม่แก้ฐานข้อมูลตรง
- ผูกสถานที่ด้วยการโอนย้าย (transfer) ใบ Register FATEST-AI-IT26120003 (posted, 2 ชิ้น) ไปที่ TESTAI-LOC / TESTAI-DEP
- กรณีผิดที่: สร้างสถานที่ที่สอง TESTAI-LOC2 แล้วเปิดใบนับที่นั่น สแกนชิ้นที่ลงทะเบียนไว้ที่ TESTAI-LOC

## Watch out
- ก่อนหน้านี้ T02 มีทรัพย์สินแค่ชิ้นทดสอบที่ไม่ผูกสถานที่ จึงทดสอบเคส matched ไม่ได้ ใช้ข้อมูลชุดนี้ได้เลย ไม่ต้องเตรียมใหม่
- ใบนับทดสอบที่สร้างแล้วให้ void ทิ้งทุกครั้ง (DRAFT-00000005, DRAFT-00000006 void แล้ว)
- ตัวนับ n/max ใต้ช่อง Input เคยค้างค่าเก่าเมื่อโค้ดล้างช่องเอง (ช่องสแกนโชว์ 27/100 ทั้งที่ว่าง) แก้ใน PR #855

In the code: PUT asset-count/:id/results ใช้ body lines[].line_id (ไม่ใช่ id) · POST asset-register/:id/transfer ต้องเป็นใบ posted · POST api/config/:bu/asset-locations {code,name,is_active} · components/ui/input.tsx (counter)
