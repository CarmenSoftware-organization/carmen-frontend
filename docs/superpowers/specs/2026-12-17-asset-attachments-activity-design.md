# Asset: ไฟล์แนบ + Activity ในใบ Disposal และหน้า Group (design สั้น)

ข้อ 3 ของ [gap review UI](https://claude.ai/artifact/DqjCsbfZQ7KFj1LYkBp282)

## เจตนา

FRD มีปุ่ม Attachment และ Activity Log บนใบ Disposal และหน้า Group แต่ของเรายังไม่มีทั้งสองอย่าง
ผู้ใช้ต้องแนบหลักฐานการจำหน่าย (ใบเสนอราคา ใบเสร็จจากผู้ซื้อ รูปซาก) ได้แม้เอกสารบางชิ้นมาหลังใบอนุมัติแล้ว
และต้องดูได้ว่าใครทำอะไรกับใบ/กลุ่มเมื่อไร

## เป้าหมาย / ไม่ใช่เป้าหมาย

- ใบ Disposal: แนบ/ลบไฟล์ได้**ทุกสถานะยกเว้น void** บันทึกทันที ไม่ผูกปุ่ม Save (ผู้ใช้เลือก 2026-12-17)
- หน้า Group: แนบ/ลบไฟล์ในโหมด Edit แล้วบันทึกไปกับปุ่ม Save (API รับอยู่แล้ว)
- ปุ่ม Activity บนหัวของ Disposal, Group และ Register (Register เพิ่มเพราะทะเบียนเดียวกัน แก้ไม่กี่บรรทัด)
- ไม่ใช่เป้าหมาย: Print Form (ข้อ 4), ไฟล์แนบของ Register, ปุ่ม Activity ในเมนูแถวของ list

## Approaches

- **A แนบตอน draft ไปกับ Save** (แบบ AP Invoice): ไม่แตะ API แต่ใบที่ส่งแล้วเพิ่มหลักฐานไม่ได้ — ผู้ใช้ไม่เลือก
- **B endpoint แยก บันทึกทันที** (แบบรูป Register): เพิ่มได้ทุกสถานะ ต้องมี api_name ใหม่ — **เลือก**

## ที่ตัดสินแล้ว

### Backend

- **แก้บั๊กที่มีอยู่:** `asset-disposal.service` ตอน update ถือ `data.attachments` ที่ไม่ส่งมาเป็น `[]`
  แล้ว merge ทำให้ไฟล์ที่มีอยู่หายทั้งหมด → ไม่ส่งมา = เก็บของเดิม
- rpc `asset-disposal.sync-attachments` payload `{ id, data: { attachments } }` เป็นลิสต์เต็ม
  (ของเดิมที่ยังเก็บ + ใหม่ที่มี `fileToken` แล้ว) merge ด้วย `mergeAttachmentArray` (ที่หายไปกลายเป็น tombstone)
  - void → `ASSET_DISPOSAL_IMMUTABLE` 409; ไม่พบ → 404
  - **ไม่เพิ่ม `doc_version`** เพื่อไม่ให้ฟอร์ม draft ที่เปิดค้างชน conflict ตอนกด Save
  - คืน `{ attachments }` (projection tombstone เหมือน findOne)
- gateway `PUT /api/:bu/asset-disposal/:id/attachments` body JSON `{ attachments }` schema เดียวกับ update
  · `AppIdGuard('asset-disposal.syncAttachments')` · สิทธิ์ `accounting.asset.update`
- ทะเบียน activity (`activity-registry.ts`) เพิ่ม 3 entity แบบเก็บแค่แถวหัว:
  - `tb_asset_disposal`: create, update, sync-attachments (update), submit, approve, review, reject, void, delete
  - `tb_asset_group`: create, update, delete, add-members (update), remove-member (update)
  - `tb_asset_register` (ตารางจริงตามชื่อใน schema): คำสั่ง mutation ทั้งหมดที่มีของ asset-register
    รวม sync-photos เป็น update

### Frontend

- ย้าย `useApAttachments` + `ApAttachmentsPanel` จาก `accounts-payable/shared/` ไป `routes/accounting/shared/`
  เปลี่ยนชื่อเป็นกลาง (`useStagedAttachments` / `AttachmentsPanel`) AP ใช้ต่อเหมือนเดิม — Group ใช้ชุดนี้
- Disposal: แผงไฟล์แนบที่บันทึกทันที — อัปโหลดผ่าน `documents/upload` แล้ว PUT ลิสต์เต็ม; ปิดเมื่อ void
  หรือไม่มีสิทธิ์ update; ใบใหม่ที่ยังไม่บันทึกแสดง "บันทึกก่อน"
- `FormToolbar` ส่ง `activity={{ id, label: doc_no/code }}` ทั้ง 3 หน้า (ไม่แสดงตอนใบใหม่)

## Deploy

micro-business + gateway → allowlist `asset-disposal.syncAttachments` → FE (ไม่มี migration)
ปุ่ม Activity ของรายการเก่าจะว่างจนกว่าจะมีการแก้ครั้งถัดไป — ทะเบียนไม่ย้อนหลัง

## ที่เหลือให้ผู้ทำตัดสิน

ตำแหน่งแผงไฟล์แนบในหน้า (ใต้ section หลักตามแบบ AP) · ข้อความ i18n
