---
title: "การส่ง PO ถึงผู้ขาย (อีเมลและ mark sent) คุมด้วยสิทธิ์ใหม่ที่ผูก role ไม่ใช่ workflow"
author: Thammanoon
date: 2026-12-14
branch: feature/po-send-permission
cost: { minutes: 2, tokens: 40075 }
id: l-1a291617
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/plans/2026-12-14-po-send-permission.md
  - docs/superpowers/specs/2026-12-14-po-send-permission-design.md
---

## Decided
2026-12-14 ผู้ใช้เลือกเพิ่มสิทธิ์ `procurement.purchase_order.send` ผูกกับ role (ติ๊กใน backstage ราย BU) คุมทั้งการส่งอีเมล PO และปุ่ม Mark as sent (Approved → Sent/Printed) ต้นเหตุ: endpoint send-email และ mark-sent มีแค่ AppIdGuard ไม่มี @Permission ผู้ใช้ทุกคนใน BU จึงเปลี่ยนสถานะได้ผ่านการส่งอีเมล (ส่งอีเมลใบ approved = backend เปลี่ยนเป็น sent_or_print อัตโนมัติ)

## Tried and ruled out
- ผูกกับคนในเอกสาร (ผู้สร้าง/buyer/ผู้อนุมัติขั้นสุดท้าย): ไม่ยืดหยุ่นสำหรับองค์กรที่มีฝ่ายเฉพาะทำหน้าที่ส่ง PO
- ให้การพิมพ์เปลี่ยนสถานะเอง: เปิด print preview ไม่ได้แปลว่าส่งถึงผู้ขาย จึงใช้ปุ่ม Mark as sent แทน

## Watch out
- คุมแค่ปุ่มใหม่ไม่พอ ต้องคุม send-email ด้วย ไม่งั้นช่องเดิมยังเปิด
- PO อยู่ใน WORKFLOW_GATED_RESOURCES ต้อง map action send ผ่าน SUB_PATH_ACTION_OVERRIDES
- deploy: BE → seed permission → ติ๊กสิทธิ์ทุก BU → allowlist purchaseOrder.markSent → FE; ข้ามการติ๊กสิทธิ์ = non-admin ส่งอีเมล PO ไม่ได้ทันที

In the code: spec docs/superpowers/specs/2026-12-14-po-send-permission-design.md · plan docs/superpowers/plans/2026-12-14-po-send-permission.md · backend permission.route-map.ts, seed.permission.data.ts, purchase-orders.controller.ts (markSent, sendEmailToVendor) · FE po-header.tsx canSendEmail
