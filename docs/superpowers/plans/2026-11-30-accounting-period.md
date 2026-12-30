# Accounting Period (GL / AP / AR / Asset) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **User preference (overrides TDD):** ไม่เขียน/ไม่รันเทสใหม่ในแผนนี้ — implement → typecheck/lint → commit
> เทสชุดเดิมที่ได้รับผลกระทบต้องยังผ่านก่อน merge (รันเฉพาะไฟล์ที่ระบุใน Final verification)

**Goal:** ย้าย GL Period ไปเป็นหน้า Accounting Period ใน System Admin ที่มีแท็บ GL/AP/AR/Asset โดย AP/AR/Asset ปิดงวดแยกจาก GL ได้จริง

**Architecture:** ตารางลูก `tb_gl_period_module` (งวด 1–12 × `ap|ar|asset`) ผูกกับ `tb_gl_period` เดิม micro-business
เพิ่ม closeModule/reopenModule + เงื่อนไขปิด GL ตามโมดูลที่มี license (gateway ส่งรายชื่อมาให้) posting ของ AP/AR
ตรวจทั้ง GL และสถานะโมดูลพร้อมล็อกแถวงวด FE ย้ายหน้าไป `/system-admin/accounting-period` แล้ว redirect เส้นทางเดิม

**Tech Stack:** NestJS microservices + Prisma (multi-schema tenant) · zod v4 serializers · React 19 + React Router 7 + TanStack Query/Table · next-intl style `messages/*.json`

**Spec:** `docs/superpowers/specs/2026-11-30-accounting-period-design.md`

**Repos / branches:** `BE` = `carmen-turborepo-backend`, `FE` = `carmen-frontend` · ทั้งสองรีโปแตก
`feature/accounting-period` จาก `main` · commit message เป็นภาษาไทย

## Global Constraints

- ไม่ rename `tb_gl_period` หรือ endpoint `/api/config/:bu_code/gl-periods`
- แถวลูกมีเฉพาะงวด **1–12** · `enum_accounting_module = ap | ar | asset` · `enum_gl_period_module_status = open | closed`
- GL ปิดงวด N (1–12) ต้องรอเฉพาะโมดูลที่ BU มี license · งวด 13 ใช้กฎเดิม
- reopen GL **ไม่แตะ** แถวลูก · งวดโมดูลที่ปิด บล็อกเฉพาะ post/void (+ pre-check ตอน submit ที่เรียก `isPeriodOpen` อยู่แล้ว)
- closeModule/reopenModule ทำได้เฉพาะเมื่อ GL ของงวด `open`
- ห้ามใช้คีย์ permission ที่ไม่มีใน seed (non-admin จะเข้าไม่ได้เงียบ ๆ)
- learning `.trail/learnings/2026-11-30-ap-ar-asset-gl-gl-post-thammanoon.md` และ
  `.trail/learnings/2026-11-30-ap-ar-asset-gl-system-admin-thammanoon.md` (FE) commit ไปกับ commit แรกของ FE

## Review Focus

1. **DB ที่มีงวดอยู่แล้ว (dev 11–13 schema):** หลัง migrate ทุกงวด 1–12 ต้องมีแถวลูก 3 แถว และงวดที่ GL ปิด/ล็อกแล้วต้องได้โมดูล `closed` — ไม่งั้น post AP/AR พังทุกใบ (ตรวจด้วย SQL ใน Task B1 step 4)
2. **post ระหว่างกำลังปิดงวด:** ทั้ง posting และ close/closeModule ต้องล็อกแถว `tb_gl_period` เดียวกันใน transaction (Task B3/B4)
3. **BU ที่ไม่มี license Asset:** ปิด GL ต้องผ่านได้แม้แถว asset ยัง `open` และ `LICENSE_ENFORCEMENT` ปิดอยู่ = ถือว่ามีครบ 3 โมดูล (Task B5 manual curl)
4. **FE ขึ้นก่อน BE:** `modules` ไม่มีใน response → แท็บโมดูลต้องแสดง "ไม่มีข้อมูล" ไม่ crash และปุ่ม Close ของ GL ต้องไม่ถูกบล็อกด้วยข้อมูลที่ไม่มี (Task F1/F3)
5. **bookmark เดิม `/config/gl-period`:** ต้อง redirect มาหน้าใหม่ และไม่มีเมนูซ้ำใน Config (Task F2)

---

## Backend (`carmen-turborepo-backend`)

### Task B1: Schema + migration + backfill

**Files:**
- Modify: `packages/prisma-shared-schema-tenant/prisma/schema.prisma` (ใกล้ `model tb_gl_period` บรรทัด ~3250 และ enum ~3009)
- Create: `packages/prisma-shared-schema-tenant/prisma/migrations/20261201120000_gl_period_module/migration.sql`

**Interfaces — Produces:** Prisma model `tb_gl_period_module` (fields ตามสเปก §Schema) · relation field บนแม่ชื่อ `tb_gl_period_module tb_gl_period_module[]` · enums `enum_accounting_module`, `enum_gl_period_module_status`

- [ ] **Step 1:** เพิ่ม enum สองตัวและ model ตามสเปก (`@@unique([gl_period_id, module], map: "glperiodmodule_period_module_u")`, `@@index([module, status], map: "glperiodmodule_module_status_idx")`, `onDelete: Cascade` บน relation, audit columns `created_at/created_by_id/updated_at/updated_by_id` แบบเดียวกับ `tb_gl_period`, `doc_version Int @default(0) @db.Integer`)
- [ ] **Step 2:** เขียน migration.sql: `CREATE TYPE` ×2, `CREATE TABLE`, unique + index + FK แล้ว backfill:
  ```sql
  INSERT INTO tb_gl_period_module (gl_period_id, module, status, closed_at, closed_by_id, created_by_id)
  SELECT p.id, m.module,
         CASE WHEN p.status IN ('closed','locked') THEN 'closed' ELSE 'open' END::enum_gl_period_module_status,
         CASE WHEN p.status IN ('closed','locked') THEN p.closed_at END,
         CASE WHEN p.status IN ('closed','locked') THEN p.closed_by_id END,
         p.created_by_id
    FROM tb_gl_period p
    CROSS JOIN (VALUES ('ap'::enum_accounting_module), ('ar'), ('asset')) AS m(module)
   WHERE p.deleted_at IS NULL AND p.period_no BETWEEN 1 AND 12
  ON CONFLICT (gl_period_id, module) DO NOTHING;
  ```
  (ใช้ชื่อตารางไม่ระบุ schema ตามที่ migration อื่นในโฟลเดอร์นี้ทำ — เปิด `20261130120000_gl_budget_detail_dimension/migration.sql` ดูแบบ)
- [ ] **Step 3:** `bun run --filter @repo/prisma-shared-schema-tenant generate` (หรือคำสั่ง generate ที่ package.json ของ package นั้นใช้) แล้ว `bun run build` ของ package ให้ `dist/` อัปเดต
- [ ] **Step 4:** รัน migration กับ local/dev schema หนึ่งตัว แล้วตรวจ: `SELECT count(*) FROM tb_gl_period WHERE deleted_at IS NULL AND period_no<=12` × 3 = `SELECT count(*) FROM tb_gl_period_module` และไม่มีแถวที่ GL `closed/locked` แต่โมดูล `open`
- [ ] **Step 5:** Commit `feat(gl-period): เพิ่มตาราง tb_gl_period_module เก็บสถานะปิดงวดแยก AP/AR/Asset พร้อม backfill`

### Task B2: Error catalog

**Files:** Modify `packages/error-catalog/src/catalog.ts` (ต่อจาก `GL_SETTING_MISSING` ~บรรทัด 1793)

**Interfaces — Produces** (ทุกตัว `MODULE.GL_PERIOD`):

| code | id | http | message_en | message_th |
|---|---|---|---|---|
| `GL_PERIOD_MODULES_OPEN` | 7 | 409 | Close the AP/AR/Asset periods before closing GL | ต้องปิดงวด AP/AR/Asset ก่อนปิดงวด GL |
| `GL_PERIOD_MODULE_SEQUENCE` | 8 | 409 | The previous/next period of this module is in the wrong state | ลำดับงวดของโมดูลไม่ถูกต้อง |
| `GL_PERIOD_MODULE_GL_CLOSED` | 9 | 409 | The GL period is closed; reopen GL first | งวด GL ปิดอยู่ ต้องเปิดงวด GL ก่อน |
| `GL_PERIOD_MODULE_STATE` | 10 | 409 | The module period is already in that state | งวดของโมดูลอยู่ในสถานะนั้นแล้ว |
| `AP_PERIOD_NOT_OPEN` | 11 | 409 | The AP period is not open | งวด AP ไม่ได้เปิดอยู่ |
| `AR_PERIOD_NOT_OPEN` | 12 | 409 | The AR period is not open | งวด AR ไม่ได้เปิดอยู่ |
| `GL_PERIOD_MODULE_NOT_LICENSED` | 13 | 403 | This business unit has no licence for that module | หน่วยธุรกิจนี้ไม่มี license ของโมดูลนี้ |

- [ ] **Step 1:** เพิ่ม 7 รายการ · **Step 2:** `bun run build` ใน `packages/error-catalog` + typecheck (`catalog.spec.ts` เดิมตรวจ id ซ้ำ — ต้องยังผ่าน) · **Step 3:** Commit `feat(error-catalog): เพิ่ม error ของการปิดงวดแยกโมดูล`

### Task B3: micro-business — GL period service + RPC contract

**Files:**
- Modify: `packages/rpc-contract/src/contracts/gl-period.ts` — เพิ่ม `closeModule: rpc('gl-period.close-module','micro-business').restTodo()`, `reopenModule: rpc('gl-period.reopen-module','micro-business').restTodo()`
- Create: `apps/micro-business/src/gl/gl-period/gl-period-module.ts` — ค่าคงที่และ helper ที่ใช้ร่วมกับ posting
- Modify: `apps/micro-business/src/gl/gl-period/gl-period.service.ts`, `gl-period.controller.ts`, `dto/gl-period.serializer.ts`, `interface/gl-period.interface.ts`, `gl-period.logic.ts` (ถ้าต้องการ helper ล้วน)

**Interfaces — Produces:**
```ts
// gl-period-module.ts
export const ACCOUNTING_MODULES = ['ap', 'ar', 'asset'] as const;           // = enum_accounting_module values
export const LAST_MODULE_PERIOD = 12;
export type PostingPeriodState = 'open' | 'gl_closed' | 'module_closed';
/** ล็อกแถวงวด (ถ้า lock) แล้วคืนสถานะของงวดปกติ 1–12 ที่ครอบ date สำหรับโมดูลนั้น */
export async function resolvePostingPeriodState(
  db: Pick<Prisma.TransactionClient, "tb_gl_period" | "$queryRaw">, // ใช้ได้ทั้ง tx และ prismaService (pre-check, lock = false)
  tableRef: string,                    // tenantTableRef(prismaService, 'tb_gl_period')
  date: Date,
  module: 'ap' | 'ar',
  lock: boolean,
): Promise<PostingPeriodState>;
export async function lockGlPeriodRow(db: Prisma.TransactionClient, tableRef: string, id: string): Promise<void>;
```
- `GlPeriodResponseSchema` เพิ่ม `modules: z.object({ ap, ar, asset }).partial().optional()` แต่ละตัว `{ status: 'open'|'closed', closed_at: Date|null, closed_by_id: string|null }`
- `GlPeriodService.close(id: string, licensedModules: AccountingModule[])`
- `GlPeriodService.closeModule(id: string, module: AccountingModule)` / `reopenModule(id, module)` → `Result<{ id, module, status, doc_version }>`
- RPC payload: `close` รับ `{ id, licensed_modules?: string[] }` (ไม่ส่ง = ครบ 3), `closeModule`/`reopenModule` รับ `{ id, module }`

- [ ] **Step 1:** `resolvePostingPeriodState`: หางวดปกติ (`period_no <= 12`, ครอบ date, `deleted_at null`) **ไม่กรอง status** → ไม่เจอ = `gl_closed` · ถ้า `lock` เรียก `lockGlPeriodRow` (แบบ `lockForm` ใน `master/wht-form/wht-form.service.ts:285`) แล้วอ่านแถวใหม่พร้อม `tb_gl_period_module where module` · GL ไม่ `open` → `gl_closed` · แถวลูกไม่มีหรือ `closed` → `module_closed` · ไม่งั้น `open`
- [ ] **Step 2:** `createYear`: ห่อ `$transaction` — `createMany` งวด แล้ว `findMany` id ของปีนั้น → `tb_gl_period_module.createMany` ให้งวด 1–12 × 3 โมดูล (`status: open`, `created_by_id`)
- [ ] **Step 3:** `findOne`/`findAll`: `include: { tb_gl_period_module: true }` แล้ว map เป็น `modules` ก่อน `parse` (อย่าปล่อย key `tb_gl_period_module` หลุดออกไปใน JSON)
- [ ] **Step 4:** `close(id, licensedModules)`: ทำใน `$transaction` + `lockGlPeriodRow` ก่อนตรวจ · หลังตรวจกฎเดิมผ่านและ `period_no <= 12`: นับแถวลูกของ `licensedModules` ที่ไม่ใช่ `closed` → มี = `GL_PERIOD_MODULES_OPEN` พร้อม context `{ period_no, modules: [...] }`
- [ ] **Step 5:** `closeModule(id, module)` ใน `$transaction` + lock: งวดไม่เจอ/`period_no > 12` → `GL_PERIOD_NOT_FOUND` · GL ไม่ `open` → `GL_PERIOD_MODULE_GL_CLOSED` · แถวลูกไม่ `open` → `GL_PERIOD_MODULE_STATE` · `period_no > 1` และแถวลูกของงวด N-1 (ปีเดียวกัน โมดูลเดียวกัน) ไม่ `closed` → `GL_PERIOD_MODULE_SEQUENCE` · update `status closed, closed_at now, closed_by_id userId, updated_*`
- [ ] **Step 6:** `reopenModule(id, module)` เหมือน step 5 แต่: แถวลูกไม่ `closed` → `GL_PERIOD_MODULE_STATE` · มีงวด > N ในปีเดียวกันของโมดูลนั้นที่ `closed` → `GL_PERIOD_MODULE_SEQUENCE` · update เป็น `open`, ล้าง `closed_at/closed_by_id`
- [ ] **Step 7:** controller: เพิ่ม `@MessagePattern(GlPeriod.closeModule.pattern)` / `reopenModule` ตามแบบ `close` เดิม และส่ง `payload.data.licensed_modules` เข้า `close` (กรองเฉพาะค่าใน `ACCOUNTING_MODULES`, ไม่ส่ง = ครบ)
- [ ] **Step 8:** typecheck `apps/micro-business` (`bunx tsc --noEmit -p apps/micro-business`) + lint ไฟล์ที่แก้ · build `packages/rpc-contract`
- [ ] **Step 9:** Commit `feat(gl-period): ปิด/เปิดงวด AP/AR/Asset แยกจาก GL และปิด GL ต้องรอโมดูลที่มี license`

### Task B4: Posting ตรวจสถานะโมดูล

**Files:**
- Modify: `apps/micro-business/src/ap/ap-invoice/ap-invoice.posting.ts:137-152` (+ call sites 414, 909)
- Modify: `apps/micro-business/src/ar/ar-invoice/ar-invoice.posting.ts:144-…` (+ 300, 722)
- Modify: `apps/micro-business/src/ap/ap-payment/ap-payment.posting.ts:115-120,221,279`, `ar/ar-receipt/ar-receipt.posting.ts:104-109,270,324`
- Modify: pre-checks `ap/ap-invoice/ap-invoice.service.ts:936`, `ap/ap-payment/ap-payment.service.ts:472`, `ar/ar-invoice/ar-invoice.service.ts:624`, `ar/ar-receipt/ar-receipt.service.ts:380`

**Interfaces — Consumes:** `resolvePostingPeriodState` (B3) · **Produces:** แทน `isPeriodOpen(db, date): Promise<boolean>` ด้วย
`periodState(db: Pick<Prisma.TransactionClient, "tb_gl_period" | "$queryRaw">, date: Date, lock = false): Promise<PostingPeriodState>` บน ApInvoicePosting / ArInvoicePosting (payment/receipt delegate ต่อเหมือนเดิม) และ helper map error:
`periodError(state, 'ap'|'ar')` → `GL_PERIOD_NOT_OPEN` | `AP_PERIOD_NOT_OPEN` | `AR_PERIOD_NOT_OPEN`

- [ ] **Step 1:** แทน `isPeriodOpen` ทั้ง 4 ไฟล์ (ap-invoice/ar-invoice ทำจริง, ap-payment/ar-receipt delegate) — call site ภายใน `$transaction` ส่ง `lock = true`, pre-check ใน `*.service.ts` ส่ง `this.prismaService` และ `lock = false`
- [ ] **Step 2:** ทุก call site: `if (state !== 'open') return/abortWith(Result.errorFromCatalog(periodError(state, mod)))` — คง pattern `abortWith` / `return` เดิมของแต่ละจุด
- [ ] **Step 3:** อัปเดต spec ที่ mock `isPeriodOpen` อยู่เดิมให้ compile ได้ (`grep -rln "isPeriodOpen" apps/micro-business/src --include='*.spec.ts'`) — แก้แค่ชื่อ/ค่าที่คืน ไม่เพิ่มเคสใหม่
- [ ] **Step 4:** typecheck + รัน spec เดิมของ 4 posting + 4 service (`bun test <files>`) ต้องผ่าน
- [ ] **Step 5:** Commit `feat(ap/ar): post/void ต้องเปิดทั้งงวด GL และงวดของ AP/AR พร้อมล็อกแถวงวด`

### Task B5: Gateway

**Files:**
- Modify: `apps/backend-gateway/src/common/dto/gl-period/gl-period.serializer.ts` — เพิ่ม `modules` แบบเดียวกับ B3
- Modify: `apps/backend-gateway/src/config/config_gl-periods/config_gl-periods.service.ts`
- Modify: `apps/backend-gateway/src/config/config_gl-periods/config_gl-periods.controller.ts` (+ `config_gl-periods.module.ts` ให้ inject `LicenseService` — ดู `config_app-config` module เป็นแบบ)
- Create: `apps/backend-gateway/src/config/config_gl-periods/gl-period-module-action.decorator.ts`
- Modify: `apps/backend-gateway/src/config/config_gl-periods/swagger/response.ts` (เพิ่ม `modules`)

**Interfaces — Produces:**
- Routes: `POST /api/config/:bu_code/gl-periods/:gl_period_id/modules/{ap|ar|asset}/{close|reopen}` (6 handler ตัวเนื้อสั้น เรียก private `moduleAction(module, action, …)`)
- AppId api_name: `gl-periods.close-module`, `gl-periods.reopen-module`
- `GlPeriodModuleAction(module: 'ap'|'ar'|'asset', action: 'close'|'reopen')` = `applyDecorators(Permission({[`accounting.config.${module}`]: [action]}), Post(`:gl_period_id/modules/${module}/${action}`), UseGuards(new AppIdGuard(`gl-periods.${action}-module`)), Serialize(GlPeriodMutationResponseSchema), ApiVersionMinRequest(), HttpCode(200), ApiOperation(...))`
- Service: `resolveLicensedModules(bu_code): Promise<AccountingModule[]>` — `licenseService.isEnforcementEnabled()` false → ครบ 3 · `resolveByBuCode` throw หรือ verdict `UNRESOLVED` → ครบ 3 · ไม่งั้นกรองด้วย `evaluateLicense(license, { feature: 'accounting.config.'+m, ancestors: LICENSE_FEATURE_ANCESTORS[...] ?? [] }, true) === null`
- `close(...)` ส่ง `licensed_modules` · `closeModule/reopenModule(id, module, user_id, bu_code, version)`: ถ้า module ไม่อยู่ใน `resolveLicensedModules` → `Result.errorFromCatalog(GL_PERIOD_MODULE_NOT_LICENSED)` ไม่งั้นเรียก RPC

- [ ] **Step 1–4:** ทำตาม Interfaces ข้างบน (serializer → service → decorator → controller 6 handler)
- [ ] **Step 5:** typecheck `apps/backend-gateway` + lint
- [ ] **Step 6:** Commit `feat(gateway): endpoint ปิด/เปิดงวด AP/AR/Asset และส่งรายชื่อโมดูลที่มี license ตอนปิด GL`

### Task B6: Permission seed

**Files:**
- Modify: `packages/prisma-shared-schema-backstage/prisma/seed.permission.data.ts:1771-1784` — เพิ่ม `close` ("Close an AP/AR/Asset period") และ `reopen` ให้ `accounting.config.ap`, `.ar`, `.asset`
- Modify: `packages/prisma-shared-schema-backstage/prisma/permission.route-map.ts` — ไม่ต้องเพิ่ม key action (`config:gl-periods:close/reopen` ครอบ path ที่ลงท้าย `/close` `/reopen` อยู่แล้ว) ให้เพิ่มคอมเมนต์ว่า route โมดูลถูกตรวจ resource จริงที่ `@Permission` ของ handler (resource จาก route-map จะเป็น `accounting.config.gl`)
- Modify: `packages/prisma-shared-schema-backstage/prisma/seed.role-permission.ts` — role ไหนมี `'accounting.config.gl'` ที่รวม `close`/`reopen` ให้ใส่ `'accounting.config.ap' | '.ar' | '.asset': ['view','close','reopen']`

- [ ] **Step 1–3:** ตามไฟล์ข้างบน · **Step 4:** typecheck package · **Step 5:** Commit `feat(permission): เพิ่ม close/reopen ของงวด AP/AR/Asset ใน seed สิทธิ์`

---

## Frontend (`carmen-frontend`)

### Task F1: Types, hook, endpoints, permissions, error copy

**Files:**
- Modify: `types/accounting-master.ts:82-90`
- Modify: `hooks/use-accounting-master.ts` (`useGlPeriods` ~บรรทัด 112)
- Modify: `constant/api-endpoints.ts:209`
- Modify: `constant/permissions.ts` (ใต้ `accounting:` บรรทัด ~199)
- Modify: `messages/en.json`, `messages/th.json` (กลุ่ม error code ที่มี `GL_PERIOD_NOT_OPEN` ~บรรทัด 1053)

**Interfaces — Produces:**
```ts
export type AccountingPeriodModule = "ap" | "ar" | "asset";
export interface GlPeriodModuleState { status: "open" | "closed"; closed_at: string | null; closed_by_id: string | null }
export interface GlPeriodMaster { /* เดิม */ modules?: Partial<Record<AccountingPeriodModule, GlPeriodModuleState>> }
API_ENDPOINTS.GL_PERIOD_MODULE_ACTION(buCode, id, module, action: "close" | "reopen")
  // => `/api/proxy/api/config/${buCode}/gl-periods/${id}/modules/${module}/${action}`
PERMISSIONS.accounting.config.{gl,ap,ar,asset}.{view,close,reopen}  // gl มีแค่ view/close/reopen ที่ใช้
```
- [ ] **Step 1:** เพิ่ม type + map `item.modules` ใน `useGlPeriods` (ไม่มี = `undefined`) · **Step 2:** endpoint + permissions + error copy 7 ตัวจาก B2 (en/th ตามตาราง) · **Step 3:** `bun run typecheck` · **Step 4:** Commit `feat(accounting-period): type/hook/endpoint สำหรับสถานะงวดแยกโมดูล` (รวมไฟล์ learning 2 ไฟล์ใน `.trail/learnings/` และ spec+plan ใน commit นี้)

### Task F2: ย้ายหน้า + route + เมนู

**Files:**
- Move: `routes/config/gl-period/gl-period-page.tsx` → `routes/system-admin/accounting-period/gl-period-tab.tsx` (`git mv`) · ลบ `routes/config/gl-period/gl-period.route.tsx`
- Create: `routes/system-admin/accounting-period/accounting-period.route.tsx`, `accounting-period-page.tsx`, `use-accounting-period-tabs.ts`
- Modify: `routes/router.tsx:154-155` (config) และใต้ `system-admin` (ข้าง `inventory-period` ~746)
- Modify: `constant/module-list.ts:703-708` (ถอด `glPeriod`) และ System Admin (~858 เพิ่ม `accountingPeriod` ต่อจาก `inventoryPeriod`)
- Modify: `messages/en.json`, `messages/th.json` (คีย์เมนู ~8275 และข้อความหน้า)

**Interfaces — Produces:**
- `useAccountingPeriodTabs(): { tabs: AccountingPeriodTab[]; active: AccountingPeriodTab; setActive(t) }` — `AccountingPeriodTab = "gl" | AccountingPeriodModule` · tab อยู่ใน URL `?tab=` (ค่าที่ไม่รู้จัก/ไม่มีสิทธิ์ → `gl`) · แท็บโมดูลแสดงเมื่อ `isLicensed('accounting.config.<m>') && can(PERMISSIONS.accounting.config.<m>.view)`
- `licensedPeriodModules: AccountingPeriodModule[]` (คืนจาก hook เดียวกัน — โมดูลที่ BU มี license ตาม `useLicense().isLicensed`, เมื่อ `enforced === false` = ครบ 3) ใช้ในแท็บ GL
- `GlPeriodTab` ยังเป็น default export เดิม แต่รับ props `{ selectedYear, licensedModules }`; ตัวเลือกปี + "Generate year" ย้ายขึ้นไปที่ `accounting-period-page.tsx` (ระดับหน้า)

- [ ] **Step 1:** route: `{ path: "accounting-period", lazy: () => import("./system-admin/accounting-period/accounting-period.route") }` และเปลี่ยน `config/gl-period` เป็น `element: <Navigate to="/system-admin/accounting-period" replace />`
- [ ] **Step 2:** module-list: `{ name: "accountingPeriod", path: "/system-admin/accounting-period", licenseFeature: "accounting.config.gl", icon: CalendarRange, permission: PERMISSIONS.accounting.config.gl.view }` · i18n เมนู `"accountingPeriod": "Accounting Period"` / `"งวดบัญชี"` · ชื่อแท็บ `GL Period / AP Period / AR Period / Asset Period` (th: `งวด GL / งวด AP / งวด AR / งวดสินทรัพย์`)
- [ ] **Step 3:** `accounting-period-page.tsx` ใช้ `ListPageShell` (หัวเรื่อง Accounting Period, ปี + Generate year ใน action) + `Tabs` จาก `components/ui/tabs` แล้วเรนเดอร์แท็บที่ active
- [ ] **Step 4:** แท็บ GL: เพิ่มคอลัมน์ "Sub-ledgers" แสดงจุดสถานะของ `licensedModules` (`StatusDotBadge` ขนาดเล็ก ป้าย AP/AR/FA) · ปุ่ม Close ปิดใช้งานพร้อม tooltip เมื่อ `period_number <= 12` และมีโมดูลใน `licensedModules` ที่ `modules?.[m]?.status !== "closed"` — **ถ้า `modules` เป็น undefined ไม่บล็อก** (ปล่อย backend ตัดสิน)
- [ ] **Step 5:** `bun run typecheck` + `bunx eslint routes/system-admin/accounting-period constant/module-list.ts routes/router.tsx` · รัน `bun test:run constant/module-list.permission.test.ts constant/module-list.license-feature.test.ts constant/accounting-navigation.test.ts` (เทสเดิม ต้องผ่าน)
- [ ] **Step 6:** Commit `feat(accounting-period): ย้าย GL Period ไป System Admin เป็นหน้า Accounting Period แบบแท็บ`

### Task F3: แท็บ AP / AR / Asset

**Files:**
- Create: `routes/system-admin/accounting-period/module-period-tab.tsx`
- Create: `routes/system-admin/accounting-period/use-module-period-action.ts`

**Interfaces — Consumes:** F1 types/endpoint, F2 `selectedYear` · **Produces:**
- `useModulePeriodAction(): { run(id: string, module: AccountingPeriodModule, action: "close" | "reopen"): Promise<void>; pendingId: string | null }` — POST แล้ว `invalidateQueries({ queryKey: ["accounting-master","gl-periods",buCode] })`, error ใช้ `ApiError` → toast ข้อความจาก error code
- `<ModulePeriodTab module selectedYear />`

- [ ] **Step 1:** ตาราง (แบบเดียวกับแท็บ GL: `"use no memo"`, memo `columns`/`data`, `indexColumn`): `# · Period · Start · End · Status (โมดูล) · Closed at/by · ⋯` แสดงเฉพาะงวด 1–12 ของปีที่เลือก
- [ ] **Step 2:** เมนู ⋯: `Close` เมื่อโมดูล `open` และ GL `open` · `Reopen` เมื่อโมดูล `closed` และ GL `open` · GL ไม่ `open` → แสดง badge "GL closed" ไม่มีเมนู · ปุ่มยืนยันผ่าน `WarningDialog` เหมือน GL · ซ่อน action เมื่อไม่มี `PERMISSIONS.accounting.config.<m>.close/.reopen`
- [ ] **Step 3:** `modules` เป็น undefined ทั้งหมด → `EmptyState`/ข้อความ "ยังไม่มีข้อมูลงวดของโมดูลนี้ (ต้องอัปเดต backend)" แทนตาราง
- [ ] **Step 4:** ตรวจ dark mode + ข้อความสถานะใช้ `text-success-ink`/`text-warning-ink` ไม่ใช้ `text-success` ตรง ๆ · `bun run typecheck` + eslint
- [ ] **Step 5:** Commit `feat(accounting-period): แท็บปิด/เปิดงวด AP, AR และ Asset`

---

## Final verification (manual — ผู้ใช้ตรวจเอง)

- [ ] BE local: migrate → `curl` ตามลำดับบน BU ทดสอบ: ปิด GL งวดที่ AP ยังเปิด → 409 `GL_PERIOD_MODULES_OPEN` · ปิด AP/AR/Asset งวดนั้น → 200 · ปิด GL → 200 · ปิด AP ของงวดที่ GL ปิด → 409 `GL_PERIOD_MODULE_GL_CLOSED` · post AP invoice ลงวันที่ในงวดที่ AP ปิด → 409 `AP_PERIOD_NOT_OPEN`
- [ ] FE: `/config/gl-period` redirect → `/system-admin/accounting-period` · 4 แท็บ · `?tab=ap` เปิดแท็บ AP ตรง · light/dark
- [ ] รันเทสเดิมที่แตะ: micro-business spec ของ gl-period + 4 posting + 4 service, gateway `license*.spec.ts`, FE `bun test:run constant routes/system-admin`
- [ ] **ลำดับ deploy (บันทึกใน PR):** migrate ทุก schema → BE (micro-business + gateway) → `db:seed.permission` → allowlist `gl-periods.close-module`, `gl-periods.reopen-module` → FE
