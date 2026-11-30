---
title: "สแกนใบส่งของด้วย AI ขายเป็น add-on แยก: BU ที่ไม่ซื้อไม่เห็นขั้นสแกนเลย และ gateway เป็นตัวกันจริง"
author: Thammanoon
date: 2026-11-30
branch: feature/grn-ocr-license
cost: { minutes: 7, tokens: 75378 }
id: l-90a5736a
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/plans/2026-12-01-grn-ocr-license.md
  - docs/superpowers/specs/2026-12-01-grn-ocr-license-design.md
  - routes/procurement/goods-receive-note/from-po/from-po-content.tsx
---

## Decided
2026-12-01 ผู้ใช้ตัดสิน: OCR ใบส่งของใน wizard GRN จาก PO ขายเป็น license add-on แยก ผูกคีย์ใหม่ใต้หมวด AI
BU ที่ไม่มีสิทธิ์ให้ซ่อนขั้นสแกนไปเลย (wizard เหลือ 2 ขั้น) ไม่ทำหน้าล็อกชวนซื้อ
gateway เป็นตัวบังคับ (403) ฝั่ง FE แค่ซ่อน

## Tried and ruled out
- แมป route ผ่านแมป sub-path ที่ใช้ร่วมกับ permission: ทำให้ด่าน permission coverage เห็นด้วย ใช้แมปที่เป็นของ license อย่างเดียวแทน
- ให้ controller เช็ค license เอง: จะมีตัวบังคับสองแบบ
- ซ่อนฝั่ง FE อย่างเดียว: ยิง API ตรงยังได้ AI ฟรี

## Watch out
- อย่าผูก leaf เมนู GRN กับคีย์นี้ หน้า GRN ทั้งหน้าจะล็อกทันทีที่ deploy
- ป้ายชื่อใน catalog มาจาก generator (คำย่อ) ไม่ได้ตั้งเอง ได้ "GRN OCR" ใต้ "AI"
- deploy: BE → seed license feature → assign ai + ai.grn_ocr ให้ BU ที่ซื้อ → FE ทันที (ช่วงระหว่างนั้น BU ที่ยังไม่ assign เห็นปุ่มแต่ได้ 403)

In the code:
- license key `ai.grn_ocr`; BE `LICENSE_ROUTE_OVERRIDES['app:good-received-notes/ocr-match']`, `LICENSE_ONLY_RESOURCES`, `ACRONYMS` ใน scripts/generate-license-catalog/run.ts
- FE `routes/procurement/goods-receive-note/from-po/from-po-content.tsx` ใช้ `useLicense().isLicensed("ai.grn_ocr")`
- spec/plan: docs/superpowers/specs/2026-12-01-grn-ocr-license-design.md, docs/superpowers/plans/2026-12-01-grn-ocr-license.md
