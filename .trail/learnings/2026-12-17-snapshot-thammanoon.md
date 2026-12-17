---
title: "ใบจำหน่ายทรัพย์สินแสดงสถานที่ แผนก ผู้ถือครองเป็นค่าปัจจุบันของชิ้น ไม่ snapshot ลงใบ"
author: Thammanoon
date: 2026-12-17
branch: feature/asset-disposal-asset-info
cost: { minutes: 16, tokens: 234905 }
id: l-6b817071
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/plans/2026-12-17-asset-ui-gap-review.md
  - docs/superpowers/specs/2026-12-17-asset-ui-gap-review-design.md
  - docs/superpowers/specs/2026-12-17-asset-disposal-asset-info-design.md
  - docs/superpowers/plans/2026-12-17-asset-disposal-asset-info.md
  - routes/accounting/asset/asset-disposal-asset-info.tsx
  - routes/accounting/asset/use-asset-disposal.ts
  - messages/en.json
  - messages/th.json
  - routes/accounting/asset/asset-disposal-detail.route.tsx
  - routes/accounting/asset/asset-disposal-model.ts
---

## Decided
2026-12-17: การ์ด "ทรัพย์สิน" บนใบ Disposal อ่าน Location / Department / Holder จากชิ้นทรัพย์สิน (tb_asset) ณ ตอนเปิดใบ ไม่เก็บ snapshot ลงใบจำหน่าย ตาม FRD และไม่ต้องเปลี่ยนตาราง — ใบที่ post แล้วจึงเห็นค่าหลังการโอนย้ายครั้งล่าสุด
อ่านจาก tb_asset ไม่ใช่ tb_asset_register เพราะการโอนย้ายอัปเดตทั้งสองตาราง และ tb_asset คือชิ้นที่ถูกจำหน่ายจริง
2026-12-17: วันที่ได้มาบนการ์ดทรัพย์สินของใบจำหน่ายใช้ formatDate แบบเดียวกับวันที่อื่นในหน้า ไม่แก้เฉพาะช่อง reviewer ชี้ว่าคนที่อยู่ซีกตะวันตกของ UTC จะเห็นวันก่อนหน้า (backend ส่งวันที่ @db.Date เป็นเที่ยงคืน UTC) แต่ผู้ใช้ไทย UTC+7 ไม่โดน และทุกช่องวันที่ในแอปเป็นแบบเดียวกัน แก้ทีละช่องจะทำให้หน้าเดียวกันแสดงวันไม่ตรงกัน

## Tried and ruled out
FE ดึงข้อมูลจากหน้า Register เอง: ใบจำหน่ายที่บันทึกแล้วไม่มี register id (disposalFromDocument ตั้ง registerId เป็น "") จึงต้องให้ backend ส่งมา
ตัด ISO เหลือ 10 ตัวอักษรก่อน format: ไม่ช่วย เพราะ new Date("2026-01-15") ถูกตีความเป็น UTC เหมือนเดิม

## Watch out
- micro-business parse response ของใบด้วย zod AssetDisposalResponseSchema ซึ่งตัดคีย์ที่ไม่ประกาศทิ้งเงียบ ๆ — เพิ่มช่องใน toResponse แล้วลืม schema = ช่องหาย ส่วน preview ไม่ผ่าน schema
- preview ใช้ DISPOSAL_ASSET_SELECT ของ posting.compute ไม่ใช่ include ของใบ ต้องเติมช่องทั้งสองที่ (ใช้ DISPOSAL_ASSET_INFO_SELECT / DISPOSAL_REGISTER_INFO_SELECT ร่วมกัน)
- การ์ดต้องตรวจ asset_id ของ preview ตรงกับที่เลือกอยู่ ไม่งั้นโชว์ข้อมูลชิ้นก่อนหน้าค้างระหว่างเปลี่ยนชิ้น

In the code:
- BE: apps/micro-business/src/asset/asset-disposal/{interface/asset-disposal.interface.ts, asset-disposal.service.ts (assetInfo), asset-disposal.posting.ts, dto/asset-disposal.serializer.ts}
- FE: routes/accounting/asset/asset-disposal-asset-info.tsx, disposalAssetInfo() ใน asset-disposal-model.ts
ถ้ามีผู้ใช้นอกเขตเวลาบวกจริง ให้แก้ที่ formatDate / isoToDateInput ทีเดียว (parse YYYY-MM-DD เป็นวันท้องถิ่น) ไม่ใช่ที่ call site

- lib/date-utils.ts formatDate, isoToDateInput (ใช้ local getters โดยตั้งใจ)
- routes/accounting/asset/asset-disposal-asset-info.tsx (Acquire Date)
