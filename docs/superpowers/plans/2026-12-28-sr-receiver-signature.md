# ลายเซ็นผู้รับของในขั้น issue ของ SR — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ถ้าขั้น issue ของ SR เปิดสวิตช์ "ต้องมีลายเซ็นผู้รับ" การจ่ายของต้องมีผู้รับ 1–5 คนพร้อมชื่อและลายเซ็น ซึ่งบันทึกพร้อมการจ่ายในครั้งเดียว

**Architecture:** เว็บส่งชื่อกับ PNG base64 ไปใน `PATCH …/store-requisitions/:id/approve` เดิม · gateway ตรวจภาพ อัปโหลดเข้า micro-file แล้วส่งต่อเฉพาะ token · micro-business ตัดสินว่าบังคับหรือไม่จาก config ของขั้นปัจจุบัน แล้วเขียนแถวผู้เซ็นใน transaction เดียวกับการเลื่อนขั้นและตัดสต๊อก

**Tech Stack:** NestJS, Prisma 7, zod v4 (BE) · React 19, Vite, react-hook-form, react-signature-canvas, use-intl (FE)

**Spec:** `docs/superpowers/specs/2026-12-28-sr-receiver-signature-design.md`

## Global Constraints

- BE = `../carmen-turborepo-backend` · FE = repo นี้ · branch `feature/sr-receiver-signature` ทั้งคู่ (BE ยังต้องสร้างจาก `main`)
- **ไม่เขียนเทสต์ใหม่** (กติกาของผู้ใช้) · ทุก task จบด้วย type-check + lint · เทสต์เดิมต้องผ่านก่อน merge
- ผู้เซ็น 1–5 คน · ชื่อ trim แล้ว 1–100 ตัวอักษร · PNG ภาพละไม่เกิน 200 KB (204800 bytes) หลังถอด base64
- flag: `require_receiver_signature` · body และ response: `receivers` · error: `SR_RECEIVER_SIGNATURE_REQUIRED` (422)
- base64 ห้ามลง log และห้ามไปถึง micro-business
- สวิตช์ปิด = พฤติกรรมเดิมทุกประการ
- commit message ภาษาไทย · doc comment ของ BE สองภาษาตามไฟล์รอบข้าง · ห้าม push หรือ migrate ฐานจริงจนกว่าผู้ใช้สั่ง
- อย่าแตะ `bun.lock` และ `package.json` ที่ค้างแก้อยู่ใน FE

## Review Focus

ไม่มีเทสต์อัตโนมัติ แต่ละข้อจึงผูกกับขั้นตรวจมือใน Task 7:

1. admin เปิดสวิตช์ระหว่างที่ store keeper เปิดหน้าค้างไว้ → ได้ข้อความว่าต้องเซ็น และกด Issue อีกครั้งต้องเจอแผ่นเซ็น ไม่ใช่กล่องเดิม
2. หมุนจอหลังเซ็น → เส้นยังอยู่และไม่เบี้ยว
3. เน็ตหลุดหรือ timeout ตอนยืนยัน → ไม่ลบไฟล์ที่ใบอาจใช้ไปแล้ว และกดซ้ำแล้วไม่จ่ายซ้ำ (doc_version กันไว้)
4. ลบไฟล์ลายเซ็นจากหน้า Document → ถูกปฏิเสธพร้อมเหตุผล ไฟล์และแถวยังอยู่
5. ส่ง `stage_role: approve` ที่ขั้น issue ผ่าน API → ยังได้ 422

---

### Task 1 (BE): ตารางผู้เซ็น, error code และการกันลบไฟล์

**Files:**
- Modify: `packages/prisma-shared-schema-tenant/prisma/schema.prisma`
- Create: `packages/prisma-shared-schema-tenant/prisma/migrations/20261228120000_sr_receiver_signature/migration.sql`
- Modify: `packages/error-catalog/src/catalog.ts` + `packages/error-catalog/reference/*` (generate)
- Modify: `apps/micro-business/src/common/attachments/{attachment-table-map,file-usage,document-attachments.service}.ts`

**Interfaces — Produces:**
- model `tb_store_requisition_receiver`: `id`, `store_requisition_id` (FK), `sequence_no Int`, `name VarChar`, `signature_file_token VarChar`, `signed_at Timestamptz(6)`, `doc_version`, `created_*`, `updated_*`, `deleted_*` · index `(store_requisition_id)` · relation `tb_store_requisition_receiver[]` บน `tb_store_requisition`
- `ERROR_CATALOG.SR_RECEIVER_SIGNATURE_REQUIRED`
- `FileTokenCleanupMode` เพิ่ม `'protect'` · `FileUsageKind` เพิ่ม `'sr_receiver_signature'`

- [ ] **Step 1:** เพิ่ม model และ migration แบบเพิ่มตารางอย่างเดียว ใช้ทรงและหัว comment ของ `20261217120000_asset_register_photo` · ดูใน `packages/prisma-shared-schema-tenant/src/client.ts` ว่าตารางลูกของ SR ต้องลงทะเบียนอะไรไหม
- [ ] **Step 2:** `cd packages/prisma-shared-schema-tenant && bun run db:generate && bun run build` → ผ่าน
- [ ] **Step 3:** เพิ่ม error: id `makeId(MODULE.SR, 20)`, http 422
  - en: `The receiver must enter their name and sign before the items can be issued`
  - th: `ผู้รับของต้องใส่ชื่อและเซ็นก่อนจึงจะจ่ายของได้`
  - แล้วรัน `bun run gen:reference` ใน `packages/error-catalog`
- [ ] **Step 4:** เพิ่ม guard `{ model: 'tb_store_requisition_receiver', column: 'signature_file_token', kind: 'sr_receiver_signature', mode: 'protect', owner: { model: 'tb_store_requisition', idSql: 'store_requisition_id' }, labelColumn: 'sr_no' }`
- [ ] **Step 5:** ใน `tombstone()` หลังด่าน platform ให้หา token ที่อยู่ในแถว**ที่ยังไม่ถูกลบ**ของ guard แบบ `protect` แล้วใส่ `failed` ด้วยเหตุผล `file is kept as signature evidence` และเอาออกจาก `candidates` · ค้นไม่สำเร็จ = fail closed แบบด่าน platform · ลูป (c) ต้องข้าม `protect` ไม่งั้นตกไปที่ `nullColumnByFileToken`
- [ ] **Step 6:** `bun run check:attachment-map && bun run check-types && bun run lint:changed` → ผ่าน
- [ ] **Step 7:** Commit `feat(sr): ตารางผู้รับของ + error code + กันลบไฟล์ลายเซ็นจากหน้า Document`

### Task 2 (BE): micro-business บังคับและบันทึกลายเซ็น

**Files:**
- Modify: `apps/micro-business/src/common/workflow/workflow-orchestrator.service.ts` (`fetchStageDetail` ~576, ข้าง `resolveStageActionFlags` ~608)
- Modify: `apps/micro-business/src/common/workflow/workflow.types.ts` (`IWorkflowStage`)
- Create: `apps/micro-business/src/inventory/store-requisition/logic/sr-receiver.helper.ts`
- Modify: `…/store-requisition/logic/store-requisition.logic.ts` (`approve`), `store-requisition.service.ts` (`approve`, `findByIdWithin`), `dto/store-requisition.serializer.ts`

**Interfaces**
- Consumes: model, error จาก Task 1
- Produces:
  - `interface SrReceiverInput { name: string; signature_file_token: string }`
  - `WorkflowOrchestratorService.resolveReceiverSignatureRequired(workflowId: string | null, currentStage: string | null, userId: string, buCode: string): Promise<boolean>`
  - `checkReceivers(required: boolean, receivers: SrReceiverInput[] | undefined): Result<SrReceiverInput[]>`
  - RPC approve body รับ `receivers?: SrReceiverInput[]`
  - RPC findOne คืน `require_receiver_signature: boolean` และ `receivers: { name, signature_file_token, signed_at }[]`

- [ ] **Step 1:** `resolveReceiverSignatureRequired`: ไม่มี workflow หรือ stage → `false` · ค้น stage ไม่สำเร็จ (`fetchStageDetail` คืน null) → `true` (fail closed) · นอกนั้น `role === issue && require_receiver_signature === true`
- [ ] **Step 2:** `checkReceivers`: ไม่บังคับ → `Result.ok([])` (ทิ้งที่ client ส่งมา) · บังคับแต่ไม่มี, เกิน 5, ชื่อว่างหลัง trim หรือไม่มี token → `Result.errorFromCatalog(ERROR_CATALOG.SR_RECEIVER_SIGNATURE_REQUIRED)` · ผ่าน → คืนชื่อที่ trim แล้ว
- [ ] **Step 3:** `logic.approve` เรียกสองตัวนี้หลัง `checkStageActorAllowed` และก่อน `buildApproveWorkflow` โดยใช้ `workflow_current_stage` ของเอกสาร **ไม่ใช้ `stage_role` จาก body** · คืน `Result` ห้าม throw (logic ชั้นนี้ไม่มี `@TryCatch`)
- [ ] **Step 4:** `service.approve` รับ parameter ท้าย `issue?: { receivers: SrReceiverInput[] }` ส่งมาเมื่อขั้นปัจจุบันมี role `issue` เท่านั้น · ใน `runAtomic` ผ่าน `txp`: soft-delete แถวเดิมของใบ แล้วสร้างแถวใหม่ `sequence_no` เริ่มที่ 1, `signed_at` = เวลาเซิร์ฟเวอร์ค่าเดียวกันทุกแถว · array ว่าง = ล้างชุดเดิม · ขั้นอนุมัติอื่นไม่ส่ง parameter นี้ ข้อมูลเดิมจึงไม่ถูกแตะ
- [ ] **Step 5:** หลัง transaction สำเร็จ ลบไฟล์ของแถวเดิมด้วย `Files.delete` แบบ best effort (ล้มเหลว = log อย่างเดียว) · อ่าน token เดิมไว้ก่อน soft-delete
- [ ] **Step 6:** `findByIdWithin` include แถวที่ `deleted_at: null` เรียงตาม `sequence_no` คืนเป็น `receivers` (ลบ key ชื่อตารางออก) พร้อม `require_receiver_signature` · ประกาศทั้งสองใน `StoreRequisitionDetailResponseSchema`
- [ ] **Step 7:** `bun run check-types && bun run lint:changed` และ `cd apps/micro-business && bunx jest store-requisition workflow-orchestrator document-attachments` → เทสต์เดิมผ่าน
- [ ] **Step 8:** Commit `feat(sr): บังคับและบันทึกลายเซ็นผู้รับตอนจ่ายของ`

### Task 3 (BE): gateway รับภาพ อัปโหลด และคืนลิงก์

**Files:**
- Modify: `apps/backend-gateway/src/common/dto/store-requisition/stage-role/store-requisition-stage-role.dto.ts`, `…/store-requisition.serializer.ts`
- Create: `apps/backend-gateway/src/application/store-requisitions/receiver-signatures.ts`
- Modify: `…/store-requisitions/store-requisitions.service.ts` (`findOne`, `approve`), `swagger/request.ts`, `swagger/response.ts`

**Interfaces**
- Consumes: RPC shape จาก Task 2
- Produces (สัญญาให้ FE และ Flutter):
  - request `receivers?: { name: string; signature: string }[]` (base64 ไม่มี `data:` prefix)
  - response `require_receiver_signature: boolean`, `receivers: { name: string; signature_url: string | null; signed_at: string }[]`

- [ ] **Step 1:** เพิ่ม `ReceiversSchema` (1–5 รายการ, ชื่อ trim 1–100, signature เป็น base64 ที่ถอดแล้วขึ้นต้นด้วย PNG magic bytes `89 50 4E 47 0D 0A 1A 0A` และไม่เกิน 204800 bytes) เป็น optional ใน **ทั้ง** `ApproveByStageRoleIssueSchema` และ wrapper `ApproveStoreRequisitionByStageRoleDtoSchema`
- [ ] **Step 2:** ใน `receiver-signatures.ts` สร้าง
  - `uploadReceiverSignatures(rpc, receivers, ctx: { sr_id, user_id, bu_code }): Promise<Result<{ name: string; signature_file_token: string }[]>>` ใช้ `Files.upload` ชื่อไฟล์ `receiver-signature-<n>.png`, tag `{ reference_type: 'store_requisition', reference_id: sr_id }` · พลาดภาพใดภาพหนึ่ง = ลบภาพที่ขึ้นแล้วและคืน error (แบบ `preparation-step-images.service.ts:115`)
  - `deleteReceiverSignatures(rpc, tokens, user_id): void` best effort
- [ ] **Step 3:** `service.approve` อัปโหลดก่อน แล้วส่ง `receivers` ที่มีแต่ token · log payload **หลัง**แทนที่ base64 แล้วเท่านั้น · ใช้ `rpc.send` เพื่อดู status: 400–499 → ลบไฟล์ · status อื่นที่ไม่ใช่ 2xx หรือ exception → **ไม่ลบ** · ไม่มี `receivers` = เส้นทางเดิม
- [ ] **Step 4:** `service.findOne` แปลง token ของแต่ละแถวเป็น `signature_url` แบบ `resolveSignatureUrl` ของ `good-received-notes.service.ts:1079` แล้วลบ token ออก · ประกาศ field ใหม่ใน serializer และ swagger
- [ ] **Step 5:** `bun run check-types && bun run lint:changed` และ `cd apps/backend-gateway && bunx jest store-requisition` → เทสต์เดิมผ่าน
- [ ] **Step 6:** Commit `feat(sr): gateway รับลายเซ็นผู้รับตอนจ่ายของและคืนลิงก์ภาพ`

### Task 4 (FE): สวิตช์ในหน้า workflow

**Files:**
- Modify: `routes/system-admin/workflow/wf-form-schema.ts`, `wf-stage-general.tsx`, `messages/{en,th}.json`

**Interfaces — Produces:** `data.stages[].require_receiver_signature?: boolean`

- [ ] **Step 1:** ประกาศ `require_receiver_signature: z.boolean().optional()` ใน stage schema (ไม่ประกาศ = zod ตัดทิ้งแล้ว PUT ทับค่าหาย)
- [ ] **Step 2:** เพิ่ม `StageSwitchRow` แสดงเมื่อ `workflowType === WORKFLOW_TYPE.SR && currentRole === "issue"` และเพิ่ม path ใน `StageSwitchName` · โหมดดูแสดง yes/no ภายใต้เงื่อนไขเดียวกัน
- [ ] **Step 3:** Select ของ role: เปลี่ยนเป็นค่าที่ไม่ใช่ `issue` → `setValue(…require_receiver_signature, false, { shouldDirty: true })`
- [ ] **Step 4:** ข้อความใน `systemAdmin.workflow`
  - `requireReceiverSignature`: en `Require receiver signature` · th `ต้องมีลายเซ็นผู้รับ`
  - `requireReceiverSignatureHint`: en `The receiver signs and enters their name before items are issued. Keep this off if this business unit issues from the mobile app, which cannot capture signatures yet.` · th `ผู้รับต้องใส่ชื่อและเซ็นก่อนจ่ายของ ถ้า BU นี้จ่ายของผ่านแอปมือถือ ให้ปิดไว้ก่อน เพราะแอปยังไม่มีช่องเซ็น`
- [ ] **Step 5:** `bun run typecheck && bunx eslint routes/system-admin/workflow && bun test:run routes/system-admin/workflow` → ผ่าน
- [ ] **Step 6:** Commit `feat(workflow): สวิตช์ต้องมีลายเซ็นผู้รับที่ขั้น issue ของ SR`

### Task 5 (FE): ช่องเซ็นและรายการผู้เซ็นเป็นของกลาง

**Files:**
- Move: `routes/profile/signature-pad.tsx` → `components/share/signature-pad.tsx` (แก้ import ใน `routes/profile/signature-dialog.tsx` และเทสต์ที่ mock path เดิม)
- Create: `components/share/receiver-signature-list.tsx`
- Modify: `messages/{en,th}.json`

**Interfaces — Produces:**
- `interface ReceiverSignature { name: string; signature: string }` (base64 ไม่มี prefix)
- `ReceiverSignatureList` props `{ disabled?: boolean; onValidChange: (valid: boolean) => void }` · ref handle `{ getReceivers: () => ReceiverSignature[] | null }` (null = ยังไม่ครบ)

- [ ] **Step 1:** ย้าย pad และใช้พื้นสีขาวเสมอทั้งสองธีม (หมึกดำ)
- [ ] **Step 2:** ทำให้ pad รอดการหมุนจอ: เมื่อความกว้างกล่องเปลี่ยน เก็บ `toData()` → ตั้งขนาด canvas ใหม่ตาม devicePixelRatio → คูณ `x` ทุกจุดด้วย `กว้างใหม่/กว้างเดิม` → `fromData()` · ห้ามเรียกถ้าความกว้างเท่าเดิม (คีย์บอร์ดมือถือเปลี่ยนแค่ความสูง)
- [ ] **Step 3:** `ReceiverSignatureList`: เริ่ม 1 คน ชื่อว่าง · เพิ่มได้ถึง 5 · ปุ่มลบซ่อนเมื่อเหลือ 1 · key ด้วย id คงที่ ลบคนกลางแล้วลายเซ็นคนอื่นไม่สลับ · input ชื่อ `maxLength=100` · ปุ่มล้างต่อคน · `getReceivers` ย่อภาพลงครึ่งหนึ่งซ้ำจนไม่เกิน 200 KB
- [ ] **Step 4:** ข้อความใน namespace `common.receiverSignature`: `person` (`Receiver {n}` / `ผู้รับคนที่ {n}`), `name` (`Receiver name` / `ชื่อผู้รับ`), `sign` (`Sign here` / `เซ็นตรงนี้`), `clear` (`Clear` / `ล้าง`), `add` (`Add another receiver` / `เพิ่มผู้เซ็น`), `remove` (`Remove receiver {n}` / `ลบผู้รับคนที่ {n}`)
- [ ] **Step 5:** `bun run typecheck && bunx eslint components/share routes/profile && bun test:run routes/profile` → ผ่าน
- [ ] **Step 6:** Commit `feat(share): ช่องเซ็นและรายการผู้เซ็นเป็นของกลาง`

### Task 6 (FE): แผ่นรับของและการ์ดผู้รับในหน้า SR

**Files:**
- Create: `routes/store-operation/store-requisition/sr-receive-dialog.tsx`, `sr-receiver-card.tsx`
- Modify: `sr-form-dialogs.tsx`, `use-sr-form-actions.ts` (`handleIssue`), `use-sr.ts` (`SrActionPayload`), `sr-form.tsx`, `types/store-requisition.ts`, `types/document.ts`, `messages/{en,th}.json`

**Interfaces**
- Consumes: `ReceiverSignatureList`, `ReceiverSignature` (Task 5) · สัญญา API (Task 3)
- Produces: `handleIssue(receivers?: ReceiverSignature[]): void` · `StoreRequisition.require_receiver_signature?: boolean` · `StoreRequisition.receivers?: { name: string; signature_url: string | null; signed_at: string }[]`

- [ ] **Step 1:** เพิ่ม type และ `receivers?` ใน `SrActionPayload` · `handleIssue` ใส่ `receivers` ใน payload เมื่อมีเท่านั้น (การยิงซ้ำหลังเลือกวันที่ใช้ body เดิมอยู่แล้ว จึงได้ลายเซ็นเดิม)
- [ ] **Step 2:** `SrReceiveDialog`: หัวข้อ `Receive items` / `รับของ` + เลข SR · รายการเฉพาะบรรทัดที่ `stage_status` และ `current_stage_status` ไม่ใช่ reject และ `issued_qty > 0` พร้อมหน่วย · `ReceiverSignatureList` · ปุ่ม `Confirm receipt` / `ยืนยันรับของ` เปิดเมื่อ valid และไม่ pending · เต็มจอบนมือถือ เนื้อหาเลื่อนได้ ปุ่มยืนยันเห็นตลอด · แตะนอกแผ่นไม่ปิด
- [ ] **Step 3:** `sr-form-dialogs.tsx`: `require_receiver_signature` เป็นจริง → dialog นี้แทน `SrActionDialog` ของ issue และ**ไม่ปิดตอนกดยืนยัน** (สำเร็จแล้วหน้าเปลี่ยนไป list เอง ล้มเหลวแผ่นยังอยู่) · `SrDatePatternDialog` ต้องขึ้นทับและกดได้
- [ ] **Step 4:** เมื่อ error มี appCode `SR_RECEIVER_SIGNATURE_REQUIRED` ให้ invalidate query รายใบด้วย เพื่อให้กด Issue ครั้งถัดไปเจอแผ่นเซ็น โดยจำนวนที่กรอกค้างต้องไม่หาย · เพิ่มข้อความรหัสนี้ข้าง `SR_ISSUE_NOTHING_ISSUED` ทั้งสองภาษา (ใช้ข้อความจาก Task 1)
- [ ] **Step 5:** `SrReceiverCard` แสดงในหน้า SR เหนือแท็บรายการเมื่อ `receivers` ไม่ว่าง: หัวข้อ `Received by` / `ผู้รับของ`, ทุกคนตามลำดับพร้อมชื่อ ภาพบนพื้นขาว และเวลาตาม `dateTimeFormat`, ผู้จ่ายจาก `workflow_history` รายการล่าสุดที่ `current_stage` เป็นขั้นที่จ่าย · ภาพไม่มีหรือโหลดไม่ได้ → เหลือชื่อกับเวลา
- [ ] **Step 6:** เพิ่ม kind `sr_receiver_signature` ใน `types/document.ts` และป้าย `SR receiver signature` / `ลายเซ็นผู้รับของ SR` ข้าง `grn_signature`
- [ ] **Step 7:** `bun run typecheck && bunx eslint routes/store-operation && bun test:run routes/store-operation` → ผ่าน
- [ ] **Step 8:** Commit `feat(sr): ผู้รับเซ็นรับของตอนจ่าย และการ์ดผู้รับในหน้า SR`

### Task 7: ตรวจรับทั้งระบบ

**Files:** ไม่มีไฟล์ใหม่ แก้เฉพาะสิ่งที่ตรวจเจอ

- [ ] **Step 1:** BE `bun run check-types` + jest ของ gateway และ micro-business · FE `bun run typecheck && bun run lint && bun test:run` → ไม่มีรายการแดงใหม่เทียบกับ `main`
- [ ] **Step 2:** **ขออนุญาตผู้ใช้ก่อน** แล้ว migrate ฐาน dev (เป็นฐานร่วม) เฉพาะ BU ทดสอบ และรัน BE จาก branch
- [ ] **Step 3:** ตรวจมือ 6 ข้อใน spec §ตรวจรับ บน BU ทดสอบ (จ่ายของ = ตัดสต๊อกจริง ใช้ใบทดสอบเท่านั้น)
- [ ] **Step 4:** ตรวจมือ Review Focus 5 ข้อ
- [ ] **Step 5:** ดูหน้าจอ 5 ขนาดของ skill `carmen-blue-ui-design` ทั้งสองธีม และหน้าลายเซ็นโปรไฟล์ยังวาดและบันทึกได้
- [ ] **Step 6:** `trail check` ทั้งสอง repo แล้วรายงานผลและสิ่งที่ยังไม่ได้ตรวจ

## ลำดับปล่อย

migrate ทุก tenant → deploy BE → deploy FE · ไม่มี api_name ใหม่ · BU ที่จ่ายผ่าน Flutter ยังไม่เปิดสวิตช์จนกว่าแอปรองรับ
