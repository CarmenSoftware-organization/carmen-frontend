# GRN OCR ใบส่งของ — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **ข้ามขั้นเขียน/รันเทสต์ทั้งหมด** (ความต้องการของผู้ใช้): implement → typecheck → lint → commit ห้ามสร้างไฟล์ `*.test.ts`/`*.spec.ts` ใหม่ แต่ test suite เดิมต้องยังผ่านก่อน merge การตรวจด้วยมือ (curl / เบราว์เซอร์) ยังต้องทำ

**Goal:** เพิ่มขั้น "สแกนใบส่งของ" ใน wizard สร้าง GRN จาก PO ให้ AI (หรือ mock) เติมจำนวนรับ ติ๊กบรรทัด เตือนราคาไม่ตรง และแนบไฟล์ใบส่งของกับ GRN ที่สร้าง

**Architecture:** gateway เปิด route multipart ใหม่ ทำหน้าที่ดึงบรรทัด PO ค้างรับของ vendor (RPC เดิม) → เรียก AI service (HTTP `fetch`) หรือ mock → อัปโหลดไฟล์เข้า micro-file → คืนผล + `file_token` · FE แปลงผลเป็นการติ๊ก/จำนวนต่อแถวคลังด้วยฟังก์ชันล้วน แล้วส่งต่อฟอร์ม `/new` ผ่าน `grn-wizard-data` · ตอนสร้าง GRN สำเร็จ gateway สร้าง comment ระบบแนบ `file_token` เดิม (micro-business ไม่ต้องแก้)

**Tech Stack:** NestJS gateway + `@repo/rpc-client` / `@repo/rpc-contract` / `@repo/error-catalog` / `@repo/nest-result` · React 19 + React Router 7 + TanStack Query + RHF + use-intl

**Spec:** `docs/superpowers/specs/2026-12-01-grn-ocr-delivery-note-design.md` (§6 สัญญา AI, §7 การแปลงผล FE, §10–12 การตัดสินภายหลัง) · สัญญาฉบับคุยกับทีม AI: Google Doc "AI Service — สัญญา API สแกนใบส่งของจับคู่ PO (GRN) v0.2"

**Repos / branches:** `carmen-turborepo-backend` (Task 1–3) และ `carmen-frontend` (Task 4–6) ใช้ branch ชื่อ `feature/grn-ocr-delivery-note` ทั้งสอง repo (FE มีอยู่แล้ว) · ย่อ `G` = `apps/backend-gateway/src`

## Global Constraints

- AI เติม **จำนวนรับเท่านั้น** ห้ามแตะ `unit_price` / ส่วนลด / VAT ของ GRN
- ไม่คิด AI credit ในเฟสนี้ — ไม่เรียก `AiCredits.*`
- ไฟล์: JPG / PNG / PDF, ≤ 10 MB, ≤ 10 หน้า (PDF) · ส่งเป็น multipart ไม่ใช่ base64 ใน JSON (ระหว่าง gateway→micro-file ใช้ `Files.upload` แบบเดิมได้)
- `po_lines` ≤ 300 แถว เกิน → `422 OCR_TOO_MANY_PO_LINES`
- timeout เรียก AI 90s (gateway) · FE รอ 120s
- env gateway: `AI_OCR_MODE` (`mock` | `live`, default `mock`), `AI_OCR_SERVICE_URL`, `AI_OCR_SERVICE_KEY` (default `''`) — `live` + URL ว่าง → `503 AI_OCR_NOT_CONFIGURED`
- api_name ใหม่: `goodReceivedNote.ocrMatch` (ต้องเติม allowlist ของ env ที่ไม่ allow_all ก่อน FE ขึ้น — ไม่งั้นผู้ใช้โดน 401 → logout)
- ข้อความ FE ใหม่ทั้ง `messages/en.json` และ `messages/th.json` ห้ามมี `{{}}` หรือ `<คำ>` ในข้อความ
- สีสถานะ: ข้อความใช้ `text-success-ink` / `text-warning-ink` / `text-destructive` ไม่ใช่ `text-success`; ต้องอ่านออกทั้ง light/dark
- commit message ภาษาไทย

## Review Focus

ตรวจด้วยมือ (ไม่มีเทสต์ใหม่) — reviewer ต้องไล่ผ่านทั้ง 5 ข้อ:

1. **บรรทัด PO เดียวกระจายหลายคลัง + AI qty น้อยกว่ายอดค้างรวม** → คลังแรกเต็มตาม `remain_qty` คลังหลังได้ส่วนที่เหลือ/0 ไม่ใช่ทุกคลังได้ค่าเดียวกัน (`applyOcrResult`, Task 4)
2. **AI qty เกินยอดค้างรวม** → ทุกคลังเต็มยอดค้าง + มีคำเตือนเกินยอดพร้อมจำนวนส่วนเกิน ไม่เติมเกินเงียบ (Task 4/5)
3. **เปลี่ยนผู้ขายหลังสแกน / กดข้ามหลังสแกน** → ผลสแกน ป้าย และ `ocr` ใน wizard data ถูกล้าง ไม่ติดไปใบของผู้ขายอื่น (Task 5)
4. **ผู้ใช้ติ๊ก/ยกเลิกเองหลังผล AI แล้วกดยืนยัน** → ใช้ selection ล่าสุดของผู้ใช้ จำนวนของบรรทัดที่ผู้ใช้ติ๊กเพิ่ม (AI บอก `not_found`) กลับเป็นค่าตั้งต้นเดิม ไม่ใช่ 0 (Task 4)
5. **สร้าง GRN สำเร็จแต่แนบไฟล์ล้ม** (token ผิด BU / micro-file ล่ม) → ตอบ 201 ปกติ log warn ไม่ rollback GRN (Task 3)

---

## Backend — `carmen-turborepo-backend`

### Task 1: สัญญา OCR, error codes, env และ mock

**Files:**
- Modify: `packages/error-catalog/src/catalog.ts` (+ `module.ts` ถ้าต้องเพิ่ม MODULE)
- Modify: `G/libs/config.env.ts` (schema บรรทัด ~70, `envConfig` บรรทัด ~382) · `apps/backend-gateway/.env.example`
- Create: `G/application/good-received-notes/ocr/ocr-match.types.ts`
- Create: `G/application/good-received-notes/ocr/ocr-mock.ts`

**Interfaces:**
- Produces:
  - `OcrPoLine`, `OcrMatchPayload` (request §6 ตรงตัว), `OcrLineResult`, `OcrMatchResult` (response §6) และ zod `OcrMatchResultSchema` สำหรับ parse response ของ service จริง
  - `OcrMatchResponseDto = OcrMatchResult & { file_token: string; file_name: string }` — สิ่งที่ gateway คืน FE
  - `buildMockOcrResult(payload: OcrMatchPayload, fileName: string): OcrMatchResult` — throw `OcrUnreadableError` เมื่อ `fileName` ขึ้นต้น `error-`
  - error catalog: `GRN_OCR_NOT_CONFIGURED` (503), `GRN_OCR_UNREADABLE_DOCUMENT` (422), `GRN_OCR_TOO_MANY_PO_LINES` (422), `GRN_OCR_INVALID_FILE` (415 ชนิด / 413 ขนาด-หน้า — แยกเป็นสอง entry ถ้า catalog ผูก status ต่อ entry), `GRN_OCR_SERVICE_FAILED` (502), `GRN_OCR_TIMEOUT` (504) พร้อม `message_en` / `message_th`

- [ ] **Step 1:** เพิ่ม error entries ตามแบบ `COMMON_NO_FILE_PROVIDED` (catalog.ts ~97) ข้อความไทยเช่น "อ่านใบส่งของไม่ออก ลองถ่ายใหม่ให้ชัดขึ้น" / "ยังไม่ได้เปิดใช้การสแกนใบส่งของ"
- [ ] **Step 2:** เพิ่ม env 3 ตัวใน `envSchema` (`AI_OCR_MODE: z.enum(['mock','live']).default('mock')`, อีกสองตัว `z.string().default('')`) และ expose ใน `envConfig` + `.env.example`
- [ ] **Step 3:** เขียน types + `OcrMatchResultSchema` ตาม §6 (ฟิลด์ `result` enum `match|not_match|not_found`, `price_check` enum `match|mismatch|absent`, `qty` number ≥ 0 ทศนิยมได้)
- [ ] **Step 4:** เขียน `buildMockOcrResult` ตาม spec §12: บรรทัด index 0 → `match` qty = `remain_qty`, `price_check: match` · index 1 → `not_match` qty = `remain_qty / 2` (ปัด 2 ตำแหน่ง), `price_check: mismatch`, `raw.unit_price = price - 1` · index 2 → `not_found` qty 0 · ที่เหลือ `match` · `unmatched_doc_lines` 1 รายการ "Soda 325ml" · `document.doc_no = "MOCK-" + วันที่ yyyyMMdd`, `doc_date` วันนี้ (UTC, `YYYY-MM-DD`), `vendor_match: true` · `pages_processed: 1` · ฟังก์ชันไม่หน่วงเวลาเอง (หน่วง 2s อยู่ที่ client ใน Task 2)
- [ ] **Step 5:** `cd apps/backend-gateway && bun run check-types && bun run lint` → ไม่มี error · `cd packages/error-catalog && bun run check-types` (หรือ root `bun run check-types`)
- [ ] **Step 6:** commit `feat(grn-ocr): สัญญา OCR, error code, env และ mock`

### Task 2: route `POST /api/:bu_code/good-received-notes/ocr-match`

**Files:**
- Create: `G/application/good-received-notes/ocr/ocr-client.ts` (live/mock)
- Create: `G/application/good-received-notes/ocr/ocr-match.service.ts`
- Modify: `G/application/good-received-notes/good-received-notes.controller.ts` (route ใหม่ — ประกาศ **ก่อน** route ที่มี `:id` ของ path เดียวกัน)
- Modify: `G/application/good-received-notes/good-received-notes.module.ts` (provider)
- Regenerate: `G/backstage/applications/app-api-catalog.generated.ts`

**Interfaces:**
- Consumes: Task 1 ทั้งหมด · RPC `PurchaseOrders.findAllForGrnByVendor` (`{vendor_id, user_id, bu_code, paginate, version}`) · RPC `Files.upload` (`{fileName, mimeType, buffer: base64, bu_code, user_id}` → `data.fileToken`)
- Produces:
  - HTTP: multipart field `file` (1 ไฟล์) + `vendor_id` → 200 `OcrMatchResponseDto` · error ตาม catalog
  - `OcrClient.match(payload: OcrMatchPayload, file: Express.Multer.File): Promise<Result<OcrMatchResult>>`
  - `OcrMatchService.match(bu_code: string, vendor_id: string, file: Express.Multer.File, user_id: string, tenant_id: string): Promise<Result<OcrMatchResponseDto>>`

- [ ] **Step 1: `OcrClient`** — อ่าน `envConfig.AI_OCR_MODE`
  - `mock`: รอ 2000ms แล้วคืน `buildMockOcrResult(payload, file.originalname)` (`OcrUnreadableError` → `GRN_OCR_UNREADABLE_DOCUMENT`)
  - `live`: URL ว่าง → `GRN_OCR_NOT_CONFIGURED` · `fetch(`${URL}/v1/delivery-note/match`, { method: 'POST', headers: { Authorization: `Bearer ${KEY}` }, body: FormData(file Blob + payload JSON string), signal: AbortSignal.timeout(90_000) })` แบบเดียวกับ `fetch` ใน `G/mcp/status-probe.service.ts:88` · abort → `GRN_OCR_TIMEOUT` · 422 `UNREADABLE_DOCUMENT` → `GRN_OCR_UNREADABLE_DOCUMENT` · status อื่นที่ไม่ใช่ 2xx หรือ `OcrMatchResultSchema` parse ไม่ผ่าน → `GRN_OCR_SERVICE_FAILED` (log body ตัดสั้น, ห้าม log key)
- [ ] **Step 2: `OcrMatchService.match`** ลำดับ:
  1. ตรวจ mimetype ∈ `image/jpeg`, `image/png`, `application/pdf` และขนาด ≤ 10 MB → ไม่ผ่าน `GRN_OCR_INVALID_FILE` · PDF นับหน้าด้วย `pdf-lib` (`PDFDocument.load(buffer, { ignoreEncryption: true }).getPageCount()` — ถ้า repo ยังไม่มี `pdf-lib` ให้เพิ่มใน gateway) > 10 → `GRN_OCR_INVALID_FILE`
  2. ดึง PO ของ vendor ด้วย `PurchaseOrders.findAllForGrnByVendor` วนหน้าละ 100 จนครบ `paginate.total` (ห้ามใช้ `perpage: -1`)
  3. แปลงเป็น `po_lines`: เฉพาะ PO และ detail ที่ `can_use !== false` · `remain_qty` = ผลรวม `locations[].remain_qty ?? order_qty` ของคลังที่ `can_use !== false` · ข้ามบรรทัดที่ `remain_qty <= 0` · `conversion_factor` = `order_unit_conversion_factor` · ไม่มีบรรทัดเหลือ → คืนผลว่าง (`lines: []`) โดยไม่เรียก AI · > 300 → `GRN_OCR_TOO_MANY_PO_LINES`
  4. `request_id = randomUUID()` · vendor `code/name/tax_id` เอาจากข้อมูล PO / vendor ที่มี (ไม่มี tax_id ได้ — ส่ง `null`)
  5. `OcrClient.match` → ล้มคืน error ทันที (ไม่อัปโหลดไฟล์)
  6. สำเร็จ → `Files.upload` (คัดแบบ `uploadFile` ใน `good-received-note-comments.service.ts:437` มาเป็น private method — ไม่ refactor ของเดิม) → แนบ `file_token`, `file_name` ลงผล
  7. log `request_id`, `pages_processed`, `bu_code`, จำนวน `po_lines` (ไว้คิด credit เฟสหน้า)
- [ ] **Step 3: route** — `@Post(':bu_code/good-received-notes/ocr-match')`, `@UseGuards(new AppIdGuard('goodReceivedNote.ocrMatch'))`, `@UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))`, `@HttpCode(200)` · Body `vendor_id` (zod uuid) · ใช้ permission เดียวกับ route create GRN (คัดชุด decorator สิทธิ์จาก create บรรทัด ~482) · `ExtractRequestHeader(req)` → `user_id`/`tenant_id` · `this.respond(res, result)` · ใส่ `@ApiOperation` + swagger multipart
- [ ] **Step 4:** regenerate catalog `bun run scripts/generate-app-api-catalog/run.ts` (root) แล้ว `bun run audit:app-api-catalog-drift` → ไม่มี drift
- [ ] **Step 5:** `bun run check-types && bun run lint` ใน `apps/backend-gateway` ผ่าน · `bun run test` ของ gateway ไม่แดงเพิ่มจากที่แดงอยู่บน main
- [ ] **Step 6: ตรวจมือ** (gateway local, `AI_OCR_MODE=mock`, BU ทดสอบ — dev DB เป็นของจริงร่วมกัน ห้ามสร้าง GRN ตอนตรวจ route นี้):
  `curl -s -X POST "$GW/api/$BU/good-received-notes/ocr-match" -H "Authorization: Bearer $TOKEN" -H "x-app-id: $APP" -F vendor_id=$VENDOR -F file=@note.jpg` → 200 มี `lines` ครบทุก `po_detail_id`, มี `file_token` · ไฟล์ชื่อ `error-x.jpg` → 422 `GRN_OCR_UNREADABLE_DOCUMENT` · ไฟล์ `.txt` → 415 · `AI_OCR_MODE=live` URL ว่าง → 503
- [ ] **Step 7:** commit `feat(grn-ocr): route สแกนใบส่งของจับคู่ PO (gateway)`

### Task 3: แนบไฟล์สแกนกับ GRN ตอนสร้าง

**Files:**
- Modify: `G/common/dto/good-received-note/good-received-note.dto.ts` (schema create บรรทัด ~175)
- Modify: `G/application/good-received-notes/good-received-notes.controller.ts` (handler `create` ~581) หรือ `good-received-notes.service.ts` (`create` ~184)

**Interfaces:**
- Consumes: `file_token` จาก Task 2 · RPC `GoodReceivedNoteComments.create`, `GoodReceivedNoteComments.addAttachment` (`attachments: UploadedAttachment[]`) · helper `tagAttachmentsByReference` (`G/common/helpers/tag-attachments-by-reference.ts:20`)
- Produces: payload create GRN รับ `ocr_scan_file_token?: string` (gateway **ตัดออกก่อน** ส่ง RPC `GoodReceivedNotes.create` — micro-business ไม่เห็นฟิลด์นี้) · หลังสร้าง GRN สำเร็จ มี comment `type: system` ข้อความ "ใบส่งของที่สแกนด้วย AI / Delivery note scanned by AI" แนบไฟล์นั้น

> ชื่อฟิลด์ใช้ `ocr_scan_file_token` (ไม่ใช่ `_file_id` ใน spec) เพราะ micro-file อ้างไฟล์ด้วย `fileToken`

- [ ] **Step 1:** เพิ่ม `ocr_scan_file_token: z.string().optional()` ใน create schema และแยกออกจาก `data` ก่อนส่ง RPC
- [ ] **Step 2:** หลัง create ได้ 201 และมี token: ตรวจว่า token เป็นไฟล์ของ `bu_code` นี้ด้วย RPC ของ micro-file ที่ scope ด้วย `bu_code` (เช่น `Files.presignedUrl` ที่ใช้อยู่ใน `good-received-notes.service.ts:950`) ไม่เจอ → log warn แล้วจบ · เจอ → สร้าง comment (ตรวจว่า `GoodReceivedNoteCommentCreateSchema` รับ `type: 'system'` และ attachments ได้หรือไม่ ถ้าไม่ได้ ให้ create comment ข้อความล้วนแล้วเรียก `addAttachment` ด้วย `{fileName, fileToken, contentType, size}`) → `tagAttachmentsByReference({ fileTokens: [token], reference_type: 'good_received_note', reference_id: grn.id, user_id, bu_code })`
- [ ] **Step 3:** ทั้งก้อนใน Step 2 อยู่ใน `try/catch` — ล้มแค่ log warn (`BackendLogger`) แล้วตอบ 201 ด้วยผลเดิม ห้ามทำให้ create ล้ม (Review Focus 5)
- [ ] **Step 4:** `bun run check-types && bun run lint` gateway ผ่าน
- [ ] **Step 5: ตรวจมือ** — ถามผู้ใช้ก่อนสร้าง GRN จริงบน dev DB · สร้าง GRN draft ด้วย curl ที่มี token จาก Task 2 → 201 และ `GET .../good-received-note-comments/<grn_id>` มี comment system พร้อมไฟล์ · token มั่ว → 201 และ log warn
- [ ] **Step 6:** commit `feat(grn-ocr): แนบใบส่งของที่สแกนเป็น comment ของ GRN ตอนสร้าง`

---

## Frontend — `carmen-frontend`

### Task 4: types, hook เรียกสแกน และฟังก์ชันแปลงผล

**Files:**
- Modify: `constant/api-endpoints.ts` (ใกล้ `GOODS_RECEIVE_NOTE_*` บรรทัด ~242)
- Create: `routes/procurement/goods-receive-note/from-po/grn-ocr.types.ts`
- Create: `routes/procurement/goods-receive-note/from-po/use-grn-ocr-match.ts`
- Create: `routes/procurement/goods-receive-note/from-po/apply-ocr-result.ts`

**Interfaces:**
- Consumes: response ของ Task 2 · `PoForGrn` / `PoGrnDetail` (`types/purchase-order.ts`) · `mapPoDetailToItems` (`grn-item-table.tsx:33`)
- Produces:
  - `API_ENDPOINTS.GOODS_RECEIVE_NOTE_OCR_MATCH(buCode)` → `/api/proxy/api/${buCode}/good-received-notes/ocr-match`
  - types `OcrLineResult`, `OcrMatchResponse` (ตรงกับ `OcrMatchResponseDto` — มี `file_token`, `file_name`)
  - `useGrnOcrMatch()` → `useMutation<OcrMatchResponse, ApiError, { file: File; vendorId: string; signal?: AbortSignal }>` · ส่ง `FormData` ผ่าน `httpClient.post(url, formData, { signal })` โดย signal = `AbortSignal.any([AbortSignal.timeout(120_000), signal])` เมื่อมี signal ของผู้เรียก
  - `ocrSelection(poList: readonly PoForGrn[], ocr: OcrMatchResponse): Set<string>` — `po_detail_id` ที่ `result !== 'not_found' && qty > 0` และอยู่ใน `selectableDetailIds(poList)`
  - `ocrRowKey(detailId: string, locationId: string | null): string` → `${detailId}|${locationId ?? ''}`
  - `applyOcrToItems(items: GrnFormValues["items"], poList: readonly PoForGrn[], ocr: OcrMatchResponse): { items: GrnFormValues["items"]; aiQtyByRow: Record<string, number>; overByDetail: Record<string, number> }` — ใช้หลัง `mapPoDetailToItems` ใน `handleConfirm`

- [ ] **Step 1:** endpoint + types + hook ตามด้านบน (error ใช้ `ApiError.from(res, "Failed to scan delivery note")` เหมือน hook อื่น)
- [ ] **Step 2:** `applyOcrToItems` — สำหรับแต่ละ `po_detail_id` ที่มีผล AI และไม่ใช่ `not_found`: เอาแถวของ detail นั้นตามลำดับที่ปรากฏใน `items` (= ลำดับ `d.locations` ที่ `can_use`) เทจำนวน:
  ```
  left = ai.qty
  for row in rowsOfDetail:            // ลำดับเดิม
    cap = loc.remain_qty ?? loc.order_qty   (แถวไม่มีคลัง: cap = d.order_qty - d.received_qty)
    row.received_qty = min(left, cap); left -= row.received_qty
    row.received_base_qty = row.received_qty * (loc.request_base_factor ?? d.order_unit_conversion_factor)
    aiQtyByRow[ocrRowKey(...)] = row.received_qty
  if left > 0: overByDetail[detailId] = left
  ```
  บรรทัด `not_found` และบรรทัดที่ไม่มีผล AI → แถวคงค่าตั้งต้นของ `mapPoDetailToItems` (Review Focus 4) · ตัวเลขปัด 5 ตำแหน่ง (DB เป็น Decimal(20,5)) ห้ามปัดเป็นจำนวนเต็ม
- [ ] **Step 3:** `bun run typecheck && bunx eslint routes/procurement/goods-receive-note/from-po constant/api-endpoints.ts` ผ่าน
- [ ] **Step 4:** commit `feat(grn-ocr): hook สแกนใบส่งของและการเทจำนวนลงคลัง`

### Task 5: ขั้นสแกนใน wizard + ป้ายผลในรายการ PO

**Files:**
- Create: `routes/procurement/goods-receive-note/from-po/step-scan-delivery-note.tsx`
- Create: `routes/procurement/goods-receive-note/from-po/ocr-result-banner.tsx`
- Modify: `routes/procurement/goods-receive-note/from-po/from-po-content.tsx`
- Modify: `routes/procurement/goods-receive-note/grn-po-select-list.tsx` (prop ใหม่ optional — dialog เพิ่ม PO ในฟอร์มไม่ส่ง จึงหน้าตาเดิม)
- Modify: `messages/en.json`, `messages/th.json` (namespace `procurement.goodsReceiveNote`)

**Interfaces:**
- Consumes: Task 4 ทั้งหมด
- Produces:
  - `StepScanDeliveryNote({ vendorId, onResult(ocr: OcrMatchResponse), onSkip() })`
  - `GrnPoSelectList` prop ใหม่ `ocr?: { byDetail: ReadonlyMap<string, OcrLineResult>; overByDetail: Readonly<Record<string, number>> }`
  - `OcrResultBanner({ ocr })` — แสดง `unmatched_doc_lines` และ `vendor_match === false`
  - wizard data เพิ่ม `ocr?: { fileToken: string; docNo: string | null; docDate: string | null; aiQtyByRow: Record<string, number> }`

- [ ] **Step 1: wizard 3 ขั้น** — `STEPS` = ผู้ขาย (1) → สแกน (2, label key `wizardScanTitle`) → เลือก PO (3) · `LAST_STEP = 3` · ปุ่ม Next ของขั้น 1 ไปขั้น 2 · state `ocr: OcrMatchResponse | null` · `onResult` → `setOcr`, `setSelected(ocrSelection(poList, ocr))`, ไปขั้น 3 · `onSkip` → `setOcr(null)` ไปขั้น 3 · `handleSelectVendor` ที่เปลี่ยน vendor → `setOcr(null)` ด้วย (Review Focus 3) · ปุ่ม Back ของขั้น 3 กลับขั้น 2 · `isDirty` นับ `ocr` ด้วย
- [ ] **Step 2: `handleConfirm`** — หลัง `flatMap(mapPoDetailToItems)` ถ้ามี `ocr` → `applyOcrToItems` แล้วใส่ `items` ที่ได้ + `ocr: { fileToken, docNo: document.doc_no, docDate: document.doc_date, aiQtyByRow }` ลง `grn-wizard-data`
- [ ] **Step 3: `StepScanDeliveryNote`** — กล่องลากวาง + `<input type="file" accept="image/jpeg,image/png,application/pdf" capture="environment">` (มือถือเปิดกล้อง) · ตรวจชนิด/≤ 10 MB ฝั่ง FE ก่อนส่ง · ปุ่ม "ข้าม" (outline) กับ "สแกน" (primary ตัวเดียว) · ระหว่างรอ: spinner + ตัวนับวินาที + ปุ่ม "ยกเลิก" (abort ด้วย `AbortController`) ปุ่มสแกน disabled · error แยกข้อความตาม `code`: `GRN_OCR_NOT_CONFIGURED` → "ยังไม่เปิดใช้การสแกน" (ซ่อนปุ่มสแกน เหลือข้าม) · `GRN_OCR_UNREADABLE_DOCUMENT` → ให้เลือกไฟล์ใหม่ · `GRN_OCR_TOO_MANY_PO_LINES` → "ผู้ขายรายนี้มี PO ค้างเยอะเกินไป ให้เลือกเอง" · อื่น ๆ / timeout → "ลองใหม่" · ผลว่าง (`lines.length === 0`) → toast warning "ไม่มีรายการค้างรับ" แล้วไปขั้น 3
- [ ] **Step 4: ป้ายในรายการ PO** — ต่อบรรทัด detail ที่มีผล: ป้าย `match` (ตรง, `text-success-ink`) / `not_match` (ไม่ตรง, `text-warning-ink`) / `not_found` (ไม่พบในใบ, `text-muted-foreground`) + "ค้าง X → AI Y" + ไอคอนเตือนราคาเมื่อ `price_check === 'mismatch'` (tooltip "ในใบ {docPrice} / PO {poPrice}") + บรรทัดเตือน "เกินยอด PO {n}" เมื่อมีใน `overByDetail` · ห้ามใช้สีอย่างเดียวบอกสถานะ (มีข้อความในป้ายเสมอ) · ใช้ `Badge` ที่มีอยู่ ไม่ตั้งสี/ขนาดใหม่
- [ ] **Step 5: i18n** — เพิ่มคีย์ทั้ง en/th (title ขั้น, ปุ่ม, ป้าย 3 แบบ, ข้อความ error, banner) ใช้ ICU placeholder `{count}` เท่านั้น
- [ ] **Step 6:** `bun run typecheck && bunx eslint routes/procurement/goods-receive-note` ผ่าน · `bun test:run routes/procurement/goods-receive-note` ไม่แดงเพิ่ม
- [ ] **Step 7: ตรวจมือ** (backend local mock, skill `carmen-blue-ui-design`): สแกนไฟล์ปกติ → ไปขั้น 3 มีป้ายครบ 3 แบบ + ป้ายราคา + banner soda · ไฟล์ `error-a.jpg` → ข้อความอ่านไม่ออก · ข้าม → flow เดิม · เปลี่ยน vendor หลังสแกน → ผลหาย · มือถือ 375px + dark mode อ่านออก
- [ ] **Step 8:** commit `feat(grn-ocr): ขั้นสแกนใบส่งของใน wizard และป้ายผลต่อบรรทัด`

### Task 6: ส่งผลสแกนเข้าฟอร์ม GRN และแนบไฟล์ตอนบันทึก

**Files:**
- Modify: `routes/procurement/goods-receive-note/grn-form.tsx` (อ่าน `grn-wizard-data` บรรทัด ~76–85)
- Modify: `routes/procurement/goods-receive-note/use-grn-form-actions.ts` (payload create บรรทัด ~264–295)
- Modify: เซลล์จำนวนรับของตาราง GRN ใน `routes/procurement/goods-receive-note/grn-item-cells/` (เซลล์ `received_qty`) และ `grn-item-cards.tsx` ถ้าการ์ดแสดงจำนวนรับ
- Modify: `messages/en.json`, `messages/th.json`

**Interfaces:**
- Consumes: wizard data `ocr` จาก Task 5 · `ocrRowKey` จาก Task 4 · `ocr_scan_file_token` ของ Task 3
- Produces: create payload มี `ocr_scan_file_token` เมื่อมาจากการสแกน

- [ ] **Step 1:** เพิ่ม `ocr?` ใน type ของ `getSessionItem<...>("grn-wizard-data")` · ตอนตั้ง default: ถ้า `invoice_no` ว่างให้ใช้ `ocr.docNo` และ `invoice_date` ว่างให้ใช้ `ocr.docDate` (แปลงเป็นรูปแบบเดียวกับที่ช่องวันที่ใช้)
- [ ] **Step 2:** ส่ง `ocr.fileToken` ไปถึง `use-grn-form-actions` (prop/argument เดียวกับที่ส่ง `fromWizard`) แล้วใส่ `ocr_scan_file_token` ใน `raw` **เฉพาะตอน create** (ไม่ใช่ PATCH) · ล้างคีย์ wizard data ตามจุดเดิม (`removeSessionItem("grn-wizard-data")` บรรทัด ~448) ไม่ต้องเพิ่ม
- [ ] **Step 3:** ป้าย "จาก AI" เล็กข้างจำนวนรับ: แสดงเมื่อ `aiQtyByRow[ocrRowKey(row.purchase_order_detail_id, row.location_id)] === row.received_qty` (ผู้ใช้แก้ค่าแล้วป้ายหายเอง ไม่ต้องเก็บ state เพิ่ม) · ส่ง `aiQtyByRow` ผ่าน context/prop ที่ตารางใช้อยู่ ห้ามใส่ลงค่าในฟอร์ม (กัน `lineInputKey` / payload เพี้ยน) · ระวังกับดัก React Compiler ใน `routes/CLAUDE.md` ถ้าเซลล์อยู่ใน `DataGrid`
- [ ] **Step 4:** `bun run typecheck && bunx eslint routes/procurement/goods-receive-note` ผ่าน · `bun test:run routes/procurement/goods-receive-note` ไม่แดงเพิ่ม
- [ ] **Step 5: ตรวจมือ** (ถามผู้ใช้ก่อนกด Save จริงบน dev DB): สแกน → ยืนยัน → ฟอร์มมีจำนวนตาม AI + ป้าย "จาก AI" + invoice no/date เติมแล้ว · แก้จำนวน → ป้ายหาย · Save draft → GRN มี comment แนบใบส่งของ · รีเฟรชหน้า `/new` ก่อน Save → ข้อมูลยังอยู่ (wizard data รอดการรีเฟรชเหมือนเดิม)
- [ ] **Step 6:** commit `feat(grn-ocr): เติมผลสแกนในฟอร์ม GRN และแนบใบส่งของตอนบันทึก`

---

## Deploy (หลัง merge — ไม่อยู่ใน task)

1. ตั้ง env gateway (`AI_OCR_MODE=mock` บน dev จนกว่า service จริงพร้อม · prod ห้าม mock — ไม่ตั้ง = ไม่ปล่อยบน prod)
2. deploy backend gateway (CI backend อาจไม่รันเพราะ billing → SSH)
3. เติม allowlist `goodReceivedNote.ocrMatch` ใน env ที่ไม่ใช่ allow_all
4. FE `vercel --prod`
