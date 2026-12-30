# AI GRN OCR License Add-on Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ขายการสแกนใบส่งของ (ขั้น 2 ของ wizard GRN จาก PO) เป็น license add-on `ai.grn_ocr` — gateway ตอบ 403 เมื่อ BU ไม่มีสิทธิ์ และ FE ซ่อนขั้นสแกน

**Architecture:** BE เพิ่มแถว license-only ใน `LICENSE_ROUTE_OVERRIDES` ให้ `good-received-notes/ocr-match` → `ai.grn_ocr` แล้ว regenerate catalog (`LicenseInterceptor` บังคับเอง ไม่แตะ controller/permission) · FE regenerate fixture แล้วให้ `from-po-content.tsx` ตัดขั้น 2 เมื่อ `!isLicensed("ai.grn_ocr")`

**Tech Stack:** NestJS gateway + bun scripts (BE) · React 19 / React Router 7 / Vite (FE)

**Spec:** `docs/superpowers/specs/2026-12-01-grn-ocr-license-design.md`

## Global Constraints

- License key: `ai.grn_ocr` (ใต้ root `ai`) · description `Scan delivery notes with AI to pre-fill GRN received quantities`
- Branch ทั้งสองรีโป: `feature/grn-ocr-license` (FE มีแล้ว; BE สร้างจาก `main`)
- **ข้ามการเขียนเทสต์ใหม่** (preference ผู้ใช้) — แต่ต้องรัน typecheck + เทสต์เดิมที่เกี่ยวข้องให้เขียว
- ห้ามผูก leaf ใน `constant/module-list.ts` กับ `ai.grn_ocr` (หน้า GRN ทั้งหน้าจะล็อก)
- ไฟล์ generated (`license-catalog.generated.ts`, `seed.license-feature.data.ts`, FE `constant/__fixtures__/license-catalog.ts`) ห้ามแก้มือ — รัน generator
- commit message ภาษาไทย · PR ภาษาอังกฤษ

## Review Focus (ตรวจมือ — ไม่มีเทสต์อัตโนมัติตาม preference)

1. `GET/PUT /api/T02/good-received-notes/<uuid>` และ `.../good-received-notes` ยัง resolve เป็น `procurement.goods_received_note` — ocr override ต้องไม่ลามไป path อื่นของ GRN
2. BU ที่ไม่มีสิทธิ์: แถบขั้นตอนเลข **1, 2** (ไม่ใช่ 1, 3), Next จากขั้น 1 ไปเลือก PO, Back จากเลือก PO กลับผู้ขาย
3. `LICENSE_ENFORCEMENT=false` (หรือ license ยังไม่โหลด) → เห็นขั้นสแกนครบ 3 ขั้น (fail-open)
4. permission ของ ocr-match ไม่เปลี่ยน — `check.endpoint-permission-coverage` ต้องผ่านเหมือนเดิม
5. label ใน catalog ออกมาเป็น `GRN OCR` และไม่มีคีย์อื่นใน catalog ที่ label เปลี่ยนเพราะ acronym ใหม่ (`git diff` ของไฟล์ generated ต้องมีแค่แถว `ai.grn_ocr` + route ใหม่)

---

### Task 1: BE — license key + route override (`carmen-turborepo-backend`)

**Files:**
- Modify: `packages/prisma-shared-schema-backstage/prisma/permission.route-map.ts` (`LICENSE_ROUTE_OVERRIDES` ~L274-295, `LICENSE_ONLY_RESOURCES` ~L491-517)
- Modify: `scripts/generate-license-catalog/run.ts:63` (`ACRONYMS`)
- Regenerate: `apps/backend-gateway/src/license/license-catalog.generated.ts`, `packages/prisma-shared-schema-backstage/prisma/seed.license-feature.data.ts`

**Interfaces:**
- Produces: catalog key `ai.grn_ocr` (parent `ai`, label `GRN OCR`) · route key `app:good-received-notes/ocr-match` → `ai.grn_ocr` · ancestors `['ai']`

- [ ] **Step 1:** `cd ../carmen-turborepo-backend && git switch main && git pull && git switch -c feature/grn-ocr-license`
- [ ] **Step 2:** `LICENSE_ROUTE_OVERRIDES` เพิ่มท้าย map พร้อมคอมเมนต์ไทยสั้น ๆ (ขายแยกเป็น add-on, path อื่นของ GRN ยังเป็น `procurement.goods_received_note` เพราะ resolver ลองคีย์สองชั้นก่อน):
  `'app:good-received-notes/ocr-match': 'ai.grn_ocr',`
- [ ] **Step 3:** `LICENSE_ONLY_RESOURCES` เพิ่มต่อจาก `ai.mcp`:
  `['ai.grn_ocr', 'Scan delivery notes with AI to pre-fill GRN received quantities'],`
- [ ] **Step 4:** `ACRONYMS` เพิ่ม `'grn'`, `'ocr'`
- [ ] **Step 5:** `bun run generate:license-catalog` แล้ว `git diff --stat` + `git diff` ไฟล์ generated — ต้องเห็นแค่: แถว feature `ai.grn_ocr` (label `GRN OCR`, parent `ai`), route `"app:good-received-notes/ocr-match": "ai.grn_ocr"`, ancestors `"ai.grn_ocr": ["ai"]` (Review Focus 5)
- [ ] **Step 6:** ตรวจ resolver ด้วย one-off (ไม่ commit):
  `cd apps/backend-gateway && bun -e "import {resolveRouteFeature as r} from './src/license/license-route-resolver'; console.log(r('/api/T02/good-received-notes/ocr-match'), r('/api/T02/good-received-notes/7c9e-uuid'), r('/api/T02/good-received-notes'))"`
  Expected: `{feature:'ai.grn_ocr',ancestors:['ai']}` แล้วสองตัวหลังเป็น `procurement.goods_received_note` (Review Focus 1)
- [ ] **Step 7:** รัน `bun run audit:license-catalog` (ถ้าต้องต่อ DB ไม่ได้ ให้รายงาน) · `bun packages/prisma-shared-schema-backstage/prisma/check.endpoint-permission-coverage.ts` ต้องผ่าน (Review Focus 4) · `cd apps/backend-gateway && bun run check-types && bunx jest src/license` เขียว
- [ ] **Step 8:** commit: `feat(license): แยกสแกนใบส่งของ GRN ด้วย AI เป็น license ai.grn_ocr`

### Task 2: FE — fixture + ซ่อนขั้นสแกน (`carmen-frontend`)

**Files:**
- Regenerate: `constant/__fixtures__/license-catalog.ts`
- Modify: `routes/procurement/goods-receive-note/from-po/from-po-content.tsx`

**Interfaces:**
- Consumes: key `ai.grn_ocr` จาก Task 1 · `useLicense()` จาก `@/hooks/use-license` (`isLicensed(featureKey: string): boolean`)

- [ ] **Step 1:** `BACKEND_REPO=../carmen-turborepo-backend bun run gen:license-fixture` (BE ต้องอยู่บน branch ของ Task 1) → `git diff` เห็นแค่ `ai.grn_ocr` เพิ่ม
- [ ] **Step 2:** ใน `FromPoContent`:
  - `const { isLicensed } = useLicense(); const canScan = isLicensed("ai.grn_ocr");` + คอมเมนต์ว่าเป็น add-on, gateway บังคับจริง
  - `const visibleSteps = canScan ? STEPS : STEPS.filter((s) => s.step !== 2);` แล้ว map `visibleSteps` แทน `STEPS`
  - `StepperIndicator` แสดง `{i + 1}` (ลำดับที่เห็น) แทน `{s}`
  - ไม่ render `<StepperContent value={2}>` เมื่อ `!canScan`
  - ปุ่ม Next ขั้น 1: `setStep(canScan ? 2 : 3)`
  - ปุ่ม Back: `setStep(step === 3 && !canScan ? 1 : ((step - 1) as Step))`
  - `handleStepChange`: ถ้า `!canScan && value === 2` → return
  - แก้ JSDoc "หน้าเต็ม 3 ขั้น" ให้บอกว่าขั้นสแกนมีเฉพาะ BU ที่มี license `ai.grn_ocr`
  - `type Step`/`LAST_STEP` คงเดิม
- [ ] **Step 3:** `bun run typecheck` · `bun run lint` (ไฟล์ที่แตะ) · `bun test:run constant routes/procurement/goods-receive-note` เขียว
- [ ] **Step 4:** ตรวจมือในเบราว์เซอร์ (`bun dev`, BU T02): ตอนนี้ยังไม่มี BU ไหนได้ `ai.grn_ocr` → ต้องเห็น 2 ขั้น (Review Focus 2) · สลับ `LICENSE_ENFORCEMENT` ใน `public/config.local.json` เป็น `false` ชั่วคราว → เห็น 3 ขั้น แล้ว**คืนค่า** (Review Focus 3)
- [ ] **Step 5:** commit: `feat(grn): ซ่อนขั้นสแกนใบส่งของเมื่อ BU ไม่มี license ai.grn_ocr`

### Task 3: PR + ลำดับ deploy

- [ ] **Step 1:** `trail check` ทั้งสองรีโป แล้วเปิด PR (อังกฤษ) BE ก่อน FE · body ของทั้งคู่ใส่ลำดับ deploy:
  1. deploy BE gateway → 2. `db:seed.license-feature` → 3. assign `ai` + `ai.grn_ocr` ให้ BU ที่ซื้อที่ carmen-backstage (dev: กลุ่ม FULL/TEST) → 4. deploy FE ทันที
- [ ] **Step 2:** merge / deploy **รอผู้ใช้สั่ง** — ไม่ทำเอง
