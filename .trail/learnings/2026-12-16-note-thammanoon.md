---
title: "ทะเบียนทรัพย์สินที่มีชิ้นเปิดไม่ได้ เพราะฝั่งหลังส่งกลุ่มของชิ้นออกไปผิดชื่อ และเทสไม่จับ"
author: Thammanoon
date: 2026-12-16
branch: fix/asset-register-group-label
cost: { minutes: 1, tokens: 1947 }
id: l-bdc2a04f
scope: repo
status: active
src: agent
touches:
  - routes/accounting/asset/asset-register-list.route.tsx
---

## Decided
เมื่อ backend เพิ่ม relation ใหม่ลงใน select ของแถวที่ serializer (zod) ตรวจ ต้องเปลี่ยนชื่อ relation (`tb_*`) เป็นชื่อฟิลด์ของ response ทุกทางที่ส่งแถวนั้นออกไป เพราะไม่อย่างนั้น schema จะเห็นฟิลด์เป็น undefined แล้วตอบ 400 "expected object, received undefined" กับใบนั้นทั้งใบ

## Watch out
- spec ของ service mock prisma และไม่ได้ส่งผลลัพธ์ผ่าน schema จริง จึงผ่านครบ 30 ข้อทั้งที่ GET ใบ posted ทุกใบตอบ 400 ต้องเปิดใบที่มีชิ้นจริงในเบราว์เซอร์ก่อนจะถือว่าเสร็จ
- คีย์แปลที่เคยเป็นข้อความ ถ้าภายหลังกลายเป็น namespace (object) ทุกจุดที่ยังเรียก t("คีย์เดิม") จะได้ชื่อคีย์ดิบโดยไม่มี error เพราะ next-intl ถอยไปแสดงชื่อคีย์ ให้ grep หาผู้เรียกก่อนเปลี่ยนคีย์ให้เป็น object

In the code:
- BE `apps/micro-business/src/asset/asset-register/asset-register.service.ts`: toUnitResponse() เปลี่ยน tb_asset_group → asset_group ใช้ทั้งใน toResponse และ updateUnit (commit 199da97bb)
- FE `routes/accounting/asset/asset-register-list.route.tsx`: t("group") → t("group.group") (commit 4a2d2201)
