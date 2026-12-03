# Workflow ชนิด Asset Register / Asset Disposal — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** admin ตั้งค่า workflow อนุมัติชนิด `asset_register` และ `asset_disposal` ได้ครบเหมือน AP/AR ก่อนที่จะมีตัวเอกสารสินทรัพย์

**Architecture:** ทำตามแบบเดียวกับตอนเพิ่ม `ar_receipt` ทุกจุด (enum + stage role + เส้นเดียวต่อ BU + endpoint `findAllXxx` ต่อชนิด + การ์ด/route/เมนู FE)
จุด BE ที่ต้องค้นตารางเอกสารคืน "ไม่มีใบ" ไปก่อน (`TODO(asset-doc)`) · ฝั่ง FE แทน `totalOnlyRouting: boolean` ด้วยรายการ field ที่ชนิดนั้นเลือกได้ เพื่อให้ Disposal เลือกยอดได้สามแบบ

**Tech Stack:** BE NestJS + Prisma (`carmen-turborepo-backend`) · FE Vite + React 19 + React Router 7 + RHF + next-intl-style `useTranslations` (`carmen-frontend`)

**Spec:** `docs/superpowers/specs/2026-12-03-asset-workflow-types-design.md`

## Global Constraints

- ค่า enum: `asset_register`, `asset_disposal` · slug route/endpoint: `asset-register`, `asset-disposal`
- api_name ใหม่: `workflow.findAllAssetRegister`, `workflow.findAllAssetDisposal`
- คีย์ BU: `asset.register.allow-creator-approve`, `asset.disposal.allow-creator-approve` (boolean, default `"false"`)
- คีย์ field ของ Disposal: `net_book_value`, `proceeds_amount`, `cost_amount` · Register ใช้ `total_amount` ป้าย "Acquisition cost"
- เมนูใช้ `licenseFeature: "system_admin.workflow"` + `PERMISSIONS.system_admin.workflow.view` — **ห้าม** `accounting.asset`
- ชนิดเดิมทั้ง 8 ต้องเห็น field และป้ายเหมือนเดิมทุกอย่าง
- ข้อความ i18n ห้ามมี `{}` หรือ `<คำ>` · ต้องเพิ่มทั้ง `messages/en.json` และ `messages/th.json`
- **ไม่เขียน test ใหม่** (preference ของผู้ใช้) — รัน typecheck + lint + suite เดิมให้ผ่าน แก้ค่าที่คาดไว้ใน test เดิมได้ถ้าจำเป็น
- commit message เป็นภาษาไทย · ไม่ merge / push / deploy ในแผนนี้

## Review Focus

1. **workflow ที่บันทึกไว้แล้วมี field ที่ชนิดนั้นไม่มี** (เช่น `department` ใน JV เก่า หรือเปลี่ยนชนิดในฟอร์ม new) — ต้องแสดงคีย์ดิบเป็นค่าที่เลือกอยู่ ไม่หายเงียบ ไม่ crash (Task 4 Step 4)
2. **เงื่อนไข `between` บนคีย์ยอดใหม่** (`net_book_value` ฯลฯ) — ต้องโชว์ช่อง min/max และ `routingRuleIssue` ต้องเช็ก min/max เหมือน `total_amount` (Task 4 Step 2–3)
3. **ฟอร์ม workflow ชนิดอื่นไม่ยิง endpoint asset** — env ที่ยังไม่ allowlist จะ 401 แล้ว logout ต้องยิงเฉพาะเมื่อฟอร์มเป็นชนิดนั้นหรือยังไม่ล็อกชนิด (Task 3 Step 6)
4. **workflow asset ที่บันทึกแล้วแก้/ลบได้** — BE ไม่ error ตอนเช็กใบค้าง/นับใบ/restamp ทั้งที่ไม่มีตาราง (Task 1 Step 4)
5. **หน้า lock notice ของชนิด asset** — `getInProgressDocumentsHref` ต้องคืน `undefined` ไม่ใช่พาไป path ผิด (Task 3 Step 5)

ตรวจทั้ง 5 ข้อด้วยมือใน Task 5

---

## Backend — `../carmen-turborepo-backend`

ก่อนเริ่ม: `git checkout main && git pull && git checkout -b feature/asset-workflow-types`

### Task 1: enum + กติกา workflow ใน micro-business

**Files:**
- Create: `packages/prisma-shared-schema-tenant/prisma/migrations/20261203100000_asset_workflow_types/migration.sql`
- Modify: `packages/prisma-shared-schema-tenant/prisma/schema.prisma` (enum `enum_workflow_type`)
- Modify: `apps/micro-business/src/master/workflows/workflow-stage-role.helper.ts` (`AVAILABLE_STAGE_ROLE`)
- Modify: `apps/micro-business/src/master/workflows/workflows.service.ts` (`SINGLE_ACTIVE_WORKFLOW_TYPES` ~L122, `findInProgress` ~L745, `groupers` ~L902, `finders` ~L1008, `tables` ~L1102)
- Modify: `apps/micro-business/src/common/workflow/accounting-doc-workflow.ts`

**Interfaces:**
- Produces: `enum_workflow_type.asset_register` / `.asset_disposal` (ใช้ใน Task 2) · `ASSET_REGISTER_ALLOW_CREATOR_APPROVE_KEY`, `ASSET_DISPOSAL_ALLOW_CREATOR_APPROVE_KEY` (ยังไม่มีผู้เรียก)

- [ ] **Step 1: migration + schema**
  `migration.sql` สองบรรทัดรูปแบบเดียวกับ `20261125110000_ar_receipt_workflow_type`:
  `ALTER TYPE "enum_workflow_type" ADD VALUE 'asset_register';` และ `'asset_disposal'` · เพิ่มสองค่าใน `enum enum_workflow_type` ใน schema.prisma
  แล้วรัน `cd packages/prisma-shared-schema-tenant && bun run db:generate` — Expected: generate สำเร็จ (ไม่รัน migrate กับ DB ใด ๆ)

- [ ] **Step 2: stage role + เส้นเดียวต่อ BU**
  `AVAILABLE_STAGE_ROLE[asset_register|asset_disposal] = [create, approve]` · เพิ่มทั้งสองใน `SINGLE_ACTIVE_WORKFLOW_TYPES`

- [ ] **Step 3: คีย์ creator-approve**
  ใน `accounting-doc-workflow.ts` ต่อจาก `GL_JV_ALLOW_CREATOR_APPROVE_KEY`: สองค่าคงที่ตาม Global Constraints พร้อม TSDoc สองภาษาแบบเดียวกัน ระบุว่ายังไม่มีผู้เรียก

- [ ] **Step 4: map ต่อชนิดที่ค้นตารางเอกสาร — stub "ไม่มีใบ"**
  ทุก entry มีคอมเมนต์ `// TODO(asset-doc): ยังไม่มีตารางเอกสารสินทรัพย์ — เปลี่ยนเป็นตารางจริงเมื่อมี`
  - `findInProgress`: `async () => null`
  - `groupers`: `async () => []`
  - `finders`: `async () => []`
  - `tables`: เปลี่ยนชนิดเป็น `Record<enum_workflow_type, string | null>` ใส่ `null` ให้สองชนิด แล้วหลังอ่าน `tables[workflowType]` ถ้าเป็น `null` ให้ `return 0`
  ผลที่ต้องได้: แก้/ลบ workflow asset ได้ ไม่ล็อกโครง ไม่ throw

- [ ] **Step 5: ตรวจ**
  Run: `cd apps/micro-business && bun run check-types && bunx eslint src/master/workflows src/common/workflow`
  Expected: ไม่มี error · ถ้า tsc ฟ้อง `Record<enum_workflow_type, …>` ที่อื่นนอกจากไฟล์ข้างบน ให้ใส่ stub แบบเดียวกัน
  Run: `bunx jest src/master/workflows` — Expected: suite เดิมผ่าน

- [ ] **Step 6: Commit**
  ```bash
  git add packages/prisma-shared-schema-tenant/prisma apps/micro-business/src/master/workflows apps/micro-business/src/common/workflow
  git commit -m "feat(workflow): เพิ่มชนิด asset_register และ asset_disposal (ยังไม่มีตารางเอกสาร)"
  ```

### Task 2: gateway endpoint สองตัว

**Files:**
- Modify: `apps/backend-gateway/src/config/config_workflows/config_workflows.controller.ts` (ต่อจาก `findAllArReceipt` ~L580–625)
- Modify (generated): `apps/backend-gateway/src/backstage/applications/app-api-catalog.generated.ts`

**Interfaces:**
- Consumes: `enum_workflow_type.asset_register` / `.asset_disposal` จาก Task 1
- Produces: `GET /api/config/:bu_code/workflows/asset-register` และ `/asset-disposal` (รูป response เหมือน `ar-receipt`) — FE Task 3 ยิงผ่าน `useWorkflowsByDocType`

- [ ] **Step 1: เพิ่ม `findAllAssetRegister` / `findAllAssetDisposal`**
  คัดลอกเมธอด `findAllArReceipt` ทั้งชุด decorator: `@Get('asset-register')`, `AppIdGuard('workflow.findAllAssetRegister')`,
  `operationId: 'configWorkflows_findAllAssetRegister'`, summary/description สองภาษาว่าเป็นเทมเพลตอนุมัติของเอกสารขึ้นทะเบียน/ตัดจำหน่ายสินทรัพย์
  ส่ง `enum_workflow_type.asset_register` (อีกตัว `asset_disposal`) ให้ `findAllByType` · ต้องประกาศก่อน route `:workflow_id` ใด ๆ ในคลาส ถ้ามี

- [ ] **Step 2: regenerate catalog**
  Run: `bun run scripts/generate-app-api-catalog/run.ts && bun run audit:app-api-catalog-drift`
  Expected: catalog มีสอง api_name ใหม่ · drift audit ผ่าน

- [ ] **Step 3: ตรวจ**
  Run: `cd apps/backend-gateway && bun run check-types && bunx eslint src/config/config_workflows`
  Expected: ไม่มี error

- [ ] **Step 4: Commit**
  ```bash
  git add apps/backend-gateway/src
  git commit -m "feat(workflow): endpoint รายการ workflow ของ Asset Register และ Asset Disposal"
  ```

---

## Frontend — `carmen-frontend` branch `feature/asset-workflow-types`

### Task 3: ชนิดใหม่ทุกจุดที่ AR Receipt มี + Default Setting

**Files:**
- Modify: `types/workflows.ts` (`WORKFLOW_TYPE`)
- Modify: `constant/workflow.ts` (`workflowTypeField`, `WF_ROW_TYPE`, `WORKFLOW_CAPS`, `WORKFLOW_TYPES`, `WF_TYPE_I18N_KEY`)
- Modify: `hooks/use-workflow.ts` (`WORKFLOW_DOC_TYPES`, `WORKFLOW_TYPE_BY_DOC_TYPE`, hooks ใหม่, `WORKFLOW_LIST_HOOKS`)
- Modify: `routes/router.tsx` (~L834 ก่อน `workflow/new` / `workflow/:id`)
- Modify: `constant/module-list.ts` (~L962 ต่อจาก `workflowArReceipt`)
- Modify: `routes/system-admin/workflow/wf-component.tsx` (`TITLE_KEY`)
- Modify: `routes/system-admin/workflow/wf-role-colors.ts` (`ROLES_BY_WORKFLOW_TYPE`)
- Modify: `routes/system-admin/workflow/wf-structure-lock-notice.tsx` (`DOCUMENT_LIST`)
- Modify: `routes/system-admin/workflow/wf-new-form.tsx`
- Modify: `routes/system-admin/company-profile/company-profile-config-registry.ts` (section `asset`)
- Modify: `messages/en.json`, `messages/th.json`

**Interfaces:**
- Consumes: endpoint จาก Task 2 (ผ่าน `useWorkflowsByDocType(slug)` เดิม)
- Produces: `WORKFLOW_TYPE.ASSET_REGISTER = "asset_register"`, `WORKFLOW_TYPE.ASSET_DISPOSAL = "asset_disposal"`,
  `useAssetRegisterWorkflows`, `useAssetDisposalWorkflows` (ลายเซ็นเดียวกับ `useArReceiptWorkflows`) — Task 4 ใช้ `WORKFLOW_TYPE.*`

- [ ] **Step 1: ชนิดและค่าคงที่**
  เพิ่มสองชนิดในทุก list/map ของ `types/workflows.ts` และ `constant/workflow.ts` ต่อท้าย AR Receipt
  (label `"Asset Register"` / `"Asset Disposal"`, i18n `typeAssetRegister` / `typeAssetDisposal`)
  caps: `hasProducts: false, hasJvScope: false, canHidePrice: false` และ `totalOnlyRouting: true` ไปก่อน (Task 4 แทนฟิลด์นี้)

- [ ] **Step 2: hooks + route + เมนู + title + role**
  - `use-workflow.ts`: slug `"asset-register"`, `"asset-disposal"` ในทุก map
  - `router.tsx`: `workflow/asset-register` และ `workflow/asset-disposal` → `./system-admin/workflow/workflow-doc-type.route` วางต่อจาก `workflow/ar-receipt`
  - `module-list.ts`: `workflowAssetRegister` / `workflowAssetDisposal`, path `/system-admin/workflow/asset-register|asset-disposal`,
    `licenseFeature: "system_admin.workflow"`, `permission: PERMISSIONS.system_admin.workflow.view`, icon เดียวกับ AR หรือไอคอน lucide ที่สื่อสินทรัพย์ (เช่น `Package` / `PackageMinus`)
  - `wf-component.tsx` `TITLE_KEY`: `titleAssetRegister` / `titleAssetDisposal`
  - `wf-role-colors.ts`: `["create", "approve"]`

- [ ] **Step 3: Default Setting**
  section `asset` ใน `company-profile-config-registry.ts` ต่อท้าย `asset.register-number-format` สอง item boolean default `"false"`:
  label `"Allow the creator to approve their own asset register"` / `"…asset disposal"`, labelKey `config.assetRegisterAllowCreatorApprove` / `config.assetDisposalAllowCreatorApprove`

- [ ] **Step 4: i18n**
  เพิ่มทุกคีย์ที่ Step 1–3 อ้างใน `en.json` และ `th.json` ในตำแหน่งเดียวกับคีย์ AR Receipt คู่กัน:
  `type*`, `title*` ("Asset Register Workflow"), คำอธิบายการ์ด landing (บรรทัดคู่ของ `workflowArReceipt` ~L4323: "Approval steps before an asset is registered." / "…before an asset is disposed."),
  ชื่อเมนู (~L8333), `*SingleActiveHint` (ข้อความเหมือน `arReceiptSingleActiveHint` เปลี่ยนชื่อเอกสาร), `config.asset*AllowCreatorApprove`

- [ ] **Step 5: lock notice**
  `DOCUMENT_LIST` เปลี่ยนชนิดเป็น `Partial<Record<WORKFLOW_TYPE, …>>` และไม่ใส่สองชนิดนี้ · `getInProgressDocumentsHref` ต้องคืน `undefined` เมื่อไม่มี entry
  (ถ้าโค้ดเดิมยังไม่เช็ก ให้เพิ่ม `if (!target) return undefined;`) และส่วนที่ render ลิงก์ต้องไม่โชว์ลิงก์เมื่อได้ `undefined`

- [ ] **Step 6: เส้นเดียวต่อ BU ใน `wf-new-form.tsx`**
  ขยายแบบเดิม (ไม่ refactor): `assetRegisterQueryEnabled = !lockedType || lockedType === WORKFLOW_TYPE.ASSET_REGISTER` → `useAssetRegisterWorkflows({ perpage: 100 }, { enabled })`,
  `…ActiveExists`, เพิ่มเข้า `apBlocked`, `disabled` ของ `SelectItem`, hint ใต้ select และ alert เมื่อ `lockedType` — ทำซ้ำสำหรับ Disposal

- [ ] **Step 7: ตรวจ**
  Run: `bun run typecheck && bunx eslint types constant hooks routes/router.tsx routes/system-admin && bun test:run routes/system-admin constant`
  Expected: ผ่านทั้งหมด · ถ้า test เดิม (`wf-menu.test.ts`, `constant/accounting-navigation.test.ts` ฯลฯ) นับจำนวนชนิด/เมนูไว้ ให้อัปเดตค่าที่คาด

- [ ] **Step 8: Commit**
  ```bash
  git add types constant hooks routes messages
  git commit -m "feat(workflow): เพิ่ม workflow ชนิด Asset Register และ Asset Disposal ในหน้าตั้งค่า"
  ```

### Task 4: เลือก field ยอดเงินตามชนิดในเงื่อนไข routing

**Files:**
- Modify: `constant/workflow.ts` (`WORKFLOW_CAPS`)
- Modify: `routes/system-admin/workflow/wf-routing-constants.ts`
- Modify: `routes/system-admin/workflow/wf-routing-utils.ts` (`routingRuleIssue` ~L83)
- Modify: `routes/system-admin/workflow/wf-routing.tsx` (`RuleDetail` ~L378–520)
- Modify: `messages/en.json`, `messages/th.json`

**Interfaces:**
- Consumes: `WORKFLOW_TYPE.ASSET_*` จาก Task 3
- Produces:
  - `conditionFieldValues` = `["total_amount", "department", "category", "net_book_value", "proceeds_amount", "cost_amount"] as const`, type `ConditionField`
  - `AMOUNT_CONDITION_FIELDS: ReadonlySet<string>` = `total_amount`, `net_book_value`, `proceeds_amount`, `cost_amount`
  - `isAmountConditionField(field: string | undefined): boolean`
  - caps: แทน `totalOnlyRouting: boolean` ด้วย `routingFields: readonly ConditionField[]`
  - `conditionFieldLabelKey(workflowType: string | undefined, field: string): string | undefined`

- [ ] **Step 1: caps**
  `routingFields`: PR/PO/SR = `["total_amount", "department", "category"]` · JV/AP×2/AR×2 = `["total_amount"]` ·
  ASSET_REGISTER = `["total_amount"]` · ASSET_DISPOSAL = `["net_book_value", "proceeds_amount", "cost_amount"]` · ลบ `totalOnlyRouting` และแก้คอมเมนต์หัว caps
  (`getWorkflowCaps` ของชนิดที่ไม่รู้จักยังได้ของ PR เหมือนเดิม)

- [ ] **Step 2: ค่าคงที่ + ป้าย**
  `conditionFieldKeys` เพิ่ม `net_book_value: "condNetBookValue"`, `proceeds_amount: "condProceedsAmount"`, `cost_amount: "condCostAmount"`
  `conditionFieldLabelKey`: ASSET_REGISTER + `total_amount` → `"condAcquisitionCost"`; ทุกกรณีอื่นคืน `conditionFieldKeys[field]` (อาจเป็น `undefined` สำหรับคีย์ที่ไม่รู้จัก)
  i18n en: "Net book value", "Disposal proceeds", "Original cost", "Acquisition cost" + th คู่กัน

- [ ] **Step 3: ตัวตรวจ**
  `routingRuleIssue`: เปลี่ยน `field === "total_amount" && operator === "between"` เป็น `isAmountConditionField(field) && operator === "between"`

- [ ] **Step 4: UI `RuleDetail`**
  - อ่าน `routingFields` จาก `getWorkflowCaps(useWatch(... "workflow_type"))` แทน `isJv` · option ของ select = `routingFields`
  - ป้าย option ใช้ `conditionFieldLabelKey(workflowType, value)`
  - ถ้า `field` มีค่าแต่ไม่อยู่ใน `routingFields`: เพิ่ม `SelectItem` ของค่านั้นอีกตัว (ป้าย = `t(labelKey)` ถ้ามี ไม่งั้นคีย์ดิบ) เพื่อให้ค่าที่เลือกยังแสดง — ไม่แก้ค่าในฟอร์ม
  - เงื่อนไขโชว์ operator/value (`field === "total_amount"` ~L516) เปลี่ยนเป็น `isAmountConditionField(field)`
  - grep `"total_amount"` ใน `routes/system-admin/workflow/` อีกรอบ ถ้ามีที่อื่นที่ตัดสินว่าเป็นยอดเงิน (สรุปกฎ, flow strip) ให้ใช้ `isAmountConditionField` / ป้ายจาก `conditionFieldLabelKey` เช่นกัน

- [ ] **Step 5: ตรวจ**
  Run: `bun run typecheck && bunx eslint constant routes/system-admin/workflow && bun test:run routes/system-admin/workflow constant`
  Expected: ผ่านทั้งหมด (`grep -rn totalOnlyRouting constant routes` ต้องไม่เหลือ)

- [ ] **Step 6: Commit**
  ```bash
  git add constant routes/system-admin/workflow messages
  git commit -m "feat(workflow): เงื่อนไข routing เลือกยอดตามชนิด Disposal ใช้ NBV ราคาขาย หรือราคาทุน"
  ```

### Task 5: ตรวจมือในเบราว์เซอร์ (ต้องมี BE branch รันในเครื่อง)

ไม่มี commit — รายงานผลให้ผู้ใช้

- [ ] รัน BE branch ในเครื่อง (migration ของ Task 1 ต้องขึ้นกับ DB ที่ใช้ — **ถาม user ก่อน** ถ้า DB นั้นคือ dev ร่วม: `local-backend-is-shared-dev-db`) แล้ว `VITE_DEV_PROXY_TARGET=<backend> bun dev`
- [ ] System Admin › Workflow: เห็นการ์ดและเมนู Asset Register / Asset Disposal · เปิดหน้ารายการทั้งสองได้ ไม่ตกไป `workflow/:id`
- [ ] สร้าง workflow Asset Disposal: กฎ routing เลือกได้แค่ Net book value / Disposal proceeds / Original cost · ตั้ง `between` บน NBV แล้วเห็นช่อง min/max · ขาด max → issue `noValue`
- [ ] Asset Register: เลือกได้แค่ Acquisition cost · PR ยังเห็น Total amount / Department / Category · AP Invoice ยังเห็น Total amount ป้ายเดิม
- [ ] เปิดใช้ workflow Asset Disposal เส้นที่สอง → ถูกบล็อกพร้อม hint · แก้ชื่อ/ลบ workflow asset ได้ ไม่ error
- [ ] เปิดฟอร์ม workflow ชนิด PR ใน network panel: ไม่มีคำขอไป `asset-register` / `asset-disposal`
- [ ] Default Setting › Asset: เห็นสองสวิตช์ใหม่ บันทึกได้ · สลับธีม dark อ่านออก

## Deploy (ไม่อยู่ในแผนนี้ — บันทึกไว้)

migration `20261203100000_asset_workflow_types` → BE micro-business + gateway → allowlist `workflow.findAllAssetRegister` + `workflow.findAllAssetDisposal` ทุก env → FE `vercel --prod`
