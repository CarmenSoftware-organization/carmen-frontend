---
title: "เอกสารเทียบ FRD ทรัพย์สิน: ฉบับแชร์ใน Claude Doc เป็นต้นฉบับ ไฟล์ใน repo ตามทีหลัง"
author: Thammanoon
date: 2026-12-16
branch: feature/asset-frd-gap-analysis
cost: { minutes: 8, tokens: 113113 }
id: l-15b77766
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md
---

## Decided
2026-12-16 dropdown "ข้อเสนอ" ในฉบับแชร์ (Claude Doc) ถูกแก้หลังเขียน md หลายแถวเปลี่ยนเป็น "ตาม FRD" ผู้ใช้สั่งให้แก้ md ใน repo ให้ตรงกับ Doc ไม่ใช่ย้อน Doc กลับ จึงถือว่า Doc เป็นต้นฉบับ md เป็นสำเนา
2026-12-16 ผู้ใช้เลือกให้หมวดทรัพย์สินกำหนดวิธีติดตาม (`tracking_mode`)
- unit: post ใบ Register แล้วแตกเป็นทรัพย์สินทีละชิ้นแบบที่ทำอยู่ ใช้กับของที่มี serial/QR/ผู้ถือครอง เช่น คอมพิวเตอร์ รถ แอร์
- lot: post แล้วได้ทรัพย์สิน 1 แถวที่มี quantity + remain_qty ค่าเสื่อมคิดทั้งล็อต จำหน่ายบางส่วนตัดทุนและค่าเสื่อมสะสมตามสัดส่วน ใช้กับของจำนวนมากที่แยกตัวไม่ได้ เช่น ช้อน จาน แก้ว ผ้า
เหตุผล: ช้อน 1000 คันแตกเป็น 1000 แถว DB รับได้ แต่ list/หน้า Run เต็มไปด้วยแถวหน้าตาเดียวกัน จำหน่าย 37 คันต้องติ๊กทีละแถว ติด QR หรือนับทีละคันไม่ได้ และ void ใบไม่ได้ทันทีที่มีชิ้นเดียวขยับ

## Watch out
- Doc ไม่บอกว่าใครแก้ dropdown และไม่มีคอมเมนต์ ยังไม่ชัดว่า "ตาม FRD" เป็นการตัดสินใจจริงหรือร่าง ถ้าเป็นการตัดสินใจ learning เดิม "ให้ปรับ FRD เข้าโครงที่มีอยู่" ต้องถูกแทน
- 4 แถวมีหมายเหตุขัดกับข้อเสนอ (หน่วยของทรัพย์สิน, Disposal ขอบเขตใบ, Group ผูกกับอะไร, Copy หลายรหัส) เพราะแก้แค่ dropdown ให้แก้ที่ Doc ก่อนแล้วค่อยตาม md
- ก่อนแก้ md ให้อ่าน Doc ใหม่ (ดู rev) แล้วเทียบทีละแถว

In the code:
- md: docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md (ตรงกับ Doc rev 23)
- Doc: https://claude.ai/artifact/KafcX931kFzY7yePgP27cZ
- ยังไม่ได้ทำโค้ด: ตอนนี้ระบบแตกรายชิ้นเสมอ (`quantity` สูงสุด 9999) และ `tb_asset` ไม่มี quantity
- คำถามค้าง: ล็อตโอนย้ายบางส่วนได้ไหม (ต้องแยกแถว), ปัดเศษตอนจำหน่ายบางส่วน, ของมูลค่าต่ำควรเป็น Operating Equipment (base stock) แทนทรัพย์สินถาวรหรือไม่ — นโยบายบัญชี ถามลูกค้า/ฝ่ายบัญชี

- backend: apps/micro-business/src/asset/asset-register/asset-register.posting.ts `createUnits`, asset.running-code.ts `buildAssetNos`, asset-register.logic.ts `MAX_REGISTER_QUANTITY`
- schema: packages/prisma-shared-schema-tenant/prisma/schema.prisma `tb_asset_category`, `tb_asset`
- doc: docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md แถว "หน่วยของทรัพย์สิน" · Claude Doc rev 25

## Tried and ruled out
- เปลี่ยนทุกอย่างเป็นล็อตตาม FRD (ชิ้นมี serial = ล็อตจำนวน 1): ต้องรื้อ posting, depreciation run, void และข้อมูลที่มีอยู่ โดยไม่ได้อะไรเพิ่มจากการแยกตามหมวด
- คงแตกรายชิ้นอย่างเดียว: ใช้กับของจำนวนมากไม่ได้ในทางปฏิบัติ
