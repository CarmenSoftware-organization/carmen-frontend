---
title: "รูป HEIC ที่สแกนใบส่งของ ให้ gateway ถอดด้วย heic-decode ใน worker แล้วเก็บเป็น JPG เพราะ sharp ที่ติดมาเปิด HEIC ไม่ได้"
author: Thammanoon
date: 2026-12-15
branch: feature/grn-ocr-heic
cost: { minutes: 2, tokens: 27625 }
id: l-be80f693
scope: repo
status: active
replaces: l-ebe0376a
src: agent
touches:
  - routes/procurement/goods-receive-note/from-po/scan-delivery-note-dialog.tsx
---

## Decided
2026-12-15 ผู้ใช้สั่งให้ backend แปลงรูป HEIC เป็น JPG ก่อนส่งไป AI service และเก็บเป็น JPG (Chrome/Edge เปิด HEIC ไม่ได้) ตอนแรกตกลงใช้ heic-convert แต่ตอนลงมือเปลี่ยนเป็น heic-decode (ตัวถอดที่ heic-convert ใช้ข้างใน) เพราะอ่านขนาดภาพได้ก่อนถอด จึงตั้งเพดาน 50MP เลือกภาพใหญ่สุดในไฟล์หลายภาพ และส่ง RGBA ดิบให้ sharp ได้เลย ถอดใน worker thread และแปลงทีละไฟล์

## Tried and ruled out
- sharp ตัวเดียว: ตัวที่ติดมากับ package ถอด HEVC ไม่ได้ อ่านได้แค่ AVIF
- build libvips เองให้มี libde265 หรือเรียก heif-convert ผ่าน apt: ต้องแก้ Dockerfile และเครื่อง dev ที่ deploy ผ่าน SSH
- heic-convert: ไม่บอกขนาดภาพก่อนถอด ไฟล์ HEIC 27KB ที่ประกาศภาพ 54MP จะกินหน่วยความจำ ~200MB ต่อครั้ง

## Watch out
ต้องดูว่าเป็น HEIC จาก magic bytes (`ftyp` + brand) เพราะเบราว์เซอร์มักส่ง HEIC มาเป็น octet-stream หรือ `file.type` ว่าง ฝั่ง FE จึงต้องรับด้วยนามสกุลด้วย

In the code:
- gateway: apps/backend-gateway/src/application/good-received-notes/ocr/ocr-heic.ts, ocr-heic.worker.ts (BE branch feature/grn-ocr-heic)
- FE: routes/procurement/goods-receive-note/from-po/scan-delivery-note-dialog.tsx (HEIC_NAME)
