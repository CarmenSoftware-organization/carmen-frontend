---
title: "ใบจำหน่ายทรัพย์สินแสดงสถานที่ แผนก ผู้ถือครองเป็นค่าปัจจุบันของชิ้น ไม่ snapshot ลงใบ"
author: Thammanoon
date: 2026-12-17
branch: feature/asset-disposal-asset-info
cost: { minutes: 10, tokens: 211732 }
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
---

## Decided
2026-12-17: การ์ด "ทรัพย์สิน" บนใบ Disposal อ่าน Location / Department / Holder จากชิ้นทรัพย์สิน (tb_asset) ณ ตอนเปิดใบ ไม่เก็บ snapshot ลงใบจำหน่าย ตาม FRD และไม่ต้องเปลี่ยนตาราง — ใบที่ post แล้วจึงเห็นค่าหลังการโอนย้ายครั้งล่าสุด
อ่านจาก tb_asset ไม่ใช่ tb_asset_register เพราะการโอนย้ายอัปเดตทั้งสองตาราง และ tb_asset คือชิ้นที่ถูกจำหน่ายจริง

## Tried and ruled out
FE ดึงข้อมูลจากหน้า Register เอง: ใบจำหน่ายที่บันทึกแล้วไม่มี register id (disposalFromDocument ตั้ง registerId เป็น "") จึงต้องให้ backend ส่งมา

## Watch out
- micro-business parse response ของใบด้วย zod AssetDisposalResponseSchema ซึ่งตัดคีย์ที่ไม่ประกาศทิ้งเงียบ ๆ — เพิ่มช่องใน toResponse แล้วลืม schema = ช่องหาย ส่วน preview ไม่ผ่าน schema
- preview ใช้ DISPOSAL_ASSET_SELECT ของ posting.compute ไม่ใช่ include ของใบ ต้องเติมช่องทั้งสองที่ (ใช้ DISPOSAL_ASSET_INFO_SELECT / DISPOSAL_REGISTER_INFO_SELECT ร่วมกัน)
- การ์ดต้องตรวจ asset_id ของ preview ตรงกับที่เลือกอยู่ ไม่งั้นโชว์ข้อมูลชิ้นก่อนหน้าค้างระหว่างเปลี่ยนชิ้น

In the code:
- BE: apps/micro-business/src/asset/asset-disposal/{interface/asset-disposal.interface.ts, asset-disposal.service.ts (assetInfo), asset-disposal.posting.ts, dto/asset-disposal.serializer.ts}
- FE: routes/accounting/asset/asset-disposal-asset-info.tsx, disposalAssetInfo() ใน asset-disposal-model.ts
