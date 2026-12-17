# Asset Register shortcuts (gap ข้อ 8)

**Goal:** ทางลัด 3 จุดจากหน้า Register ตาม FRD โดยไม่แก้ backend (ใช้ API เดิมทั้งหมด ไม่มี api_name ใหม่)

**Approaches:** Pre-Asset แบบดึงบรรทัด Pre-Register มาเติมฟอร์ม Register ใหม่ ตัดออก —
ซ้ำกับ dialog ลงทะเบียนในหน้า Pre-Register ที่มีอยู่แล้ว เหลือปุ่มพาไปหน้า Pre-Register (user ok 17 ธ.ค.)

## Task 1: ปุ่ม Disposal บนหน้าใบ Register

- `asset-register-detail.route.tsx`: ปุ่ม outline "Disposal" (ไอคอน `Trash2`/`PackageMinus`) ใน toolbar
  เงื่อนไข: `!isNew && !editing && canWrite && can(asset.create) && form.status === "posted"` และมีชิ้น `status !== "disposed"`
  → `navigate(`${ASSET_DISPOSAL_PATH}/new?register=${document.id}`)`
- `asset-disposal-detail.route.tsx`: ใบใหม่อ่าน `?register=` แล้วใส่ `registerId` ใน initial form
  (picker เลือกชิ้นให้เองถ้าเหลือชิ้นเดียว — มีอยู่แล้ว)

## Task 2: ปุ่ม Pre-Asset บนหัว list Register

- `asset-register-list.route.tsx`: `extraActions` ของ `DocumentListActions` = ปุ่ม outline ลิงก์ไป `ASSET_PRE_REGISTER_PATH`

## Task 3: ปุ่มผูกกลุ่มในแท็บ Group

- `asset-register-group-tab.tsx`: รับ `canAssign`; ปุ่ม "ผูกกลุ่ม" เปิด dialog
  - เลือกกลุ่ม (`LookupCombobox` + `useAssetGroups`, filter `status|string:active`)
  - ติ๊กชิ้นได้เฉพาะ `asset_group == null && status !== "disposed"` (backend 409 `ASSET_GROUP_MEMBER_CONFLICT` ถ้าอยู่กลุ่มอื่น)
  - บันทึกด้วย `useAddAssetGroupMembers` แล้ว invalidate query ของ register ด้วย (แท็บอ่าน `units` จาก detail)
- เงื่อนไขปุ่ม: `canWrite && can(asset.update)` และมีชิ้นที่ผูกได้

## Checks

i18n en+th ทุกคีย์ใหม่ (ไม่มี `{{}}`/`<word>`) · `bun run typecheck` · eslint ไฟล์ที่แตะ · ตรวจในเบราว์เซอร์ T02 · ไม่เขียนเทสต์ใหม่
