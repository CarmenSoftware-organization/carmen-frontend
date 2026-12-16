---
title: "เอกสารเทียบ FRD ทรัพย์สิน: ฉบับแชร์ใน Claude Doc เป็นต้นฉบับ ไฟล์ใน repo ตามทีหลัง"
author: Thammanoon
date: 2026-12-16
branch: feature/asset-frd-gap-analysis
cost: { minutes: 3, tokens: 68856 }
id: l-15b77766
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md
---

## Decided
2026-12-16 dropdown "ข้อเสนอ" ในฉบับแชร์ (Claude Doc) ถูกแก้หลังเขียน md หลายแถวเปลี่ยนเป็น "ตาม FRD" ผู้ใช้สั่งให้แก้ md ใน repo ให้ตรงกับ Doc ไม่ใช่ย้อน Doc กลับ จึงถือว่า Doc เป็นต้นฉบับ md เป็นสำเนา

## Watch out
- Doc ไม่บอกว่าใครแก้ dropdown และไม่มีคอมเมนต์ ยังไม่ชัดว่า "ตาม FRD" เป็นการตัดสินใจจริงหรือร่าง ถ้าเป็นการตัดสินใจ learning เดิม "ให้ปรับ FRD เข้าโครงที่มีอยู่" ต้องถูกแทน
- 4 แถวมีหมายเหตุขัดกับข้อเสนอ (หน่วยของทรัพย์สิน, Disposal ขอบเขตใบ, Group ผูกกับอะไร, Copy หลายรหัส) เพราะแก้แค่ dropdown ให้แก้ที่ Doc ก่อนแล้วค่อยตาม md
- ก่อนแก้ md ให้อ่าน Doc ใหม่ (ดู rev) แล้วเทียบทีละแถว

In the code:
- md: docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md (ตรงกับ Doc rev 23)
- Doc: https://claude.ai/artifact/KafcX931kFzY7yePgP27cZ
