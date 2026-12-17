# Asset Disposal asset info Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ใบ Disposal แสดงการ์ด "ทรัพย์สิน" อ่านอย่างเดียว (Asset No., Register, ชื่อ, หมวด, Location, Department, Holder, Serial, Acquire Date, Unit)

**Architecture:** micro-business เติมช่อง `asset_*` แบบแบนจาก `tb_asset` + `tb_asset_register` ลงทั้ง response ของใบและ preview · gateway ส่งผ่าน (แก้ swagger) · FE อ่านจากใบ หรือจาก preview ตอนสร้างใบใหม่

**Tech Stack:** NestJS + Prisma + zod (carmen-turborepo-backend) · React + use-intl (carmen-frontend)

**Spec:** `docs/superpowers/specs/2026-12-17-asset-disposal-asset-info-design.md`

## Global Constraints

- ช่องใหม่ทุกช่อง optional + nullable · FE แสดง "—" เมื่อไม่มีค่า
- Location/Department/Holder = ค่าปัจจุบันของ `tb_asset_register` ไม่ snapshot
- ไม่มี api_name ใหม่ · deploy BE ก่อน FE
- ตามความต้องการของผู้ใช้: ไม่เขียน test ใหม่ · รัน typecheck + lint · ตรวจด้วย curl/เบราว์เซอร์
- commit message ภาษาไทย · PR ภาษาอังกฤษ · merge ด้วย `--merge`

## Review Focus

- `AssetDisposalResponseSchema` (zod) ตัดคีย์ที่ไม่ประกาศ — ลืมเพิ่ม = ช่องหายเงียบ ๆ
- `posting.compute` ของ preview select ฟิลด์ของ register ไม่ครบ → preview ไม่มีค่า
- `acquire_date` เป็น Date — ส่งเป็น ISO และ FE format แบบเดียวกับวันที่อื่นในหน้า
- ใบใหม่ก่อนเลือกทรัพย์สิน: การ์ดต้องไม่ขึ้น (ไม่ใช่ขึ้นเป็น "—" ทั้งการ์ด)
- ลิงก์ Register ต้องใช้ `ASSET_REGISTER_PATH/<id>` ไม่ใช่ code

---

### Task 1: Backend เติมข้อมูลทรัพย์สิน (carmen-turborepo-backend, branch `feature/asset-disposal-asset-info`)

**Files:**
- Modify: `apps/micro-business/src/asset/asset-disposal/interface/asset-disposal.interface.ts` (`ASSET_DISPOSAL_FULL_INCLUDE`: `tb_asset.serial_no` + `tb_asset_register { id, code, acquire_date, holder_name, location_code, location_name, department_code, department_name, unit_name }`)
- Modify: `apps/micro-business/src/asset/asset-disposal/asset-disposal.service.ts` (`toResponse` + `preview` return)
- Modify: `apps/micro-business/src/asset/asset-disposal/dto/asset-disposal.serializer.ts`
- Modify: posting `compute` select ถ้ายังไม่มีฟิลด์ข้างบน
- Modify: `apps/backend-gateway/src/application/asset-disposal/swagger/response.ts`

**Interfaces — Produces** (ทั้งใบและ preview, ทุกตัว `string | null` ยกเว้นที่บอก):
`asset_register_id`, `asset_register_code`, `asset_serial_no`, `asset_acquire_date` (ISO date), `asset_holder_name`, `asset_location_code`, `asset_location_name`, `asset_department_code`, `asset_department_name`, `asset_unit_name` · preview เพิ่ม `asset_name`, `asset_category_code`, `asset_category_name` ด้วย

- [ ] เพิ่ม helper `assetInfo(asset)` ใน service คืน object ข้างบน ใช้ทั้ง `toResponse` และ `preview`
- [ ] เพิ่มคีย์ใน zod schema เป็น `.nullable().optional()` (`asset_acquire_date`: `z.coerce.date().nullable().optional()`)
- [ ] swagger response ของ gateway ทั้ง document และ preview
- [ ] `bun run typecheck` (หรือ `tsc --noEmit`) ของ micro-business และ backend-gateway ผ่าน
- [ ] commit `feat(asset): ใบจำหน่ายส่งข้อมูลทรัพย์สิน (register, สถานที่, แผนก, ผู้ถือครอง, serial)` → push → PR

### Task 2: Frontend การ์ดทรัพย์สิน (carmen-frontend, branch `feature/asset-disposal-asset-info`)

**Files:**
- Modify: `routes/accounting/asset/use-asset-disposal.ts` (เพิ่มคีย์ Task 1 ลง `AssetDisposalDocument` และ `AssetDisposalPreview`)
- Modify: `routes/accounting/asset/asset-disposal-model.ts`: `export function disposalAssetInfo(source: AssetDisposalDocument | AssetDisposalPreview | null | undefined): AssetDisposalAssetInfo | null` (null เมื่อไม่มี `asset_no`)
- Create: `routes/accounting/asset/asset-disposal-asset-info.tsx`: `AssetDisposalAssetInfo({ info }: { info: AssetDisposalAssetInfo })` — `CompactSection` title `t("sections.asset")` + `FieldGrid dense` ของ `SettingField` 10 ช่อง · Register เป็น `Link` ไป `${ASSET_REGISTER_PATH}/${id}` · Location/Department แสดง `code · name`
- Modify: `asset-disposal-detail.route.tsx` วางการ์ดหลังการ์ด Disposal (`sections.document`) ก่อน `sections.accounting` · ใบใหม่ใช้ข้อมูลจาก preview ใบเดิมใช้ document (preview มีค่า → ใช้ preview)
- Modify: `messages/en.json`, `messages/th.json` ใต้ `accounting.assetDisposal`: `sections.asset`, `assetInfo.{assetNo,register,name,category,location,department,holder,serialNo,acquireDate,unit}`

- [ ] implement ตามข้างบน
- [ ] `bun run typecheck` และ `bunx eslint routes/accounting/asset` ผ่าน
- [ ] ตรวจเบราว์เซอร์: ใบ DRAFT-00000001 บน ZB1 (หลัง BE ขึ้น dev) + ใบใหม่หลังเลือกทรัพย์สิน · ทั้งธีมสว่างและมืด
- [ ] commit `feat(asset): การ์ดข้อมูลทรัพย์สินในใบจำหน่าย` (รวม spec + plan) → PR
