# สิทธิ์ส่ง PO ให้ผู้ขาย (`procurement.purchase_order.send`) — design

วันที่: 2026-12-14 · ขนาด: งานเล็ก คร่อม 2 รีโป (carmen-turborepo-backend + carmen-frontend)

## เจตนา

ใบ PO ที่ Approved แล้วเปลี่ยนเป็น Sent/Printed (`sent_or_print`) ได้โดยคนที่ไม่ควรมีสิทธิ์
ต้องการให้เฉพาะ role ที่ได้รับสิทธิ์เท่านั้นที่ "ส่ง PO ถึงผู้ขาย" ได้

## สภาพปัจจุบัน (ต้นเหตุ)

- `POST /api/:bu/purchase-orders/:id/send-email` และ `POST .../:id/mark-sent` มีแค่
  `AppIdGuard` — **ไม่มี `@Permission`** ผู้ใช้ทุกคนใน BU เรียกได้
- ส่งอีเมลใบ `approved` → backend เปลี่ยนเป็น `sent_or_print` อัตโนมัติ (`markPoAsSent`)
- FE โชว์ปุ่ม Send email ตามสถานะอย่างเดียว (`SEND_EMAIL_STATUSES` ใน `po-header.tsx`)
- `mark-sent` มีใน backend (approved เท่านั้น + เขียน activity) แต่ FE ไม่เคยเรียก
- Print ไม่เปลี่ยนสถานะ — ใบที่พิมพ์ยื่นเองค้างที่ Approved
- PO มีสิทธิ์แค่ `view`/`create` และอยู่ใน `WORKFLOW_GATED_RESOURCES`

## Approaches

1. **สิทธิ์ใหม่ผูก role** (`procurement.purchase_order.send`) ติ๊กให้ role ใน backstage — **เลือก**
   ตรงกับที่ผู้ใช้ต้องการ ("permission role") admin ปรับเองราย BU
2. ผูกกับคนในเอกสาร (ผู้สร้าง / buyer / ผู้อนุมัติขั้นสุดท้าย) — ตัดทิ้ง: ไม่ยืดหยุ่น
   กรณีมีฝ่ายเฉพาะทำหน้าที่ส่ง PO

## Design

### Backend (carmen-turborepo-backend)

- `packages/prisma-shared-schema-backstage/prisma/seed.permission.data.ts`: เพิ่ม
  `{ resource: 'procurement.purchase_order', action: 'send', description: 'Send purchase order to vendor (email / mark as sent)' }`
- `permission.route-map.ts`: map endpoint ทั้งสองเป็น action `send` และให้ action นี้ผ่าน
  แม้ resource อยู่ใน `WORKFLOW_GATED_RESOURCES` (ปรับ coverage checker ถ้าจำเป็น)
- `purchase-orders.controller.ts`: ใส่ `@Permission({ 'procurement.purchase_order': ['send'] })`
  ให้ `send-email` และ `mark-sent` → ไม่มีสิทธิ์ = 403
- ไม่แตะ logic สถานะใน micro-business (ใช้ของเดิม)

### Frontend (repo นี้)

- `constant/permissions.ts`: `purchase_order` = `{ view, send }`
- `po-header.tsx`: ปุ่ม Send email แสดงเมื่อสถานะเข้าเงื่อนไข **และ** `useCan()` มี `send`
- ปุ่มใหม่ **Mark as sent** (inline ในแถบ ไม่ยุบเข้าเมนู): ใบ `approved` + มีสิทธิ์ `send`
  → confirm dialog → `POST mark-sent` → invalidate PO detail/list + toast
  เพิ่ม endpoint ใน `constant/api-endpoints.ts`, hook ใน `routes/procurement/purchase-order/`,
  ข้อความ i18n ทุกภาษา

## ที่ผู้สร้างตัดสินใจเอง (ผู้ใช้รับทราบแล้ว)

- Print ไม่เปลี่ยนสถานะเอง และไม่ต้องใช้สิทธิ์ `send`
- สิทธิ์ `send` คุมการส่งอีเมลทุกสถานะ (รวม partial/closed/completed ที่ส่งซ้ำ)

## Non-goals

- ย้อนสถานะ Sent → Approved
- สิทธิ์การพิมพ์

## Deploy (ลำดับบังคับ)

1. deploy backend (gateway)
2. รัน seed permission
3. ติ๊ก `procurement.purchase_order.send` ให้ role ที่ต้องการ ทุก BU ใน carmen-backstage
4. deploy FE

ข้ามข้อ 3 = ผู้ใช้ non-admin ส่งอีเมล PO ไม่ได้ทันทีที่ backend ขึ้น
