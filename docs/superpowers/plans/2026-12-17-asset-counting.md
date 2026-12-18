# Asset Counting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ใบนับทรัพย์สินบนเว็บ (ดึงรายชิ้นตามสถานที่ → บันทึกผลต่อชิ้น → ปิดใบ) และแสดงผลที่แท็บ Counting + Last Count Date ของ Register

**Architecture:** ตารางใหม่ 2 ตัว (`tb_asset_count` หัวใบ, `tb_asset_count_line` หนึ่งบรรทัดต่อชิ้น `tb_asset`) ·
โมดูล micro-business `asset/asset-count` แบบเดียวกับ `asset-group` (ไม่มี workflow) · gateway `api/:bu_code/asset-count`
ใช้ resource สิทธิ์ `accounting.asset` เดิม · FE หน้า list/detail ใหม่ใต้ `/asset/counting` + แท็บใน Register

**Tech Stack:** Prisma (tenant schema) · NestJS micro-business + gateway · `@repo/rpc-contract` · Vite + React Router + TanStack Query

**Spec:** `docs/superpowers/specs/2026-12-17-asset-counting-design.md` (FE repo)

## Global Constraints

- **ไม่เขียนเทสใหม่** (ความต้องการของ user): ข้ามขั้น "write failing test" ทุกขั้น ไม่สร้าง `*.spec.ts`/`*.test.ts` ใหม่ ·
  ยังต้องรัน typecheck + lint และ suite เดิมที่แตะต้องผ่าน (แก้ expectation ใน spec เดิมได้เมื่อจำเป็น)
- ผลนับ 4 ค่าเท่านั้น: `pending` · `matched` · `wrong_location` · `not_found` (ไม่มี "ชำรุด")
- ขอบเขตบังคับคือ **สถานที่** (`asset_location_id`) · หมวด/แผนกเป็นตัวกรองเสริม
- `wrong_location` หลังปิดใบ **แค่รายงาน** — ไม่สร้างใบโอนย้าย ไม่แก้ location/department/holder/status ของ `tb_asset` ไม่ลง JV
- **ไม่เพิ่ม permission key หรือ license key ใหม่** — ใช้ `accounting.asset.view/create/update/void` · menu leaf ใช้ `licenseFeature: "accounting.asset"`
- ชิ้นเดียวอยู่ใน draft หลายใบพร้อมกันได้ — ไม่ล็อกข้ามใบ
- Last Count Date ไม่เก็บบน `tb_asset` — คำนวณจากใบ `completed` ล่าสุด
- ใบ `void` ไม่นับใน Last Count Date และไม่ขึ้นในแท็บ Register
- เลขใบ: draft ถือ `DRAFT-%08d` (`nextDraftNo`) · เลขจริงชนิด running code `ASSET-COUNT` ออกตอน complete
- Commit ภาษาไทย · PR ภาษาอังกฤษ · merge ด้วย `--merge` เท่านั้น · `trail check` ก่อนเปิด PR · ห้าม `git add -A/.`
- i18n: เพิ่มทั้ง `messages/en.json` และ `th.json` · ห้าม `{{}}` หรือ `<คำ>` ในข้อความ · plural ใช้ ICU
- DB dev เป็นของรวม: **ห้ามรัน migration บน dev จนกว่า user อนุมัติ** · ห้ามบันทึกข้อมูลทดสอบลง DB รวมโดยไม่ถาม
- ลำดับ deploy: migration ทุก schema → BE → allowlist `asset-count.*` → FE

## Review Focus

1. **สแกนรหัสที่ไม่ใช่ทรัพย์สินของ BU หรือชิ้นที่ disposed** → ต้องได้ error ชัด (404/422) ไม่เพิ่มบรรทัดเงียบ ๆ
2. **สแกนชิ้นเดิมซ้ำ** → บรรทัดเดิมยังเป็นบรรทัดเดียว ผลไม่เปลี่ยนจาก `wrong_location` กลับเป็น `matched` ถ้าชิ้นนั้นถูกเพิ่มเข้ามาจากการสแกน
3. **"ดึงรายการใหม่" บนใบที่บันทึกผลไปแล้ว** → เติมเฉพาะชิ้นใหม่ ไม่ลบ/ไม่รีเซ็ตบรรทัดที่มีผลแล้ว
4. **complete ที่ยังมี pending / wrong_location ที่ไม่มี verified location / แก้ใบที่ completed** → 422 ทุกกรณี
5. **ชิ้นที่ถูกจำหน่ายหลังปิดใบนับ** → แท็บ Counting ของ Register ยังแสดงประวัติเดิม

ทุกข้อตรวจด้วย curl ใน Task 4 (แทนเทส ตามข้อตกลงของ user)

---

## Repo & branch

- BE: `carmen-turborepo-backend` — สร้าง worktree `worktrees/asset-count` จาก `origin/main` (`c844a0aaf`) branch `feature/asset-counting`
  (checkout หลักค้าง detached อยู่ — อย่าทำงานในนั้น)
- FE: `carmen-frontend` branch `feature/asset-counting` (มี commit spec `c207ea76` แล้ว) · อย่า commit `package.json`/`bun.lock`/`.trail/learnings/2026-12-17-checkbox-tablelayout-thammanoon.md` ที่ค้างอยู่

---

### Task 1: Schema, migration, running code `ASSET-COUNT`

**Files:**
- Modify: `packages/prisma-shared-schema-tenant/prisma/schema.prisma` (ต่อท้ายกลุ่ม model asset; relation ย้อนกลับบน `tb_asset`, `tb_asset_location`, `tb_asset_category`, `tb_asset_department`)
- Create: `packages/prisma-shared-schema-tenant/prisma/migrations/20261217200000_asset_count/migration.sql`
- Modify: `apps/micro-business/src/master/running-code/const/running-code.const.ts` (ต่อจาก `'ASSET-DISPOSAL'`)
- Modify: `packages/prisma-shared-schema-tenant/src/seed-data/running-code.ts`
- Modify: `apps/micro-business/src/asset/asset.running-code.ts` (เพิ่ม `ASSET_COUNT_RUNNING_CODE_TYPE = 'ASSET-COUNT'`)

**Interfaces — Produces:**
- `enum enum_asset_count_status { draft completed void }`
- `enum enum_asset_count_result { pending matched wrong_location not_found }`
- `model tb_asset_count`: `doc_version Int @default(0)`, `id uuid`, `doc_no VarChar(30) @unique(map: "assetcount_doc_no_u")`,
  `count_date Date`, `audit_cycle VarChar?`, `asset_location_id Uuid` (FK), `asset_category_id Uuid?` (FK), `asset_department_id Uuid?` (FK),
  `status enum_asset_count_status @default(draft)`, `remark VarChar?`, `void_reason VarChar?`, `completed_at Timestamptz?`, `completed_by_id Uuid?`,
  `attachments Json? @default("[]")`, `info Json? @default("{}")`, audit 6 คอลัมน์มาตรฐาน · index `assetcount_location_idx`, `assetcount_status_date_idx(status, count_date)`
- `model tb_asset_count_line`: `id`, `asset_count_id Uuid` (FK, `onDelete: Cascade`), `asset_id Uuid` (FK `tb_asset`),
  `expected_location_id Uuid?`, `expected_location_name VarChar?`, `result enum_asset_count_result @default(pending)`,
  `verified_location_id Uuid?`, `verified_location_name VarChar?`, `note VarChar?`, `added_by_scan Boolean @default(false)`,
  `counted_at Timestamptz?`, `counted_by_id Uuid?`, `created_at`, `updated_at` ·
  `@@unique([asset_count_id, asset_id], map: "assetcountline_count_asset_u")` · `@@index([asset_id], map: "assetcountline_asset_idx")`
- Running code preset `'ASSET-COUNT': { config: { A: 'CNT', B: "date('yyMM')", C: "running(4, '0')", format: '{A}{B}{C}' } }` (→ `CNT26120001`)

- [ ] **Step 1:** สร้าง worktree + branch ตามหัวข้อ Repo & branch
- [ ] **Step 2:** แก้ schema ตาม Interfaces แล้วเขียน migration SQL มือ (แบบ `20261216170000_asset_group`: หัวคอมเมนต์ไทยบอกว่าเพิ่มอย่างเดียว + วิธี rollback) — ต้องตรงกับ schema
- [ ] **Step 3:** ตรวจว่า migration ตรงกับ schema
  Run: `cd packages/prisma-shared-schema-tenant && bunx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url "$SHADOW_URL" --script` (ถ้าไม่มี shadow DB ให้ `bunx prisma validate` + `bunx prisma generate` แล้วอ่าน SQL เทียบเอง)
  Expected: diff ว่าง (หรือ validate/generate ผ่าน)
- [ ] **Step 4:** เพิ่ม preset + seed-data + const type · รัน `bun run --cwd apps/micro-business test -- running-code.seed-set` → PASS (spec เดิมเทียบ seed กับ preset อยู่แล้ว)
- [ ] **Step 5:** build prisma package (`bun run --cwd packages/prisma-shared-schema-tenant build`) แล้ว commit: `feat(asset): ตารางใบนับทรัพย์สิน + running code ASSET-COUNT`

### Task 2: micro-business `asset/asset-count`

**Files:**
- Create: `apps/micro-business/src/asset/asset-count/{asset-count.module.ts, asset-count.controller.ts, asset-count.service.ts, asset-count.logic.ts, interface/asset-count.interface.ts, dto/asset-count.serializer.ts}`
- Modify: `apps/micro-business/src/app.module.ts` (import `AssetCountModule` ถัดจาก `AssetGroupModule`)
- Modify: `apps/micro-business/src/common/activity/activity-registry.ts`, `apps/micro-business/src/common/activity/entity-snapshot.ts` (`tb_asset_count: {}`)
- Generated: `packages/rpc-contract/src/contracts/asset-count.ts` + export ใน `contracts/index.ts` (ผ่าน `bun run gen:rpc-contract` — ทำ 3 ขั้นตามหัวไฟล์ contract)

**Interfaces — Produces (RPC `asset-count.*`, service `micro-business`):**

| handler | payload | ทำอะไร |
|---|---|---|
| `findAll` | paginate · filter `status`, `asset_location_id`, `count_date` · search `doc_no`/`audit_cycle` | แถว + `summary` ต่อใบ `{ line_count, matched, wrong_location, not_found, pending }` · ซอง summary KPI `{ total_counts, draft, completed, not_found }` |
| `findOne` | `id` | หัวใบ + `lines[]` ทั้งหมด (join `asset_no`, `name`, `unit_no`, `asset_register_id`, register code) + `summary` |
| `findByRegister` | `asset_register_id` | บรรทัดของใบ `completed` เท่านั้นของทุกชิ้นใน register เรียง `count_date desc` : `{ asset_count_id, doc_no, count_date, audit_cycle, asset_id, asset_no, unit_no, result, verified_location_name ?? expected_location_name, note, counted_by_name }` + `last_count_date` (ค่าแรกหรือ null) |
| `create` | `{ count_date, audit_cycle?, asset_location_id, asset_category_id?, asset_department_id?, remark? }` | ออก `DRAFT-` (`nextDraftNo(tx, 'asset_count_running_no', user)`) + ดึงบรรทัด (`collectScopeAssets`) |
| `update` | `id`, `{ doc_version, count_date?, audit_cycle?, remark? }` | draft เท่านั้น · ขอบเขตแก้ไม่ได้หลังสร้าง |
| `refreshLines` | `id`, `{ doc_version }` | เติมชิ้นในขอบเขตที่ยังไม่มีบรรทัด · ไม่ลบบรรทัดใด · คืน `{ added }` |
| `setResults` | `id`, `{ doc_version, lines: [{ line_id, result, verified_location_id?, note? }] }` | ตรวจด้วย `validateLineResult` · ตั้ง `counted_at/by` (ตั้งกลับ null เมื่อ `pending`) · snapshot ชื่อ verified location |
| `scan` | `id`, `{ asset_no }` | `resolveScan` ตามตารางด้านล่าง · คืนบรรทัดที่เปลี่ยน + `outcome: 'matched' \| 'already_counted' \| 'added_wrong_location'` |
| `complete` | `id`, `{ doc_version }` | ไม่มี pending (422 `ASSET_COUNT_HAS_PENDING`) · ออกเลข `ASSET-COUNT` ใน transaction ด้วย `count_date` · `status=completed` |
| `void` | `id`, `{ doc_version, reason }` | ได้ทั้ง draft และ completed · reason บังคับ |
| `syncAttachments` | `id`, `{ attachments }` | แบบ `asset-group` (`mergeAttachmentArray`) ทุกสถานะยกเว้น void |

**`asset-count.logic.ts` (pure, ไม่มี I/O):**
- `validateLineResult(input: { result; verified_location_id? }): string | null` — คืน error code: `wrong_location` ไม่มี verified → `ASSET_COUNT_VERIFIED_LOCATION_REQUIRED`; ผลอื่นที่ส่ง verified มา → ล้างทิ้ง (คืน null, service ไม่บันทึก)
- `resolveScan(line: ICountLine | undefined, asset: { id; status; asset_location_id } | null, countLocationId): ScanAction` —
  ไม่พบ asset → `NOT_FOUND` (404 `ASSET_COUNT_SCAN_UNKNOWN`) · asset disposed → `REJECT` (422 `ASSET_COUNT_SCAN_DISPOSED`) ·
  มีบรรทัดและ `result==='pending'` → `MARK_MATCHED` · มีบรรทัดแล้วผลอื่น → `NOOP` (`already_counted`) ·
  ไม่มีบรรทัด → `ADD_WRONG_LOCATION` (verified = สถานที่ของใบ, `added_by_scan=true`)
- `summarizeLines(lines): { line_count; pending; matched; wrong_location; not_found }`

**กติกาทั่วไป:**
- ทุก write ใช้ `runAtomic` + ตรวจ `doc_version` (409 แบบโมดูลอื่น) + ใบที่ไม่ใช่ draft แก้ไม่ได้ (422 `ASSET_COUNT_NOT_DRAFT`) ยกเว้น `void`/`syncAttachments`
- `collectScopeAssets`: `tb_asset` ที่ `deleted_at null`, `status != disposed`, `asset_location_id = scope` (+ category/department ถ้ามี) · snapshot `expected_location_id/name` จาก `asset_location_id` + `location_name`
- error code ใหม่ทั้งหมดเพิ่มใน `@repo/error-catalog` (ไทย + อังกฤษ) ตามแบบ code ของ asset-group
- Activity registry: `tb_asset_count` — `create→create`, `update|refresh-lines|set-results|scan|sync-attachments→update`, `complete→update`, `void→void`

- [ ] **Step 1:** เขียน interface + logic + serializer
- [ ] **Step 2:** เขียน controller ด้วย `@MessagePattern({ cmd, service })` literal ชั่วคราว → `bun run gen:rpc-contract` → แทนด้วย `AssetCount.<x>.pattern`
- [ ] **Step 3:** service + module + app.module + activity registry + snapshot + error catalog
- [ ] **Step 4:** Run: `bun run --cwd apps/micro-business typecheck && bun run --cwd apps/micro-business lint && bun run --cwd apps/micro-business test -- activity asset running-code` → ผ่าน (suite activity-registry เดิมอาจตรวจว่าทุก pattern มีจริง — ต้องเขียว)
- [ ] **Step 5:** Commit: `feat(asset): โมดูลใบนับทรัพย์สินฝั่ง micro-business`

### Task 3: Gateway `api/:bu_code/asset-count`

**Files:**
- Create: `apps/backend-gateway/src/application/asset-count/{asset-count.module.ts, asset-count.controller.ts, asset-count.service.ts, swagger/request.ts, swagger/response.ts}`
- Modify: `apps/backend-gateway/src/application/route-application.ts`
- Regenerate: `apps/backend-gateway/src/backstage/applications/app-api-catalog.generated.ts` (`bun run scripts/generate-app-api-catalog/run.ts`)

**Interfaces — Produces (resource `accounting.asset`, `AppIdGuard` api_name ในวงเล็บ):**

| method + path | สิทธิ์ | api_name |
|---|---|---|
| `GET /` | view | `asset-count.findAll` |
| `GET /by-register/:asset_register_id` (ประกาศก่อน `/:id`) | view | `asset-count.findByRegister` |
| `GET /:asset_count_id` | view | `asset-count.findOne` |
| `POST /` | create | `asset-count.create` |
| `PUT /:asset_count_id` | update | `asset-count.update` |
| `POST /:asset_count_id/refresh-lines` | update | `asset-count.refreshLines` |
| `PUT /:asset_count_id/results` | update | `asset-count.setResults` |
| `POST /:asset_count_id/scan` | update | `asset-count.scan` |
| `POST /:asset_count_id/complete` | update | `asset-count.complete` |
| `POST /:asset_count_id/void` | void | `asset-count.void` |
| `PUT /:asset_count_id/attachments` | update | `asset-count.syncAttachments` |

- ทุก response DTO ต้องมี `@Serialize`/field ครบทั้ง micro serializer และ gateway response (บั๊ก field หายถ้าใส่ฝั่งเดียว)
- Swagger description สองภาษาแบบ asset-group, `operationId: 'assetCount_<x>'`

- [ ] **Step 1:** เขียนโมดูลตามตาราง · ลงทะเบียนใน route-application · regen catalog
- [ ] **Step 2:** Run: `bun run --cwd apps/backend-gateway typecheck && bun run --cwd apps/backend-gateway lint && bun run audit:app-api-catalog-drift` → ผ่าน, catalog มี `asset-count.*` 11 ตัว
- [ ] **Step 3:** Commit: `feat(asset): endpoint ใบนับทรัพย์สินที่ gateway`

### Task 4: BE verify (หยุดขออนุมัติ)

- [ ] **Step 1:** `trail check` · push branch · เปิด PR (อังกฤษ: what/validated/not verified/deploy order)
- [ ] **Step 2: STOP — ขอ user อนุมัติ migrate dev** (ทุก tenant schema) ก่อนทดสอบ local :4000 ซึ่งชี้ DB dev
- [ ] **Step 3:** หลังอนุมัติ: migrate → รัน BE local → curl Review Focus 1–5 บน T02 (สร้างใบทดสอบ 1 ใบ — ถาม user ก่อนว่าให้ void ทิ้งหรือเก็บไว้)
  Expected: ข้อ 1 → 404/422, ข้อ 2 → `already_counted`, ข้อ 3 → `added` ไม่ลดบรรทัด, ข้อ 4 → 422, ข้อ 5 → `findByRegister` คืนใบ completed

### Task 5: FE data layer

**Files:**
- Modify: `constant/api-endpoints.ts` (`ASSET_COUNT: (buCode) => \`/api/proxy/api/${buCode}/asset-count\``)
- Modify: `routes/accounting/asset/asset-query-keys.ts` (`count: "asset-count"`, `countByRegister: "asset-count-by-register"`)
- Create: `routes/accounting/asset/asset-count-model.ts` — types `AssetCount`, `AssetCountLine`, `AssetCountResult = "pending" | "matched" | "wrong_location" | "not_found"`, `AssetCountStatus = "draft" | "completed" | "void"`, `RegisterCountRow`; `ASSET_COUNT_PATH = "/asset/counting"`; `newAssetCount(today)`; `RESULT_BADGE: Record<AssetCountResult, string>` (ใช้ `bg-[var(--status-*)]` + `text-*-ink`)
- Create: `routes/accounting/asset/use-asset-count.ts` — `useAssetCounts(params)`, `useAssetCount(id)`, `useAssetCountsByRegister(registerId)`, `useCreateAssetCount`, `useUpdateAssetCount`, `useRefreshAssetCountLines`, `useSetAssetCountResults`, `useScanAssetCount`, `useCompleteAssetCount`, `useVoidAssetCount`, `useSyncAssetCountAttachments` — ทุก mutation invalidate `[count]` และ `[countByRegister]`
- Modify: `routes/system-admin/running-code/running-code-labels.ts` (`"ASSET-COUNT": "assetCount"`) + คีย์แปลของ label นั้น

- [ ] **Step 1:** เขียนตามรายการ (แบบ `use-asset-group.ts`)
- [ ] **Step 2:** `bun run typecheck` → ผ่าน · Commit: `feat(asset): data layer ใบนับทรัพย์สิน`

### Task 6: FE list page + menu

**Files:**
- Create: `routes/accounting/asset/asset-count-list.route.tsx` (แบบ `asset-group-list.route.tsx`)
- Modify: `routes/router.tsx` (`counting`, `counting/:id` ถัดจาก `group/:id`), `constant/module-list.ts` (leaf `assetCounting`, path `/asset/counting`, `permission: PERMISSIONS.accounting.asset.view`, `licenseFeature: "accounting.asset"`, icon `ScanLine`), `messages/en.json` + `th.json` (`accounting.assetCount.*` + ชื่อเมนู)

- การ์ด KPI 4 ใบจากซอง summary · คอลัมน์: เลขใบ · วันที่ · รอบ · สถานที่ · จำนวนชิ้น · พบ/ผิดที่/ไม่พบ · สถานะ
- ตัวกรองสถานะ/สถานที่ · ปุ่ม New (สิทธิ์ `asset.create`) · `"use no memo"` ต้อง memo columns/data · วัดความกว้างหัวคอลัมน์ที่ 1366 ไม่ทับ (ใช้ `min-w` แบบ Disposal list ถ้าจำเป็น)

- [ ] **Step 1:** เขียนหน้า + เมนู + router + i18n
- [ ] **Step 2:** `bun run typecheck && bun run lint` → ผ่าน · Commit: `feat(asset): หน้ารายการใบนับทรัพย์สิน`

### Task 7: FE detail page

**Files:**
- Create: `routes/accounting/asset/asset-count-detail.route.tsx`, `asset-count-lines.tsx`, `asset-count-scan-box.tsx`, `asset-count-void-dialog.tsx`
- Reuse: ไฟล์แนบแบบ `asset-disposal-attachments.tsx`, ปุ่ม Activity ผ่าน `openActivity()` (ห้ามถือ sheet เอง)

- หัวใบแบบเอกสารอื่น: new → เลือกสถานที่ (บังคับ) + หมวด/แผนก + วันที่ + รอบ → Save = `create`; draft แก้ได้แค่วันที่/รอบ/หมายเหตุ
- ปุ่ม: Refresh lines · Complete (disabled + tooltip ถ้ายังมี pending) · Void (dialog เหตุผล) — ปุ่มหลักตัวเดียวต่อหน้า (Complete)
- ตารางบรรทัด: asset no · ชื่อ · สถานที่ตามทะเบียน · ผล (select 4 ค่า) · สถานที่ที่พบ (LookupCombobox สถานที่ แสดงเมื่อ `wrong_location`) · หมายเหตุ · ตัวกรองตามผล · เลือกหลายแถว → "Mark matched" · บันทึกทันทีผ่าน `setResults` (ไม่รอปุ่ม Save)
- ช่องสแกน: input autofocus, Enter → `scan` → toast ตาม outcome, ล้างช่อง, คง focus · error 404/422 แสดงข้อความจาก error catalog
- completed/void → อ่านอย่างเดียว · แถบสรุปท้ายหน้า (`SummaryFooterBar`) นับตามผล

- [ ] **Step 1:** เขียนไฟล์ตามรายการ
- [ ] **Step 2:** `bun run typecheck && bun run lint` → ผ่าน · Commit: `feat(asset): หน้าใบนับ — บันทึกผล สแกน ปิดใบ`

### Task 8: FE Register tab + Last Count Date

**Files:**
- Create: `routes/accounting/asset/asset-register-counting-tab.tsx`
- Modify: `routes/accounting/asset/asset-register-detail.route.tsx` (เพิ่ม tab `counting` หลัง `group`; แถว `lastCountDate` ในแถบสรุปบรรทัด ~788)

- คอลัมน์ตาม FRD: Count Document No. (ลิงก์ไป `ASSET_COUNT_PATH/:id`) · Count Date · Audit Cycle · Asset No. · Verified Location · Result Status · Note
- `lastCountDate` = `last_count_date` จาก `useAssetCountsByRegister` · ไม่มี → "—" · เรียก hook เฉพาะใบที่ไม่ใช่ new

- [ ] **Step 1:** เขียนแท็บ + แถว summary + i18n
- [ ] **Step 2:** `bun run typecheck && bun run lint && bun test:run routes/accounting/asset` → ผ่าน · Commit: `feat(asset): แท็บ Counting และ Last Count Date บนหน้า Register`

### Task 9: FE verify + PR

- [ ] **Step 1:** (หลัง Task 4 Step 3) ตรวจเบราว์เซอร์ localhost:3000 บน T02: list → new → สแกน → ตั้งผล → complete → แท็บ Register แสดงแถว + Last Count Date · ปิดแท็บที่เปิดเอง
- [ ] **Step 2:** `trail check` · push · เปิด PR FE · **STOP — merge/deploy ตามที่ user สั่งเท่านั้น** (ลำดับ: migration → BE → allowlist `asset-count.*` 11 ตัว → `vercel --prod`)
