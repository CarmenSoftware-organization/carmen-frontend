---
title: "รูปของใบทะเบียนทรัพย์สินบันทึกทันทีผ่าน endpoint แยก ไม่รอปุ่ม Save และต้อง migrate ก่อน deploy backend"
author: Thammanoon
date: 2026-12-17
branch: feature/asset-register-photo
cost: { minutes: 18, tokens: 151327 }
id: l-9bba3905
scope: repo
status: active
src: agent
touches:
  - components/share/image-gallery.tsx
  - docs/superpowers/plans/2026-12-17-asset-register-photo.md
  - docs/superpowers/specs/2026-12-17-asset-register-photo-design.md
  - messages/en.json
  - messages/th.json
  - routes/accounting/asset/asset-register-detail.route.tsx
  - routes/accounting/asset/asset-register-list.route.tsx
  - routes/accounting/asset/asset-register-photos.tsx
  - routes/accounting/asset/use-asset-register.ts
  - routes/operation-plan/recipe/recipe-hero-fields.tsx
---

## Decided
2026-12-17: ผู้ใช้เลือกรูปแบบ Recipe (รูปหลัก 1 + รูปเพิ่ม รวม ≤ 10 ต่อใบ Register) และเลือก endpoint แยก `PUT asset-register/:id/photos` แบบ full-sync manifest แก้ได้ทุกสถานะยกเว้น void เพราะใบที่ post แล้วแก้ผ่านฟอร์มไม่ได้แต่ยังต้องเปลี่ยนรูปได้ (รูปไม่กระทบบัญชี) — FE จึงบันทึกทันทีทุกการกระทำ ต่างจาก Recipe ที่ส่งตอนกด Save
แกลเลอรีของ Recipe ยกเป็นของกลาง (ImageGallery รับ ImageGalleryController) ให้สองโมดูลใช้ เพราะ ESLint ห้าม import ข้ามโมดูล

## Tried and ruled out
- ส่งรูปไปกับการบันทึกใบ: ใบที่ post แล้วเปลี่ยนรูปไม่ได้
- เก็บในคอลัมน์ attachments เดิม: รูปหลักปนไฟล์แนบ และ list ต้องแกะ JSON ทุกแถว

## Watch out
- backend ที่มี include `photos` แต่ DB ยังไม่มีตาราง tb_asset_register_photo → GET ใบ Register ตอบ 400 ทั้งหน้า (เจอจริงในเครื่อง) ต้อง migrate ก่อน deploy BE ทุก env
- อัปโหลดรูปตอบ 503 เมื่อ micro-file (FILE_SERVICE localhost:6007) ไม่ได้รัน — ไม่ใช่บั๊กโค้ด ทดสอบในเครื่องต้องเปิด micro-file ด้วย
- api_name ใหม่ `asset-register.syncPhotos` ต้องอยู่ใน allowlist ก่อน FE ขึ้น

In the code:
- FE: components/share/image-gallery.tsx, routes/accounting/asset/asset-register-photos.tsx, useSyncAssetRegisterPhotos ใน use-asset-register.ts
- BE PR #1185: migration 20261217120000_asset_register_photo, gateway asset-register-photo.dto.ts
