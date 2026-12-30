# Asset attachments + Activity Implementation Plan

> **For agentic workers:** Steps use checkbox (`- [ ]`) syntax. Per user preference: no new test files; run typecheck + lint + existing suites.

**Goal:** แนบไฟล์ในใบ Disposal (บันทึกทันที ทุกสถานะยกเว้น void) และหน้า Group (ไปกับ Save) + ปุ่ม Activity บน Disposal/Group/Register

**Spec:** `docs/superpowers/specs/2026-12-17-asset-attachments-activity-design.md`

**Branches:** `feature/asset-attachments-activity` ทั้ง carmen-turborepo-backend และ carmen-frontend

## Global Constraints

- Commit message ภาษาไทย, PR ภาษาอังกฤษ, merge ด้วย merge commit
- ห้ามรัน migration (ไม่มีอยู่แล้ว) · ไม่สร้างไฟล์ test ใหม่
- api_name ใหม่: `asset-disposal.syncAttachments` · rpc: `asset-disposal.sync-attachments`

## Review Focus

1. กด Save ใบ draft หลังแนบไฟล์ผ่าน endpoint ใหม่ → ไฟล์ต้องยังอยู่ (บั๊กเดิม `data.attachments ?? []`)
2. แนบไฟล์ระหว่างฟอร์ม draft เปิดค้าง แล้วกด Save → ไม่ชน doc_version
3. ใบ void → PUT ตอบ 409, FE ปิดปุ่มแนบ
4. ลบไฟล์ → กลายเป็น tombstone ไม่หายจาก JSON (DeletedAttachmentChip แสดงได้)
5. Activity entity name ต้องตรงชื่อ Prisma model จริง (`tb_asset_register` ฯลฯ) ไม่งั้นบันทึกไม่ลง

---

### Task 1 (BE): บั๊ก merge + rpc sync-attachments

**Files:** `apps/micro-business/src/asset/asset-disposal/{asset-disposal.service.ts,asset-disposal.controller.ts}`, `packages/rpc-contract` (contract ของ AssetDisposal — แก้มือ ห้ามรัน generator ที่เขียนไฟล์อื่น)

- [ ] buildRow: `data.attachments === undefined` → ใช้ `existing.attachments` (ไม่ merge)
- [ ] `syncAttachments(id: string, data: { attachments: unknown[] }): Promise<Result<{ attachments: unknown }>>` — ไม่พบ → `ASSET_DISPOSAL_NOT_FOUND`(หรือ catalog ที่ใช้ใน findOne), `doc_status === void` → `ASSET_DISPOSAL_IMMUTABLE`; เขียน `mergeAttachmentArray(existing.attachments, data.attachments)` + updated_at/updated_by_id; **ไม่แตะ doc_version**; คืน projection tombstone
- [ ] controller `@MessagePattern(AssetDisposal.syncAttachments.pattern)` → `service.syncAttachments(payload.id, payload.data)`
- [ ] `bun run check-types` ใน micro-business + build rpc-contract ผ่าน

### Task 2 (BE): gateway endpoint

**Files:** `apps/backend-gateway/src/application/asset-disposal/*`

- [ ] `PUT /api/:bu/asset-disposal/:id/attachments` body `{ attachments }` ใช้ zod schema attachments เดียวกับ update request · `AppIdGuard('asset-disposal.syncAttachments')` · `@Permission({[ASSET_RESOURCE]:['update']})` · swagger ครบ · คืน `{ data: { attachments } }`
- [ ] regenerate app API catalog ตามที่รีโปทำ (เหมือน PR #1185) · check-types gateway ผ่าน

### Task 3 (BE): activity registry

**Files:** `apps/micro-business/src/common/activity/activity-registry.ts`

- [ ] เพิ่มใน `DOCUMENT_ENTITIES` (หรือ FLAT ตามที่ snapshot แถวหัวเหมาะ — ไม่มีลูกใน SNAPSHOT_INCLUDES):
  - `tb_asset_disposal`: create(CREATED_ID), update, sync-attachments→update, submit, approve, review, reject, void, delete
  - `tb_asset_group`: create, update, delete, add-members→update, remove-member→update
  - asset-register: ชื่อ model จริงจาก schema; mutation ทั้งหมดของ `asset-register.*` ที่เป็นการเขียน (create/update/delete/submit/approve/review/reject/void/transfer/copy/sync-photos ตามที่มีจริง)
- [ ] ตรวจว่า action ที่ใช้อยู่ใน AuditAction enum · spec ที่มีอยู่ของ registry ผ่าน · eslint/prettier · commit + push + เปิด PR

### Task 4 (FE): ย้ายแผงไฟล์แนบเป็นของกลาง accounting

- [ ] `git mv` `accounts-payable/shared/{use-ap-attachments.ts,ap-attachments.tsx,ap-attachments.test.tsx}` → `routes/accounting/shared/{use-staged-attachments.ts,attachments-panel.tsx,attachments-panel.test.tsx}` · rename `useStagedAttachments`, `AttachmentsPanel` · อัปเดตผู้เรียก AP (invoice, payment) · i18n namespace คงเดิม

### Task 5 (FE): Disposal attachments + Activity

- [ ] `useSyncAssetDisposalAttachments()` ใน `use-asset-disposal.ts` PUT JSON `${list}/${id}/attachments` invalidate query
- [ ] `asset-disposal-attachments.tsx`: แสดง/ดาวน์โหลด/ลบ/เพิ่ม (upload `documents/upload` → PUT ลิสต์เต็ม) · policy จาก `useAttachmentPolicy` · editable = canWrite && update && status !== void · ใบใหม่ "save first"
- [ ] วางใน `asset-disposal-detail.route.tsx` · `FormToolbar activity` เมื่อมี id

### Task 6 (FE): Group attachments + Activity, Register Activity

- [ ] Group: `useStagedAttachments(doc.attachments)` + `AttachmentsPanel` editable ตามโหมด Edit · ตอน Save `await prepare()` ใส่ `attachments` ใน payload · reset ตอน discard
- [ ] Group + Register: `FormToolbar activity`
- [ ] typecheck · eslint · prettier · `bun test:run routes/accounting lib/__tests__/i18n-key-parity.test.ts` · `trail check` · commit + push + PR
