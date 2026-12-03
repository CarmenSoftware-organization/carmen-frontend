# Workflow ชนิด Asset Register และ Asset Disposal — design

วันที่: 2026-12-03 · รีโป: `carmen-frontend` + `carmen-turborepo-backend`

## เจตนาและเหตุผล

ผู้ใช้ต้องการวางการตั้งค่า workflow อนุมัติให้ **ครบทุกเอกสารบัญชีก่อน** แล้วค่อยสร้างตัวเอกสารตามมาทีหลัง
ตอนนี้ AP Invoice / AP Payment / AR Invoice / AR Receipt / JV มี workflow แล้ว เหลือสองเอกสารของโมดูล Asset:
**Asset Register** (ขึ้นทะเบียนสินทรัพย์) และ **Asset Disposal** (ตัดจำหน่าย)

สภาพปัจจุบัน:
- FE: เมนู `/asset/register` และ `/asset/disposal` ยังเป็นหน้า mock (`routes/accounting/documents/accounting-document-*`)
- BE: **ยังไม่มีตารางสินทรัพย์ใน schema** มีแค่ helper ออกเลข `apps/micro-business/src/asset/asset.running-code.ts`

## เป้าหมาย

1. admin สร้าง/แก้/เปิดใช้ workflow ชนิด `asset_register` และ `asset_disposal` ได้ที่ System Admin › Workflow เหมือนชนิดบัญชีอื่นทุกอย่าง
2. เงื่อนไข routing เลือก "ยอดที่ใช้ตัดสิน" ได้ตามชนิด (ข้อ Routing ด้านล่าง)
3. มีคีย์ BU "ผู้สร้างอนุมัติเองได้" ของทั้งสองชนิดใน Default Setting ไว้ล่วงหน้า

## Non-goals

- ไม่สร้างตาราง/CRUD/หน้าจอของเอกสารสินทรัพย์ ไม่เปลี่ยนหน้า mock
- ไม่ทำ submit / approve / reject / send back ของเอกสาร (ไม่มีเอกสารให้ผูก)
- ไม่ refactor endpoint `findAllXxx` แยกต่อชนิดให้เป็นตัวเดียว (ทางเลือก B — ถ้าจะทำ แยกเป็นงานของตัวเอง)

## Anti-goals

- ห้ามทำให้ admin โดน logout: endpoint ใหม่ที่หน้า landing ยิงต้องอยู่ใน allowlist ก่อน FE ขึ้น
- ห้ามเปลี่ยนพฤติกรรม routing ของชนิดเดิม (PR/PO/SR/JV/AP/AR) แม้แต่ป้ายชื่อ

## Approaches ที่พิจารณา

- **A — เพิ่มสองชนิดตามแบบเดิมทุกจุด (เลือก)** เหมือนตอนเพิ่ม `ar_receipt`; จุด BE ที่ต้องค้นตารางเอกสารคืนค่าว่างไปก่อน
  ข้อดี: แบบเดียวกับ 8 ชนิดที่มี ตอนทำเอกสารจริงเติมแค่จุดที่ทำเครื่องหมายไว้ · ข้อเสีย: allowlist เพิ่ม 2 ตัวทุก env
- **B — รวม endpoint รายการ workflow เป็นตัวเดียวรับชนิดเป็นพารามิเตอร์ก่อน** ตัดทิ้ง: refactor แตะทั้ง 8 ชนิดเดิม + allowlist/permission ทุก env ใหญ่เกินขอบเขต
- (ตัดทิ้ง) เตรียม submit/approve ของเอกสารล่วงหน้า — ทำไม่ได้เพราะไม่มีตาราง

ผู้ใช้เลือก **A**

## การออกแบบ

### Backend (`carmen-turborepo-backend`)

1. **Migration** (`packages/prisma-shared-schema-tenant`): `ALTER TYPE "enum_workflow_type" ADD VALUE 'asset_register';` และ `'asset_disposal'`
   (แบบเดียวกับ `*_ar_receipt_workflow_type`) แล้ว regenerate client
2. **Stage role** — `workflow-stage-role.helper.ts`: ทั้งสองชนิดได้ `[create, approve]`
3. **เส้นเดียวต่อ BU** — เพิ่มทั้งสองชนิดใน `SINGLE_ACTIVE_WORKFLOW_TYPES` (`workflows.service.ts:122`)
4. **map ต่อชนิดที่ค้นตารางเอกสาร** ใน `apps/micro-business/src/master/workflows/workflows.service.ts` (entry ของ `ar_receipt` อยู่ราว ๆ บรรทัด 745 / 902 / 1008 / 1110 — หาใบ in_review, นับใบ,
   รายการใบ in_review, ชื่อตาราง): ใส่ entry ของสองชนิดที่คืน "ไม่มีใบ" (null / [] / ว่าง) พร้อมคอมเมนต์
   `TODO(asset-doc)` บอกว่าต้องเปลี่ยนเป็นตารางจริงเมื่อมีเอกสาร · ถ้า map ไหนเป็น `Partial` และไม่บังคับ entry
   ให้ builder ตัดสินว่าจะใส่ stub หรือปล่อยว่าง ขอแค่ผลลัพธ์คือ "ไม่มีใบค้าง ไม่ล็อกโครง และไม่ error"
5. **Gateway** — `config_workflows.controller.ts`: เพิ่ม `findAllAssetRegister` / `findAllAssetDisposal` ตามแบบ `findAllArReceipt`
   (route `asset-register` / `asset-disposal`, `AppIdGuard('workflow.findAllAssetRegister')` / `('workflow.findAllAssetDisposal')`)
   แล้วรัน generator ของ `app-api-catalog.generated.ts`
6. **คีย์ BU** — เพิ่มค่าคงที่ `ASSET_REGISTER_ALLOW_CREATOR_APPROVE_KEY = 'asset.register.allow-creator-approve'` และ
   `ASSET_DISPOSAL_ALLOW_CREATOR_APPROVE_KEY = 'asset.disposal.allow-creator-approve'` ใน `common/workflow/accounting-doc-workflow.ts`
   (ยังไม่มีผู้เรียก — เอกสารจริงจะใช้) · BE ไม่มีทะเบียน/validation ของคีย์ config ฝั่งนี้ — คีย์ AP/AR เดิมก็เป็นแค่ค่าคงที่
   คีย์จะเกิดเมื่อ admin บันทึกใน Default Setting ครั้งแรก จึงไม่ต้องลงทะเบียนเพิ่ม
7. **Routing ไม่ต้องแก้ตัวประเมิน**: `workflows.navigation.service.ts` อ่าน `requestData[rule.condition.field]` อยู่แล้วและไม่จำกัดค่า `field`
   ถ้า gateway DTO หรือ validation ที่ใดจำกัดค่า `field` เป็น enum ให้เพิ่มคีย์ใหม่ด้วย (builder ตรวจ)

### Frontend (`carmen-frontend`)

1. **ชนิด** — `types/workflows.ts` `WORKFLOW_TYPE.ASSET_REGISTER = "asset_register"`, `ASSET_DISPOSAL = "asset_disposal"`;
   `constant/workflow.ts` (`WF_ROW_TYPE`, `WORKFLOW_TYPES`, `WF_TYPE_I18N_KEY`, ตัวเลือก label)
2. **Caps** — `hasProducts: false`, `hasJvScope: false`, `canHidePrice: false`
3. **Routing fields ต่อชนิด** — แทน `totalOnlyRouting: boolean` ด้วยรายการ field ที่ชนิดนั้นเลือกได้ (ชื่อฟิลด์ใน caps เป็นของ builder)
   - PR/PO/SR: `total_amount`, `department`, `category` (เท่าเดิม)
   - JV / AP / AR: `total_amount` (เท่าเดิม)
   - Asset Register: `total_amount` — ป้าย **Acquisition cost** (ราคาทุนรวมของใบ) *[call ของผู้ออกแบบ]*
   - Asset Disposal: `net_book_value` (Net book value ณ วันตัดจำหน่าย), `proceeds_amount` (ราคาขาย/รายได้จากการจำหน่าย),
     `cost_amount` (ราคาทุนเดิม) — **ผู้ใช้สั่งให้เป็นตัวเลือกใน condition**; ชื่อคีย์เป็น call ของผู้ออกแบบ
   - ป้ายของ `total_amount` เปลี่ยนตามชนิดได้ (Asset Register = Acquisition cost) แต่ชนิดเดิมต้องเห็นป้ายเดิม
   - `between` และการตรวจ `wf-routing-utils.ts` (`noValue` ฯลฯ) ต้องใช้ได้กับคีย์ยอดเงินใหม่ทั้งสามเหมือน `total_amount`
     (ตอนนี้เช็ก `field === "total_amount"` ตรง ๆ — ให้เปลี่ยนเป็นเช็ก "เป็น field ยอดเงิน")
   - ยอดทั้งสามของ Disposal เป็นสกุลเงินหลักของ BU เหมือน `total_amount` — ใช้รูปแบบตัวเลข/ช่องกรอกเดียวกัน ไม่ต้องมีป้ายสกุลเงินเพิ่ม *[call ของผู้ออกแบบ]*
   - workflow ที่บันทึกไว้แล้วมี field ที่ไม่อยู่ในรายการของชนิด → แสดงคีย์ดิบเป็นค่าที่เลือกอยู่ ไม่ลบทิ้งเงียบ ๆ
     และไม่ต้องใส่ลงในรายการตัวเลือก *[call ของผู้ออกแบบ]*
4. **API + hooks** — `hooks/use-workflow.ts` เพิ่ม slug `asset-register` / `asset-disposal`, `useAssetRegisterWorkflows`,
   `useAssetDisposalWorkflows` และรายการใน map ของหน้า landing
5. **Route** — `routes/router.tsx` `workflow/asset-register` และ `workflow/asset-disposal` **ก่อน** `workflow/:id`
6. **หน้า landing / หัวข้อ** — การ์ดใหม่สองใบ, `wf-component.tsx` title keys, `wf-role-colors.ts` `[create, approve]`
7. **เส้นเดียวต่อ BU** — `wf-new-form.tsx` เพิ่มสองชนิดในการบล็อก (ยิง query เฉพาะเมื่อฟอร์มเป็นชนิดนั้น ตามแบบเดิม)
8. **ล็อกโครง** — `wf-structure-lock-notice.tsx` `DOCUMENT_LIST`: **ไม่ใส่** สองชนิดนี้ (ยังไม่มีหน้ารายการเอกสาร →
   `getInProgressDocumentsHref` คืน `undefined`) และ `WF_STRUCTURE…` ข้อความของชนิดถ้าจำเป็น ใช้ข้อความกลาง
9. **Default Setting** — `company-profile-config-registry.ts` section `asset` เพิ่มสองคีย์ boolean default `false`
   ป้าย "Allow the creator to approve their own asset register / asset disposal"
10. **i18n** — `messages/en.json` + `messages/th.json` ทุกคีย์ใหม่ (ห้ามมี `{}` / `<คำ>` ในข้อความ)
11. **เมนู + License** — เพิ่ม `workflowAssetRegister` / `workflowAssetDisposal` ใน `subModules` ของ "workflow" ใน
    `constant/module-list.ts` (ต่อจาก `workflowArReceipt`, path `/system-admin/workflow/asset-register|asset-disposal`)
    ใช้ `licenseFeature: "system_admin.workflow"` และ `permission: PERMISSIONS.system_admin.workflow.view` เหมือน AP/AR ทุกตัว
    **ห้ามใช้ `accounting.asset`** — BU ที่มี license workflow แต่ไม่มี asset จะโดนล็อก (LICENSE_ENFORCEMENT เปิดทุก env)
    พร้อมป้ายเมนูใน i18n

### สัญญาต่อเอกสารในอนาคต (ต้องคงไว้ในสเปกของเอกสารสินทรัพย์)

- `requestData` ที่ส่งเข้า navigation ต้องมี **ทุก** field ที่เปิดให้เลือก: Register → `total_amount`;
  Disposal → `net_book_value`, `proceeds_amount`, `cost_amount` — field ที่ขาดทำให้เงื่อนไขเป็นเท็จเงียบ ๆ
  (เหมือนปัญหา `category` ที่ TODO ใน `workflows.navigation.service.ts:483`)
- เติม entry จริงในจุด `TODO(asset-doc)` ของ `workflows.service.ts` และ `DOCUMENT_LIST` ฝั่ง FE

## Deploy

migration → BE (micro-business + gateway) → allowlist `workflow.findAllAssetRegister` + `workflow.findAllAssetDisposal`
ทุก env (หน้า landing ยิงทุกการ์ด — ขาด = admin โดน logout) → FE (`vercel --prod`)

## Testing

ตาม preference ของผู้ใช้: ไม่เขียน test ใหม่ระหว่างทำแผน — รัน typecheck + lint + suite เดิมให้ผ่าน
(`wf-menu.test.ts`, `wf-form-schema.test.ts` ฯลฯ อาจต้องอัปเดตค่าที่คาดไว้) และตรวจมือในเบราว์เซอร์:
สร้าง workflow สองชนิด, ตั้งเงื่อนไขทั้งสาม field ของ Disposal, เปิดใช้เส้นที่สองแล้วถูกบล็อก

## เหลือให้ builder

ชื่อฟิลด์ใน caps, การจัดไฟล์/ฟังก์ชันช่วย, ลำดับ commit, ข้อความ i18n ภาษาไทย
