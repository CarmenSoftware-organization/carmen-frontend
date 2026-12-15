---
title: "รูป HEIC ที่สแกนใบส่งของ ให้ gateway แปลงเป็น JPG ด้วย heic-convert และเก็บเป็น JPG เพราะ sharp ที่ติดมาเปิด HEIC ไม่ได้"
author: Thammanoon
date: 2026-12-15
branch: feature/grn-ocr-heic
cost: { minutes: 2, tokens: 23423 }
id: l-ebe0376a
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-12-15-grn-ocr-heic-design.md
  - routes/procurement/goods-receive-note/from-po/scan-delivery-note-dialog.tsx
---

## Decided
2026-12-15 ผู้ใช้สั่งให้ backend แปลงรูป HEIC เป็น JPG ก่อนส่งไป AI service ใช้ heic-convert (libheif แบบ wasm) แล้วให้ sharp ย่อและบีบอัด ไฟล์ที่แนบใน GRN เก็บเป็น JPG ที่แปลงแล้ว ไม่เก็บ HEIC ต้นฉบับ เพราะ Chrome/Edge เปิด HEIC ไม่ได้ คนตรวจจะดูรูปไม่ได้

## Tried and ruled out
- ใช้ sharp ตัวเดียว: ไม่ได้ เพราะตัวที่ติดมากับ package ถอดรหัส HEVC ไม่ได้ อ่านได้แค่ AVIF
- build libvips/sharp เองให้มี libde265 หรือเรียก heif-convert ผ่าน apt: ต้องแก้ Dockerfile และเครื่อง dev ที่ deploy ผ่าน SSH ภาระดูแลสูงเกินไป

## Watch out
ต้องดูว่าเป็น HEIC จาก magic bytes (`ftyp` + brand) เพราะเบราว์เซอร์มักส่ง HEIC มาเป็น octet-stream หรือไม่ระบุ mimetype

In the code:
- gateway sharp 0.35.5: `sharp.format.heif.input.fileSuffix` = `['.avif']`
- แบบงาน: docs/superpowers/specs/2026-12-15-grn-ocr-heic-design.md
- จุดที่ต้องแก้: apps/backend-gateway/src/application/good-received-notes/ocr/ocr-match.service.ts (match ก่อน validateFile) และ routes/procurement/goods-receive-note/from-po/scan-delivery-note-dialog.tsx (ACCEPT)
