# Asset Register photos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ใบ Register มีรูปหลัก + รูปเพิ่มเติม (≤ 10) แบบหน้า Recipe แก้ได้ทุกสถานะยกเว้น void · list แสดงรูปย่อของรูปหลัก

**Architecture:** ตาราง `tb_asset_register_photo` · micro-business RPC `asset-register.sync-photos` (full-sync ตาม manifest) และส่ง `photos` / `primary_photo` (มี file_token) ใน findOne / findAll · gateway `PUT /api/:bu/asset-register/:id/photos` (multipart `gallery` + `images`) อัปโหลด, sync, ลบไฟล์ที่หลุด และแปลง token → presigned url · FE แกลเลอรีบันทึกทันทีทุกการกระทำ

**Tech Stack:** Prisma migration + NestJS + rpc-contract · React + TanStack Query

**Spec:** `docs/superpowers/specs/2026-12-17-asset-register-photo-design.md`

## Global Constraints

- ≤ 10 รูปต่อใบ · jpeg / png / webp ≤ 2 MB ต่อรูป · มีรูป = ต้องมีรูปหลักพอดี 1 รูป (ไม่ระบุ = รูปแรก)
- api_name `asset-register.syncPhotos` · `@Permission({ [ASSET_RESOURCE]: ['update'] })`
- ไม่ส่ง `file_token` ออกนอก gateway · ไม่ bump `doc_version` ของใบ · ไม่แตะ workflow
- ใบ void / ลบแล้ว → error จาก catalog ที่มีอยู่ (ASSET_REGISTER_IMMUTABLE / NOT_FOUND)
- ตามความต้องการของผู้ใช้: ไม่เขียน test ใหม่ · typecheck + lint · ตรวจด้วย curl/เบราว์เซอร์
- commit ภาษาไทย · PR ภาษาอังกฤษ · merge ด้วย `--merge`

## Review Focus

- sync ล้ม → ลบไฟล์ที่เพิ่งอัปโหลดเท่านั้น ไม่ลบไฟล์เดิม · sync สำเร็จ → ลบไฟล์ของรูปที่หลุดจาก manifest (best-effort)
- manifest อ้าง `id` ของรูปที่ไม่ใช่ของใบนี้ → ปฏิเสธ (กันข้ามใบ/ข้าม tenant)
- presign ล้มหรือช้าใน list → `primary_photo: null` แถวนั้น ไม่ใช่ทั้ง list 500
- FE กดหลายครั้งติดกัน (เพิ่มรูประหว่าง sync ก่อนหน้ายังไม่จบ) → ปิดปุ่มระหว่าง pending
- รูปย่อ / placeholder อ่านออกทั้งธีมสว่างและมืด

---

### Task 1: Backend (carmen-turborepo-backend, branch `feature/asset-register-photo`)

**Files:**
- Create: `packages/prisma-shared-schema-tenant/prisma/migrations/20261217120000_asset_register_photo/migration.sql` + model `tb_asset_register_photo` ใน `schema.prisma` (ตามโครง tb_recipe_image, FK `asset_register_id`)
- Modify: `packages/rpc-contract/src/contracts/asset-register.ts`: `syncPhotos` payload `{ id, items: { id?, file_token?, is_primary, sort_order }[] }` → `{ photos: PhotoRow[], removed_tokens: string[] }`
- Modify: micro-business asset-register controller/service: `syncPhotos` ใน transaction (ตรวจใบ, ตรวจ id ทุกตัวเป็นของใบนี้, soft delete ตัวที่หลุด, upsert ลำดับ/หลัก) · findOne include `photos` (ไม่ลบ, เรียง sort_order) · findAll include รูปหลักเป็น `primary_photo` · serializer
- Modify: gateway asset-register controller/service/swagger: `PUT :id/photos` (`FilesInterceptor('images', 10)`, parse `gallery` ด้วย dto แบบ `recipe-gallery.dto.ts`) · hydrate url ใน findOne/findAll (timeout แบบ AvatarUrlService)
- [ ] implement · `bun run check-types` ใน micro-business, backend-gateway (+ rpc-contract ถ้ามี) · eslint/prettier ไฟล์ที่แก้
- [ ] ไม่รัน migration เอง (shared dev DB) · บอกผู้ใช้
- [ ] commit `feat(asset): รูปหลักและแกลเลอรีของใบ Register` → push → PR

### Task 2: Frontend (carmen-frontend, branch `feature/asset-register-photo`)

**Files:**
- Modify: `routes/accounting/asset/use-asset-register.ts`: types `AssetRegisterPhoto`, `photos?` บน document, `primary_photo?` บน row · `useSyncAssetRegisterPhotos()` (PUT FormData) invalidate document + list
- Create: `routes/accounting/asset/asset-register-photos.tsx`: แกลเลอรี (รูปหลัก + รูปย่อ, เพิ่ม/ลบ/ตั้งหลัก/เลื่อน) บันทึกทันที · ตรวจชนิด/ขนาด/จำนวนด้วย `lib/image-upload.ts` · ใบใหม่แสดงข้อความให้บันทึกก่อน · read-only เมื่อไม่มีสิทธิ์หรือ void
- ตัดสินตอนทำ: ยก `useRecipeGallery` + `RecipeImageGallery` เป็นของกลางใน `components/share` / `hooks` หรือเขียนของ asset เอง — ถ้ายก ต้องเปิดหน้า Recipe ตรวจว่ายังทำงาน
- Modify: `asset-register-detail.route.tsx` วางแกลเลอรี · `asset-register-list.route.tsx` คอลัมน์รูปย่อแรกของตาราง
- Modify: `messages/en.json`, `messages/th.json`
- [ ] implement · `bun run typecheck` + eslint ไฟล์ที่แก้
- [ ] ตรวจเบราว์เซอร์: ก่อน migrate ตรวจได้แค่สถานะไม่มีรูป
- [ ] commit `feat(asset): แกลเลอรีรูปในหน้า Register และรูปย่อใน list` (รวม spec + plan) → PR
