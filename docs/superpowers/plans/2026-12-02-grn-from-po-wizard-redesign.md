# GRN from PO wizard (เลือก PO ก่อนสแกน) — FE Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เปลี่ยน wizard สร้าง GRN จาก PO เป็น ผู้ขาย → เลือกหัว PO → หน้ารายการจัดตามสินค้า (สแกน/กรอก/FOC/ส่วนต่าง/add PO) → Confirm

**Architecture:** logic ทั้งหมดของหน้ารายการเป็น pure function ไฟล์เดียว (`review-model.ts`) — component แค่แสดงผลและเก็บ
state แก้ไขของผู้ใช้ · ผลสแกนถูก "เทใหม่ตาม delivery date" ก่อนส่งเข้า `applyOcrToItems` ตัวเดิม (ไม่แก้ตัวเดิม) ·
ส่งต่อฟอร์มผ่าน `grn-wizard-data` รูปเดิม

**Tech Stack:** React 19 + React Compiler, React Router 7, TanStack Query, use-intl (`messages/en.json` · `messages/th.json`), shadcn/ui

**Spec:** `docs/superpowers/specs/2026-12-02-grn-from-po-wizard-redesign-design.md`

## Global Constraints

- **ไม่เขียนเทสใหม่** (ความต้องการของผู้ใช้) — ทุก task จบด้วย `bun run typecheck` + `bunx eslint <ไฟล์ที่แตะ>` + commit; เทสเดิมต้องผ่าน: `bun test:run routes/procurement/goods-receive-note`
- commit message เป็นภาษาไทย
- ไฟล์ใหม่อยู่ใน `routes/procurement/goods-receive-note/from-po/` (colocated, ไม่มี index barrel) · ห้าม import ข้าม module
- `GrnPoSelectList` / `grn-po-select-dialog.tsx` **ห้ามแก้พฤติกรรม** — ฟอร์ม GRN ยังใช้ (add PO แบบ manual)
- license `ai.grn_ocr` ซ่อนแค่ปุ่มสแกน (`useLicense().isLicensed`) — ห้ามผูกกับเมนู/route
- AI ไม่เติมราคา และไม่แบ่งลงคลัง — FE แบ่งลงคลังด้วย `applyOcrToItems` เดิม
- ข้อความแปล: ห้ามมี `{{` `}}` หรือ `<คำ>` (ICU) · ใช้ `text-success-ink`/`text-warning-ink` สำหรับข้อความสถานะ · ไม่ตั้งขนาดตัวอักษรนอก ladder · ต้องอ่านออกทั้ง light/dark
- ตารางที่ใส่ `"use no memo"` ต้อง `useMemo` data/columns เอง (learning ของ repo)
- กลุ่มสินค้า key = `${product_id}|${order_unit_id}` · ตัวเลขระดับสินค้าเป็นหน่วยสั่งซื้อ
- ลำดับเท: `delivery_date` → `order_date` → `po_no` (เก่าก่อน) · ส่วนเกินทุกบรรทัดลงบรรทัดสุดท้าย

## Review Focus

1. ผู้ขายที่มี PO ค้างหลายสิบใบ: ขั้นเลือก PO ต้องโหลดไว/ค้นได้ และหน้ารายการแสดงแค่ PO ที่ติ๊ก (ไม่ใช่ทุกใบ)
2. สินค้าเดียวกันใน 2 PO ที่ delivery date เท่ากัน: เทตาม `order_date` แล้ว `po_no` แบบคงที่ (ไม่สลับไปมาระหว่าง render)
3. ย้อนจากขั้น 3 ไปขั้น 2 แล้วกลับมาโดยไม่เปลี่ยน PO: ผลสแกนและตัวเลขที่กรอกต้องอยู่ครบ; เปลี่ยน PO แล้ว: ผลสแกนหาย ตัวเลขของบรรทัดที่ยังอยู่คงไว้
4. แถวคลังที่ `request_unit_id` ≠ order unit: ส่วนต่างต้องแปลงหน่วยก่อนรวม ไม่เอาตัวเลขต่างหน่วยมาบวกกันตรง ๆ
5. Confirm โดยทุกแถวเป็น 0: ปุ่ม disabled — ไม่สร้าง session data ว่าง

---

### Task 1: review-model — logic ล้วนของหน้ารายการ

**Files:**
- Create: `routes/procurement/goods-receive-note/from-po/review-model.ts`

**Interfaces:**
- Consumes: `PoForGrn`, `PoGrnDetail` (`@/types/purchase-order`), `GrnFormValues` (`../grn-form-schema`), `mapPoDetailToItems` (`../grn-item-table`), `applyOcrToItems`, `ocrRowKey` (`./apply-ocr-result`), `OcrMatchResponse`, `OcrLineResult` (`./grn-ocr.types`), `isDetailUsable` (`../grn-po-usable`)
- Produces:
  ```ts
  export type Item = GrnFormValues["items"][number];
  export type RowEdit = { received_qty?: number; foc_qty?: number };
  export type Edits = Record<string, RowEdit>; // key = ocrRowKey(detailId, locationId)

  export interface ReviewLine {           // บรรทัด PO หนึ่งบรรทัดในหน้า
    po: PoForGrn; detail: PoGrnDetail; rows: Item[]; ocr?: OcrLineResult;
  }
  export interface ProductGroup {
    key: string; productName: string; orderUnitName: string;
    lines: ReviewLine[];        // เรียงตามลำดับเท
    remainTotal: number;        // หน่วยสั่งซื้อ
    docQty: number | null;      // null = ยังไม่สแกน
    receivedTotal: number;      // รับ + FOC ทุกแถว แปลงเป็นหน่วยสั่งซื้อ
    diff: number | null;        // docQty - receivedTotal; null ถ้ายังไม่สแกน
  }

  export const lineOrder: (a: {po: PoForGrn; detail: PoGrnDetail}, b: {po: PoForGrn; detail: PoGrnDetail}) => number;
  export function reallocateOcr(pos: readonly PoForGrn[], detailIds: ReadonlySet<string>, ocr: OcrMatchResponse): OcrMatchResponse;
  export function buildReviewRows(pos: readonly PoForGrn[], detailIds: ReadonlySet<string>, ocr: OcrMatchResponse | null, edits: Edits): Item[];
  export function groupByProduct(pos: readonly PoForGrn[], detailIds: ReadonlySet<string>, rows: readonly Item[], ocr: OcrMatchResponse | null): ProductGroup[];
  export function addCandidates(allPos: readonly PoForGrn[], detailIds: ReadonlySet<string>, group: ProductGroup): ReviewLine[];
  export function fillShortfall(line: ReviewLine, shortfall: number): Edits;
  export function rowsToConfirm(rows: readonly Item[]): Item[];
  ```

- [ ] **Step 1: เขียน `lineOrder`** — เทียบ `po.delivery_date` → `po.order_date` → `po.po_no` (string compare; ค่าว่าง/null ไปท้าย) → `detail.sequence_no`

- [ ] **Step 2: เขียน `reallocateOcr`** — สำหรับแต่ละกลุ่ม `product_id|order_unit_id` ในบรรทัดที่อยู่ใน `detailIds`: total = ผลรวม `ocr.lines[].qty` ของบรรทัดในกลุ่มที่ไม่ใช่ `not_found` → เรียงด้วย `lineOrder` → เติมทีละบรรทัดเต็ม remain (remain = ผลรวม `usableLocations` `remain_qty ?? order_qty`, ไม่มีคลัง = `order_qty - received_qty`) → เศษที่เหลือบวกบรรทัดสุดท้าย · คืน `ocr` ใหม่ที่ `lines[].qty` ถูกแทน (บรรทัดที่ได้ > 0 แต่เดิมเป็น `not_found` → `result: "not_match"`, บรรทัดที่ได้ 0 คง `result` เดิม) · บรรทัดของ `ocr.lines` ที่ไม่อยู่ใน `detailIds` ทิ้ง · ปัด 5 ตำแหน่งแบบ `round5` ใน `apply-ocr-result.ts`

- [ ] **Step 3: เขียน `buildReviewRows`** — base = `mapPoDetailToItems` ของทุก detail ใน `detailIds` (ข้ามที่ `!isDetailUsable`) เรียงตาม `lineOrder` → ถ้ามี ocr: `applyOcrToItems(base, pos, reallocateOcr(...)).items` แล้วแถวที่ไม่มีใน `aiQtyByRow` ตั้ง `received_qty: 0` (= ไม่อยู่ในใบส่งของ) → ทับด้วย `edits[ocrRowKey(...)]` (`received_qty`, `foc_qty`; ถ้าเปลี่ยน `received_qty` ให้คิด `received_base_qty` ใหม่ด้วย factor แบบเดียวกับ `applyOcrToItems`) · ไม่มี ocr = ค่าตั้งต้นของ `mapPoDetailToItems` (ยอดค้าง) ทับด้วย edits · FOC unit: ถ้า `foc_qty > 0` และ `foc_unit_id` ว่าง ให้ `foc_unit_id = received_unit_id`, `foc_unit_conversion_factor` = factor ของแถว

- [ ] **Step 4: เขียน `groupByProduct`** — จัดกลุ่มตาม key, `lines` เรียง `lineOrder`, `docQty` = ผลรวม `ocr.lines[].qty` (ดิบจาก AI ก่อนเทใหม่ — รวมส่วนเกิน) ของบรรทัดในกลุ่ม หรือ 0 ถ้าสแกนแล้วไม่เจอ, `null` ถ้า ocr เป็น null · แปลงแถวเป็นหน่วยสั่งซื้อ: `qty × (loc.request_base_factor ?? detail.order_unit_conversion_factor) / detail.order_unit_conversion_factor` · กลุ่มเรียงตาม `lineOrder` ของบรรทัดแรก

- [ ] **Step 5: เขียน `addCandidates`** — บรรทัดจาก `allPos` ที่ `product_id` และ `order_unit_id` ตรงกลุ่ม, ไม่อยู่ใน `detailIds`, `isDetailUsable`, remain > 0, PO สกุลเงินเดียวกับบรรทัดแรกของกลุ่ม · เรียง `lineOrder`

- [ ] **Step 6: เขียน `fillShortfall`** — เทส่วนต่างลงแถวคลังของบรรทัดตามลำดับ `detail.locations` แต่ละคลังไม่เกิน remain รวมไม่เกิน remain ของบรรทัด → คืน `Edits` ของแถวเหล่านั้น (`received_qty`) · ส่วนที่เทไม่หมดไม่ไปไหน (ยังเป็นส่วนต่างตาม spec)

- [ ] **Step 7: เขียน `rowsToConfirm`** — แถวที่ `received_qty > 0 || foc_qty > 0`

- [ ] **Step 8: ตรวจ**
  Run: `bun run typecheck && bunx eslint routes/procurement/goods-receive-note/from-po/review-model.ts`
  Expected: ไม่มี error

- [ ] **Step 9: Commit** — `git commit -m "feat(grn-wizard): logic หน้ารายการจัดตามสินค้า + เทผลสแกนตาม delivery date"`

---

### Task 2: ขั้นเลือก PO (หัวอย่างเดียว)

**Files:**
- Create: `routes/procurement/goods-receive-note/from-po/step-select-po.tsx`
- Modify: `messages/en.json`, `messages/th.json` (namespace `procurement.goodsReceiveNote`)

**Interfaces:**
- Produces:
  ```ts
  interface StepSelectPoProps {
    readonly poList: readonly PoForGrn[];
    readonly isLoading: boolean;
    readonly selected: ReadonlySet<string>;          // po.id
    readonly onChange: (next: Set<string>) => void;
  }
  export function StepSelectPo(props: StepSelectPoProps): JSX.Element;
  ```

- [ ] **Step 1: เขียน component** — ช่องค้นหา (กรอง `po_no` แบบ case-insensitive, client-side) + รายการแถวละ PO: checkbox · `po_no` · `order_date` · `delivery_date` · จำนวนบรรทัดที่ remain > 0 · `currency_code` · เรียง `delivery_date` เก่าก่อน · `!isPoUsable(po)` = checkbox disabled พร้อมเหตุผลแบบเดียวกับ `GrnPoSelectList` · loading/empty state ใช้ของที่ `GrnPoSelectList` ใช้ · จอแคบเป็นการ์ด (กล่อง < 900px ด้วย `useElementWidth` แบบ `grn-item-table.tsx`)
- [ ] **Step 2: เพิ่มคีย์แปล** `wizardSelectPoTitle` ("Select PO" / "เลือกใบสั่งซื้อ"), `wizardReviewTitle` ("Receive Items" / "รายการรับ"), `searchPoNo`, `poLineCount` (ICU plural `{count}`) ทั้ง en/th
- [ ] **Step 3: ตรวจ** `bun run typecheck && bunx eslint routes/procurement/goods-receive-note/from-po/step-select-po.tsx` → ไม่มี error
- [ ] **Step 4: Commit** — `feat(grn-wizard): ขั้นเลือกใบสั่งซื้อแบบหัวเอกสาร ค้นด้วยเลข PO`

---

### Task 3: สแกนเป็น dialog + ส่ง po_ids

**Files:**
- Modify: `routes/procurement/goods-receive-note/from-po/use-grn-ocr-match.ts` (ScanVars + formData)
- Rename+Modify: `from-po/step-scan-delivery-note.tsx` → `from-po/scan-delivery-note-dialog.tsx`

**Interfaces:**
- Produces:
  ```ts
  // use-grn-ocr-match.ts
  interface ScanVars { file: File; vendorId: string; poIds: readonly string[]; signal?: AbortSignal }
  // scan-delivery-note-dialog.tsx
  interface ScanDeliveryNoteDialogProps {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly vendorId: string;
    readonly poIds: readonly string[];
    readonly onResult: (ocr: OcrMatchResponse) => void;  // dialog ปิดตัวเองหลังเรียก
  }
  export function ScanDeliveryNoteDialog(props): JSX.Element;
  ```

- [ ] **Step 1: hook** — `poIds.forEach((id) => formData.append("po_ids", id))` ก่อน `file` (gateway เก่าทิ้ง field ที่ไม่รู้จัก)
- [ ] **Step 2: dialog** — ย้ายเนื้อหาเดิม (drop zone, ตัวนับวินาที, map error, abort) ใส่ `Dialog` · ถอด `onSkip` และปุ่มข้าม (ปิด dialog = ข้าม) · ปิด dialog ระหว่างสแกน = abort (ใช้ `abortRef` เดิม) · `useEffect` abort เมื่อ `vendorId` หรือ `poIds.join()` เปลี่ยน · ใช้ `git mv` เพื่อเก็บประวัติ
- [ ] **Step 3: ตรวจ** `bun run typecheck` — error ที่ `from-po-content.tsx` (import เดิม) ยอมรับได้ ปิดใน Task 5; ไฟล์อื่นต้องไม่มี error
- [ ] **Step 4: Commit** — `refactor(grn-ocr): สแกนใบส่งของเป็น dialog และส่งเฉพาะ PO ที่เลือก`

---

### Task 4: หน้ารายการจัดตามสินค้า + add PO

**Files:**
- Create: `routes/procurement/goods-receive-note/from-po/step-review-items.tsx`
- Create: `routes/procurement/goods-receive-note/from-po/add-po-line-dialog.tsx`
- Modify: `messages/en.json`, `messages/th.json`

**Interfaces:**
- Consumes: Task 1 (`ProductGroup`, `ReviewLine`, `Edits`, `addCandidates`, `fillShortfall`, `ocrRowKey`), `OcrResultBanner`, `OcrLineBadges` (ย้าย export จาก `grn-po-select-list.tsx` ถ้ายังไม่ export — แก้แค่ `export` ไม่แก้พฤติกรรม)
- Produces:
  ```ts
  interface StepReviewItemsProps {
    readonly groups: readonly ProductGroup[];
    readonly ocr: OcrMatchResponse | null;
    readonly vendorName?: string;
    readonly canScan: boolean;
    readonly onScan: () => void;
    readonly onEdit: (rowKey: string, edit: RowEdit) => void;
    readonly onAddLine: (line: ReviewLine, prefill: Edits) => void;
    readonly allPos: readonly PoForGrn[];
    readonly detailIds: ReadonlySet<string>;
  }
  export function StepReviewItems(props): JSX.Element;

  interface AddPoLineDialogProps {
    readonly open: boolean; readonly onOpenChange: (o: boolean) => void;
    readonly group: ProductGroup | null; readonly candidates: readonly ReviewLine[];
    readonly onPick: (line: ReviewLine) => void;
  }
  export function AddPoLineDialog(props): JSX.Element;
  ```

- [ ] **Step 1: StepReviewItems** — แถบบน: ปุ่ม "AI scan" (เฉพาะ `canScan`) + `OcrResultBanner` เมื่อมี ocr · ต่อกลุ่ม: แถวสรุป (ชื่อสินค้า · หน่วยสั่งซื้อ · ค้างรวม · เอกสาร · รับรวม · ต่าง; ต่าง > 0 = `text-warning-ink`, = 0 = `text-success-ink`, < 0 = ปกติ) + ปุ่ม `+ add PO` เมื่อ `addCandidates(...).length > 0` · ใต้กลุ่ม: แต่ละ `ReviewLine` (เลข PO · delivery date · ค้าง · `OcrLineBadges` ถ้ามี ocr) → แถวคลัง (ชื่อคลัง · ค้าง · ช่องรับ · ช่อง FOC · หน่วยรับ) — input ตัวเลข ≥ 0 ทศนิยมได้ เรียก `onEdit` ตอน change · ท้ายหน้า: `ocr.unmatched_doc_lines` เป็นรายการอ่านอย่างเดียว (text · qty · unit · unit_price) หัวข้อ "ไม่อยู่ในใบสั่งซื้อ — ไม่นำเข้า" · กลุ่มเยอะ: ไม่ virtualize (จำนวนบรรทัดถูกจำกัดด้วย PO ที่ผู้ใช้ติ๊กแล้ว)
- [ ] **Step 2: AddPoLineDialog** — รายการ candidates (เลข PO · delivery date · ค้าง) คลิกเลือก = `onPick(line)` แล้วปิด · `StepReviewItems` เรียก `onAddLine(line, group.diff && group.diff > 0 ? fillShortfall(line, group.diff) : {})`
- [ ] **Step 3: คีย์แปล** `aiScan`, `colRemainTotal`, `colDocQty`, `colReceivedTotal`, `colDiff`, `colReceive`, `colFoc`, `addPoLine`, `addPoLineTitle`, `unmatchedTitle`, `unmatchedHint` ทั้ง en/th
- [ ] **Step 4: ตรวจ** `bun run typecheck && bunx eslint routes/procurement/goods-receive-note/from-po/step-review-items.tsx routes/procurement/goods-receive-note/from-po/add-po-line-dialog.tsx` → ไม่มี error ในไฟล์เหล่านี้
- [ ] **Step 5: Commit** — `feat(grn-wizard): หน้ารายการรับจัดตามสินค้า มี FOC ส่วนต่าง และเพิ่มบรรทัด PO`

---

### Task 5: ต่อสาย FromPoContent

**Files:**
- Modify: `routes/procurement/goods-receive-note/from-po/from-po-content.tsx` (ทั้งไฟล์)
- Modify: `messages/en.json`, `messages/th.json` (ลบ `wizardPoTitle`/`wizardScanTitle` ถ้าไม่มีผู้ใช้อื่น — `trail grep` ก่อน)

**Interfaces:**
- Consumes: Task 1–4 ทั้งหมด

- [ ] **Step 1: state** — `step: 1|2|3` (ผู้ขาย · เลือก PO · รายการ, ทุก BU เห็น 3 ขั้น), `vendor`, `selectedPoIds: Set<string>`, `addedDetailIds: Set<string>`, `edits: Edits`, `ocr: OcrMatchResponse | null`, `ocrPoKey: string | null` (= `[...selectedPoIds].sort().join()` ตอนสแกน), `scanOpen`, `addGroup` · `detailIds` = ทุก detail ของ PO ที่เลือก ∪ `addedDetailIds` (useMemo) · `rows = buildReviewRows(...)`, `groups = groupByProduct(...)` (useMemo)
- [ ] **Step 2: transitions** — เปลี่ยนผู้ขาย: ล้างทุกอย่าง · ขั้น 2 → 3 (Next): disabled ถ้า `selectedPoIds.size === 0`; PO ต่างสกุลเงิน = `toast.warning(t("mixedCurrencyError"))` แล้วไม่ไป · เข้า 3 ด้วยชุด PO ≠ `ocrPoKey` → ล้าง `ocr` + `toast.info(t("scanClearedPoChanged"))` (เฉพาะเมื่อเคยมี ocr) และตัด `edits`/`addedDetailIds` ที่ไม่อยู่ใน `detailIds` ใหม่ · สแกนเสร็จ: `setOcr`, `setOcrPoKey`, ล้าง `received_qty` ใน `edits` (คง `foc_qty`) · `isDirty` = มีผู้ขาย
- [ ] **Step 3: confirm** — `items = rowsToConfirm(rows)`; ว่าง = ปุ่ม disabled · `setSessionItem("grn-wizard-data", …)` รูปเดิมทุกฟิลด์ (vendor/currency จาก PO ใบแรกที่เลือก) · `ocr` block เดิม โดย `aiQtyByRow` มาจาก `applyOcrToItems(base, pos, reallocateOcr(...)).aiQtyByRow` · `navGuard.leave(GRN_NEW_PATH, returnState?.state)` เหมือนเดิม
- [ ] **Step 4: footer/stepper** — `STEPS` = vendor/selectPo/review; ปุ่ม Back ทุกขั้น > 1, Next ที่ขั้น 1–2, Confirm ที่ขั้น 3; คง `DiscardDialog` สองตัวเดิม · อัปเดต JSDoc หัวไฟล์ให้ตรง flow ใหม่
- [ ] **Step 5: ตรวจทั้งหมด**
  Run: `bun run typecheck && bunx eslint routes/procurement/goods-receive-note && bun test:run routes/procurement/goods-receive-note`
  Expected: typecheck/lint ผ่าน, เทสเดิมผ่านทั้งหมด
- [ ] **Step 6: Commit** — `feat(grn-wizard): ลำดับใหม่ ผู้ขาย → เลือก PO → รายการรับ (สแกนในหน้า)`

---

### Task 6: ตรวจมือในเบราว์เซอร์

- [ ] **Step 1:** `bun dev` แล้วเปิด `/procurement/goods-receive-note/from-po` บน BU ที่มี PO ค้าง (T02 — ดู memory `t02-workflow-test-documents`)
- [ ] **Step 2:** ไล่ Review Focus 1–5 ทีละข้อ + กรอกมือโดยไม่สแกน → Confirm → ฟอร์ม `/new` มีเฉพาะแถวที่ > 0 พร้อม FOC
- [ ] **Step 3:** BU ไม่มี `ai.grn_ocr` → ไม่เห็นปุ่มสแกน · dark mode อ่านออก · จอ 390px/1366px ไม่ล้น
- [ ] **Step 4:** สแกนจริงถ้า dev gateway ต่อ mock (ชื่อไฟล์ mock ดู `ocr-mock.ts` ฝั่ง backend) — `po_ids` อยู่ใน request (Network tab)
- [ ] **Step 5:** รายงานผลให้ผู้ใช้ · ยังไม่ push/PR จนผู้ใช้สั่ง

---

**ถัดจากแผนนี้ (นอกขอบเขต):** gateway รับ `po_ids` + เพิ่ม `delivery_date`/`po_date` ใน `OcrPoLine` + mock ทำกติกาเท (carmen-turborepo-backend) และแจ้งสัญญาให้ทีม AI service — เขียนแผนแยกเมื่อ FE เสร็จ
