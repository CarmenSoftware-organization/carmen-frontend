# AI GRN OCR เป็น license add-on — design (ฉบับสั้น)

วันที่ 2026-12-01 · รีโป: `carmen-turborepo-backend` + `carmen-frontend`

## ทำไม

ขั้น "สแกนใบส่งของ" (ขั้น 2 ของ wizard `/procurement/goods-receive-note/from-po`,
งาน BE #1141 / FE #783) จะ**ขายเป็น add-on แยก** — BU ที่ไม่ได้ซื้อต้องใช้ไม่ได้จริง
และไม่ควรเห็นขั้นนี้เลย

ปัจจุบัน `POST /api/:bu_code/good-received-notes/ocr-match` ถูก license resolver
จับเป็น `procurement.goods_received_note` → BU ไหนมี GRN ก็สแกนได้ (ได้ AI ฟรี)

## เป้าหมาย / ไม่ใช่เป้าหมาย

- **เป้าหมาย:** gateway ตอบ 403 (license) ให้ ocr-match เมื่อ BU ไม่มี `ai.grn_ocr`;
  FE ซ่อนขั้นสแกน wizard เหลือ 2 ขั้น (เลือกผู้ขาย → เลือก PO) เหมือนก่อนมีฟีเจอร์
- **ไม่ใช่เป้าหมาย:** หน้าล็อก/ข้อความชวนซื้อ (ผู้ใช้เลือกซ่อนไปเลย) · ไม่แตะ path อื่นของ GRN
- **anti-goal:** ห้ามทำให้หน้า GRN ทั้งหน้าล็อก — ไม่ผูก leaf ใน `constant/module-list.ts`
  กับคีย์ใหม่ (ไม่งั้นทุก BU ที่ยังไม่ assign โดนล็อกทันทีที่ deploy)

## Approaches

1. **gateway บังคับผ่าน sub-path rule + FE ซ่อนขั้น** ← เลือกอันนี้
2. controller เช็ค license เอง — ตัดทิ้ง: มีตัวบังคับ license สองแบบ คนแก้ทีหลังหากฎไม่เจอ
3. FE ซ่อนอย่างเดียว — ตัดทิ้ง: ยิง API ตรงยังใช้ AI ได้ ขัดกับการขายเป็น add-on

## Design

### License key

`ai.grn_ocr` ใต้ root `ai` ที่มีอยู่แล้ว (บ้านของฟีเจอร์ AI ตั้งแต่ย้าย `ai.mcp`)
label **"AI GRN OCR"** · description เช่น "Scan delivery notes with AI to pre-fill GRN
received quantities" · `sort_order` 2002 · state `active`

### BE (`carmen-turborepo-backend`)

- `packages/prisma-shared-schema-backstage/prisma/seed.license-feature.data.ts` — เพิ่มแถว `ai.grn_ocr`
- `prisma/permission.route-map.ts` `SUB_PATH_RESOURCE_MAP` — เพิ่มกฎ `'app:good-received-notes'`
  prefix `ocr-match` → `ai.grn_ocr`, fallback `procurement.goods_received_note`
  (ท่าเดียวกับ `app:reports` → `report.history`) · ชั้นที่สองของ path อื่นเป็น id → ตก fallback
- `bun run generate:license-catalog` → `license-catalog.generated.ts` · `audit:license-catalog` ต้องผ่าน
- spec ของ `license-route-resolver` เพิ่มเคส ocr-match → `ai.grn_ocr` (ancestors `['ai']`)
  และ `good-received-notes/<id>` ยังเป็น `procurement.goods_received_note`
  — ⚠️ ตาม preference ผู้ใช้ข้ามการเขียนเทสต์ใหม่ได้; แต่ถ้า spec เดิมมี snapshot ของ map ต้องแก้ให้เขียว
- ต้องตรวจว่าการเพิ่มกฎ sub-path ไม่ทำให้ **permission** ของ ocr-match เปลี่ยน
  (`SUB_PATH_RESOURCE_MAP` ใช้ร่วมกับฝั่ง permission) — ถ้าเปลี่ยน ให้แยก map ฝั่ง license
  ออก หรือยืนยันว่า permission ของ endpoint นี้ยังเป็นของ GRN

### FE (`carmen-frontend`)

- `bun gen:license-fixture` (ตั้ง `BACKEND_REPO` ชี้ checkout ที่มีคีย์ใหม่) → `constant/__fixtures__/license-catalog.ts`
- `from-po-content.tsx`: `const { isLicensed } = useLicense(); const canScan = isLicensed("ai.grn_ocr")`
  - กรอง `STEPS` ตัดขั้น 2 ออกเมื่อ `!canScan`
  - เลขบน `StepperIndicator` ใช้ลำดับที่แสดง (1, 2) ไม่ใช่ค่า `step` ภายใน (ห้ามขึ้น 1, 3)
  - ปุ่ม Next ขั้น 1 → `canScan ? 2 : 3` · ปุ่ม Back จากขั้น 3 → `canScan ? 2 : 1`
  - คลิกแถบขั้นตอน (`handleStepChange`) ต้องไปไม่ถึงขั้น 2 เมื่อไม่มีสิทธิ์
  - ไม่ render `StepScanDeliveryNote` เลยเมื่อไม่มีสิทธิ์
- คีย์ภายใน `step` คงเป็น 1/2/3 เพื่อไม่แตะ logic อื่น
- `useLicense` fail-open (license ยังไม่มา / `LICENSE_ENFORCEMENT=false` → เห็นขั้นสแกน)
  ProfileGate รอ license ก่อน render แล้ว จึงไม่มีจังหวะขั้นกระพริบ
- พฤติกรรมเดิม "ซ่อนปุ่มสแกนเมื่อ `notConfigured`" คงไว้ (คนละเรื่อง: มี license แต่ env ไม่ได้ตั้ง AI)

### Deploy (ทุก env)

1. deploy BE (gateway)
2. `db:seed.license-feature`
3. assign `ai` + `ai.grn_ocr` ให้ BU ที่ซื้อ ที่ carmen-backstage (dev: กลุ่มทดสอบ เช่น FULL/TEST)
4. deploy FE ตามทันที — ระหว่าง 1→4 BU ที่ยังไม่ได้ assign จะเห็นปุ่มสแกนแต่ได้ error

## ที่เหลือให้ builder ตัดสิน

- ชื่อ/ตำแหน่งตัวแปร, ข้อความ description ภาษาอังกฤษของ feature
- จะ refactor การคำนวณ step ถัดไป/ก่อนหน้าเป็น helper หรือไม่
