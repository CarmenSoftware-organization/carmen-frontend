# GRN: สแกนใบส่งของด้วย AI OCR เพื่อเติมจำนวนรับ — Design

**Date:** 2026-12-01
**Repos:** `carmen-frontend` (wizard สร้าง GRN จาก PO) · `carmen-turborepo-backend` (`backend-gateway`, `micro-business`, เรียก `micro-cluster` / `micro-file`) · AI OCR service (microservice ภายนอก — spec นี้กำหนดสัญญา API ให้)
**เกี่ยวข้อง:** AI Credit License (`carmen-backstage/docs/superpowers/specs/2026-11-19-ai-credit-license-design.md`) — spec นี้คือฟีเจอร์ OCR ข้อ 1 ของ spec นั้น แต่**ยังไม่ผูก credit** (ผู้ใช้สั่งข้าม)
**แทนที่:** ร่างสัญญา `/ai/po_check` ในเอกสาร "whiteboard 2" (Google Doc แท็บ AI)
**เอกสารคุยกับทีม AI Service:** Google Doc "AI Service — สัญญา API สแกนใบส่งของจับคู่ PO (GRN) v0.2" (`1etGq_w_-WGiRyc2D9jysEN3ZqCGTFh_bE4JzAmT9x-4`) — §6 ของ spec นี้ต้องตรงกับเอกสารนั้น

## 1. Intent

คนรับของที่หน้า `/procurement/goods-receive-note/from-po` ต้องนั่งเทียบใบส่งของ (ใบกระดาษ / PDF จากผู้ขาย) กับ PO ทีละบรรทัด
แล้วกรอกจำนวนที่รับจริงเอง งานนี้ให้ถ่ายรูปหรือแนบ PDF ใบส่งของ แล้ว AI อ่านและจับคู่กับบรรทัด PO ที่ยังค้างรับของผู้ขายรายนั้น
ติ๊กบรรทัดและเติม **จำนวนรับ** ให้ คนรับของแค่ตรวจแล้วยืนยัน — ไม่ต้องจำว่าใบส่งของนี้มาจาก PO ใบไหน

## 2. Goals / non-goals / anti-goals

**Goals**
- ขั้นใหม่ใน wizard ระหว่าง "เลือกผู้ขาย" กับ "เลือก PO": แนบรูป (jpg/png/heic→jpg) หรือ PDF หนึ่งไฟล์ → AI อ่าน → ขั้นเลือก PO มีบรรทัดถูกติ๊กและจำนวนเติมไว้แล้ว พร้อมป้ายผลต่อบรรทัด
- ขั้นสแกน **ข้ามได้เสมอ** — flow เดิม (ติ๊กเอง) ต้องทำงานเหมือนเดิมทุกอย่าง
- ราคา/ส่วนลดที่ AI อ่านได้ ใช้ **เทียบแล้วเตือน** เท่านั้น
- เก็บไฟล์ใบส่งของไว้ใน `micro-file` และ**แนบกับใบ GRN** ที่สร้างจากการสแกนนั้น (ผู้ใช้ตัดสิน 2026-12-01)
- มี **mock** ของ AI service ให้พัฒนาและทดสอบได้ก่อน service จริงพร้อม (ผู้ใช้ตัดสิน)

**Non-goals**
- AI ไม่เขียนทับ `unit_price`, ส่วนลด, VAT หรือฟิลด์ราคาใด ๆ ของ GRN — ราคามาจาก PO ที่อนุมัติแล้วเหมือนเดิม
- ปุ่มสแกนในฟอร์ม GRN (`/new`, หน้าแก้ไข) — อาจทำภายหลัง (ทาง 2 ที่ไม่ได้เลือก)
- งาน async / job queue — sync ไปก่อน (ดู §4)
- OCR ของ AP invoice / payment reconcile (feature enum อีกสองตัว) — spec แยก
- สร้างบรรทัด GRN จากสินค้าที่ไม่มีใน PO — แค่แจ้งเตือน
- **การคิด AI credit (reserve → commit/release, `ocr_grn_po_match`) — ผู้ใช้สั่งข้ามไปก่อน (2026-12-01)** ระบบ credit merge แล้ว (BE #1097) แต่เฟสนี้ไม่เรียก ต่อทีหลังได้ที่จุดเดียวใน gateway ก่อน/หลังเรียก AI

**Anti-goals** (ทำงานได้แต่ถือว่าล้มเหลว)
- จำนวนจาก AI ถูกใช้โดยคนไม่เห็นว่ามาจาก AI — ทุกบรรทัดที่ AI เติมต้องมีป้ายผลให้เห็นก่อนยืนยัน
- เติมจำนวนเกินยอดค้างรับของบรรทัด PO แบบเงียบ ๆ

## 3. Approaches

| ทาง | สรุป | ข้อดี | ข้อเสีย |
|---|---|---|---|
| **1. ขั้นสแกนใน wizard หลังเลือกผู้ขาย (เลือก)** | AI จับคู่กับ PO ค้างรับทุกใบของผู้ขาย แล้วติ๊ก+เติมจำนวน | แก้ปัญหาหลัก "ไม่รู้ว่ามาจาก PO ไหน"; ใช้ช่องทาง `grn-wizard-data` เดิม | ส่ง PO ค้างทั้งหมดของผู้ขายให้ AI — ผู้ขายที่ PO ค้างเยอะ prompt ใหญ่ |
| 2. ปุ่มสแกนในฟอร์ม GRN | เติมจำนวนเฉพาะบรรทัดที่เลือกไว้แล้ว | ง่ายกว่า ใช้กับใบที่บันทึกแล้วได้ | ผู้ใช้ต้องรู้ PO ก่อน — ตรงข้ามกับเหตุผลของงาน |
| 3. ทาง 1 แบบ async (job id + poll) | อัปโหลดแล้วถามสถานะ | ทน PDF หลายหน้าที่ช้าเกิน timeout | ต้องมีตาราง job + endpoint สถานะเพิ่ม |

**ผู้ใช้เลือกทาง 1 แบบ sync** (2026-12-01) ถ้าวัดแล้ว AI ช้าจริงค่อยขยับไปทาง 3 โดยหน้าจอไม่ต้องรื้อ

## 4. สิ่งที่ตัดสินแล้ว

- AI เติม **จำนวนรับเท่านั้น**; ราคา/ส่วนลดที่อ่านได้ → เทียบกับ PO และเตือนรายบรรทัด (ผู้ใช้ตัดสิน)
- ทาง 1, sync (ผู้ใช้ตัดสิน)
- ยังไม่คิด AI credit ในเฟสนี้ (ผู้ใช้ตัดสิน)
- ไฟล์ไม่ส่งเป็น base64 ใน JSON ผ่าน gateway — อัปโหลดแบบ multipart (เพดาน body JSON ของ gateway คือ 2mb และเป็นด่านตรวจขนาดด่านเดียว)

## 5. Flow

```
FE (ขั้นสแกน)
  └─ POST /api/{bu_code}/goods-received-note/ocr-match   multipart: file, vendor_id
       backend-gateway
         ├─ ตรวจไฟล์ (ชนิด, ขนาด ≤ 10 MB, หน้า ≤ 10)
         ├─ เก็บไฟล์ใน micro-file  → file_id
         ├─ RPC micro-business: ดึง PO ค้างรับของ vendor (ชุดเดียวกับ GET purchase-order/grn/vendor/:vendor_id ที่ wizard ใช้)
         ├─ HTTP → AI OCR service POST /v1/delivery-note/match  (timeout 90s)
         │   ล้ม/timeout → 502/504
         └─ ตอบ FE: ผลจับคู่ + file_id
FE
  └─ แปลงผล → selected set + จำนวนต่อแถวคลัง → ขั้นเลือก PO (มีป้ายผล) → ยืนยัน → grn-wizard-data → /new
```

**ที่วาง orchestration: `backend-gateway`** *(ผู้เขียน spec เลือก)* — gateway รับ multipart และคุยกับ micro-file อยู่แล้ว
และ AI service เป็น HTTP ภายนอก ไม่ใช่ RPC ภายใน ถ้าทีม backend ต้องการให้อยู่ `micro-business` ย้ายได้โดยสัญญากับ FE ไม่เปลี่ยน

**Gateway timeout:** endpoint นี้ต้องได้ timeout ≥ 120s ทั้งใน gateway และ `lib/http-client.ts` ฝั่ง FE (ค่า default ปัจจุบันให้ตรวจตอนทำ)

## 6. สัญญา API: gateway → AI OCR service

แทน `/ai/po_check` เดิม เหตุผลที่เปลี่ยน: JSON เดิมไม่ valid (product ซ้อนใน PO), ไม่มี id ที่ผูกกลับได้, ชื่อฟิลด์ปน (`qty`/`remain_receive`),
ให้ AI แบ่งจำนวนลงคลังทั้งที่ใบส่งของไม่มีข้อมูลคลัง, response ส่ง request กลับทั้งก้อน, รูปเป็น base64

`POST {AI_OCR_SERVICE_URL}/v1/delivery-note/match` — `multipart/form-data`, header `Authorization: Bearer {AI_OCR_SERVICE_KEY}`

- part `file`: ไฟล์ใบส่งของ
- part `payload` (JSON):

```json
{
  "request_id": "uuid (gateway สร้าง ใช้ไล่ log)",
  "bu_code": "T02",
  "locale": "th",
  "vendor": { "id": "uuid", "code": "V001", "name": "บริษัท เป๊ปซี่ฯ", "tax_id": "0105..." },
  "currency": { "code": "THB" },
  "po_lines": [
    {
      "po_detail_id": "uuid",
      "po_id": "uuid",
      "po_no": "PO2026120001",
      "product": { "id": "uuid", "code": "BEV-001", "name": "Pepsi 320 ml", "local_name": "เป๊ปซี่ 320 มล." },
      "order_unit": { "id": "uuid", "name": "Box", "conversion_factor": 24 },
      "base_unit": { "id": "uuid", "name": "Can" },
      "remain_qty": 47,
      "price": 15.00,
      "is_tax_included": false
    }
  ]
}
```

`remain_qty` = ยอดค้างรับรวมทุกคลังของบรรทัด PO (ผลรวม `locations[].remain_qty` ที่ `can_use`)
ส่งเฉพาะบรรทัดที่ `can_use` — บรรทัดที่รับไม่ได้ไม่ควรถูกจับคู่

**Response 200:**

```json
{
  "request_id": "uuid",
  "pages_processed": 2,
  "document": {
    "doc_no": "DN-6612-0045",
    "doc_date": "2026-12-01",
    "vendor_name": "บริษัท เป๊ปซี่ฯ",
    "vendor_tax_id": "0105...",
    "vendor_match": true
  },
  "lines": [
    {
      "po_detail_id": "uuid",
      "result": "match",
      "qty": 47,
      "confidence": 0.96,
      "raw": { "text": "Pepsi 320ml x24 47 ลัง", "qty": 47, "unit": "ลัง", "unit_price": 15.00, "discount": { "amount": 40, "type": "percent" } },
      "price_check": "match"
    }
  ],
  "unmatched_doc_lines": [
    { "raw": { "text": "Soda 325ml", "qty": 20, "unit": "Box", "unit_price": 30.11 } }
  ]
}
```

- `lines[]` มี**หนึ่งแถวต่อ `po_detail_id` ที่ส่งไปทุกแถว** (รวมที่ไม่เจอในใบ) — FE ไม่ต้องเดาว่าแถวที่หายไปแปลว่าอะไร
- `result`: `match` (เจอ จำนวนเท่ายอดค้าง) · `not_match` (เจอ แต่จำนวนต่าง หรือหน่วยไม่แน่ใจ) · `not_found` (ไม่มีในใบ, `qty` = 0)
- `qty` อยู่ใน **หน่วยสั่งซื้อของบรรทัด PO** เสมอ — AI แปลงหน่วยเองจาก `conversion_factor` ถ้าแปลงไม่ได้ให้ `not_match` และใส่หน่วยดิบใน `raw.unit`
- `price_check`: `match` · `mismatch` · `absent` (ใบไม่มีราคา — ใบส่งของหลายใบไม่มีราคา จึงไม่ใช่ error)
- `unmatched_doc_lines` = ของในใบที่ไม่มีใน PO ใด (แทน `error_info.over_po` เดิม)
- ไม่แบ่งจำนวนลงคลัง — งานของระบบ (§7)
- error: 4xx/5xx พร้อม `{ "code": "...", "message": "..." }`; `UNREADABLE_DOCUMENT` = อ่านไม่ออก
- `pages_processed` เก็บไว้ใน log — ใช้คิด credit ในเฟสถัดไป

## 7. FE: การแปลงผลเป็นแถว GRN

wizard แตกบรรทัด PO หนึ่งบรรทัดเป็นแถวละคลัง (`mapPoDetailToItems`, ข้ามคลัง `can_use: false`) ค่าตั้งต้น `received_qty` ปัจจุบัน = `order_qty`

เมื่อมีผล AI สำหรับบรรทัด PO:
- `qty` ของ AI ถูก**เทลงคลังตามลำดับแถว** (ลำดับเดียวกับ `d.locations`) แต่ละแถวได้ไม่เกิน `remain_qty` ของคลังนั้น จนหมด — แถวที่เหลือได้ 0 *(ผู้เขียน spec เลือก — ตายตัว อธิบายได้ ผู้ใช้แก้ในฟอร์มได้)*
- ถ้า `qty` เกินยอดค้างรวม: เติมเต็มทุกคลัง แล้วเตือน "เกินยอด PO X หน่วย" ที่บรรทัดนั้น — ไม่เติมเกินแบบเงียบ
- `received_base_qty` คำนวณใหม่จากจำนวนที่เติม × conversion factor (ไม่ใช้ `base_qty` ของ PO ซึ่งเป็นของจำนวนสั่ง)
- `not_found` → ไม่ติ๊กบรรทัด · `match` / `not_match` ที่ `qty > 0` → ติ๊ก
- ผู้ใช้ติ๊ก/ยกเลิกเองได้ตามเดิมหลังผล AI

**ป้ายผลในขั้นเลือก PO** ต่อบรรทัด: ตรง / ไม่ตรง / ไม่พบในใบ + จำนวน "PO ค้าง → AI อ่านได้" + ไอคอนเตือนราคาเมื่อ `price_check = mismatch`
(ราคาในใบ vs PO) ใช้สีสถานะตาม `docs/DESIGN.md` (ข้อความใช้ `text-*-ink`) และต้องอ่านออกทั้งสองธีม
บนสุดของรายการแสดงกล่องเตือน `unmatched_doc_lines` และ `vendor_match: false` ถ้ามี

```
[1 ผู้ขาย] → [2 สแกนใบส่งของ] → [3 เลือก PO]
              ┌───────────────────────────┐
              │  ลากไฟล์มาวาง / ถ่ายรูป    │
              │  JPG PNG PDF ≤ 10 MB       │
              └───────────────────────────┘
              [ข้าม]                [สแกน]
```

`grn-wizard-data` เพิ่มฟิลด์ `ocr: { file_id, doc_no, doc_date }` — ฟอร์ม `/new` เติม `invoice_no` / `invoice_date`
จาก `doc_no` / `doc_date` ถ้าช่องยังว่าง *(ผู้เขียน spec เลือก — ถ้า GRN ไม่มีช่องคู่นี้ให้ข้าม)*
และจำนวนรับในฟอร์มยังมีป้ายเล็กว่า "จาก AI" ตามแถวที่ AI เติม จนกว่าผู้ใช้แก้

**สถานะของขั้นสแกน:** ว่าง · กำลังอ่าน (นับเวลา, ยกเลิกได้ฝั่ง FE) · สำเร็จ → ไปขั้น 3 อัตโนมัติ ·
อ่านไม่ออก (ลองไฟล์ใหม่ / ข้าม) · AI ล่ม/timeout (ลองใหม่ / ข้าม) · license ไม่ผ่าน (ซ่อนขั้นสแกน)

เปลี่ยนผู้ขายหลังสแกน = ล้างผลสแกน (เหมือนที่ล้าง selected อยู่แล้ว)

## 8. Constraints

- **License:** endpoint ใหม่เป็น HTTP route → `license.interceptor.ts` gate ตามปกติ ถ้าผูก leaf/feature key ใหม่ ลำดับ deploy ตาม skill `license-gating`
  (backend → seed license feature → assign ทุก BU → FE) และระวัง [api_name ใหม่ต้องเติม allowlist ก่อน FE ขึ้น ไม่งั้นผู้ใช้โดน logout]
- **Allowlist:** `api_name` ใหม่ (`goodsReceivedNote.ocrMatch` หรือชื่อที่ทีมตั้ง) ต้องเติมใน app allowlist ของ env ที่ไม่ใช่ `allow_all` ก่อน FE
- **Permission:** ใช้สิทธิ์สร้าง GRN เดิม — คนที่สร้าง GRN ได้ก็สแกนได้
- **Secrets:** `AI_OCR_SERVICE_URL`, `AI_OCR_SERVICE_KEY` เป็น env ของ gateway — ห้ามอยู่ใน bundle FE
- **i18n:** ข้อความใหม่ทั้ง en/th ห้ามมี `{{}}` หรือ `<คำ>` ในไฟล์แปล
- **mobile:** ขั้นสแกนต้องใช้กล้องมือถือได้ (`<input type="file" accept="image/*,application/pdf" capture>`) — คนรับของหน้าคลังใช้มือถือ
- deploy: AI service + env → backend gateway → allowlist → FE (FE ก่อน = ขั้นสแกนเรียก 404)

## 9. ปล่อยให้ผู้สร้างตัดสิน

- ไลบรารีนับหน้า PDF ใน gateway, การแปลง HEIC
- ชื่อ endpoint / `api_name` ให้ตรง convention ของ gateway
- ref ที่ใช้เก็บไฟล์ใน micro-file (`ref_type`)
- รายละเอียดหน้าตาป้ายผล ตาม `docs/DESIGN.md` และ skill `carmen-blue-ui-design`

## 10. การตัดสินหลัง builder check (ผู้เขียน spec เลือก — แก้ได้)

- **เปิด/ปิดขั้นสแกน:** เฟสนี้ไม่ผูก license key ใหม่ ถ้า gateway ไม่ได้ตั้ง `AI_OCR_SERVICE_URL` ให้ตอบ `503 AI_OCR_NOT_CONFIGURED`
  FE แสดงข้อความ "ยังไม่เปิดใช้การสแกน" แล้วให้ข้าม (ไม่ซ่อนขั้น เพราะ FE รู้ล่วงหน้าไม่ได้โดยไม่ต้องเพิ่ม endpoint)
- **ไฟล์:** เก็บลง micro-file **หลัง AI ตอบสำเร็จเท่านั้น** — สแกนล้มไม่ทิ้งไฟล์กำพร้า; ไฟล์ของ wizard ที่ผู้ใช้ทิ้งกลางทางยอมรับว่าค้าง (ไม่มี cleanup job เฟสนี้)
- **กดสแกนซ้ำ:** เรียก AI ใหม่ทุกครั้ง (ไม่มี credit แล้ว ไม่ต้องกันจองซ้ำ) — ปุ่มสแกน disabled ระหว่างรอ
- **จำนวนบรรทัด PO ที่ส่ง AI:** ส่งทุกบรรทัดที่ `can_use` ของผู้ขาย สูงสุด 300 บรรทัด เกินนั้นตอบ `422 OCR_TOO_MANY_PO_LINES` FE ให้เลือกเองตามเดิม
  (ผู้สร้างต้องตรวจว่า `GET purchase-order/grn/vendor/:vendor_id` แบ่งหน้าหรือไม่ — ต้องได้ครบทุกบรรทัด)
- **เพดานไฟล์:** ตั้ง multer limit เฉพาะ route นี้ 10 MB (เพดาน 2mb ของ gateway คุมแค่ JSON body)
- **Timeout FE:** `lib/http-client.ts` default 30s — call นี้ส่ง `signal` ของตัวเอง 120s
- **`invoice_no` ซ้ำ:** เติม `doc_no` ตามปกติ ถ้าซ้ำ ระบบมี `GRN_INVOICE_NO_DUPLICATE` ตอนบันทึกอยู่แล้ว — ไม่ตรวจล่วงหน้า
- **`received_base_qty`:** ใช้สูตรเดียวกับที่ `mapPoDetailToItems` / ตัวคำนวณในฟอร์มใช้อยู่ ผู้สร้างต้องตรวจให้ตรง ไม่เขียนสูตรใหม่

## 11. แนบไฟล์ใบส่งของกับ GRN (ผู้ใช้ตัดสินให้แนบ · วิธีผู้เขียน spec เลือก)

GRN มีไฟล์แนบผ่าน comment อยู่แล้ว (`/api/{bu}/good-received-note-comments/:grnId/attachment`) แต่ไฟล์ถูกสแกนใน wizard
**ก่อน** GRN มี id และต้องข้ามหน้า `/new` ผ่าน sessionStorage ซึ่งเก็บ `File` ไม่ได้ — FE จึงอัปโหลดซ้ำเองไม่ได้

- ผลสแกนคืน `file_id` (ไฟล์อยู่ใน micro-file แล้ว) → เก็บใน `grn-wizard-data.ocr.file_id`
- payload สร้าง GRN (POST) รับฟิลด์ใหม่ optional `ocr_scan_file_token`
- backend ตอนสร้าง GRN สำเร็จ: สร้าง comment ระบบหนึ่งรายการบนใบนั้น ข้อความ "ใบส่งของที่สแกนด้วย AI" + แนบไฟล์จาก `file_id` เดิม (ไม่คัดลอกไฟล์)
  — ล้มตรงนี้**ไม่ทำให้การสร้าง GRN ล้ม** (log แล้วไปต่อ) เพราะ GRN สำคัญกว่าไฟล์แนบ
- backend ต้องตรวจว่า `file_id` เป็นไฟล์สแกนของ BU เดียวกัน (กันผูกไฟล์ข้าม BU)
- ผู้สร้างต้องตรวจโครงเก็บไฟล์ของ comment attachment จริงว่าอ้าง micro-file ด้วย id/key แบบไหน แล้วผูกให้ตรง
- ผลที่ผู้ใช้เห็น: เปิดใบ GRN → comment/activity มีใบส่งของต้นฉบับ
- ไฟล์จาก wizard ที่ถูกทิ้งกลางทางยังค้างใน micro-file (ยอมรับในเฟสนี้ ตาม §10)

## 12. Mock ของ AI service (ผู้ใช้ตัดสินให้ทำ · วิธีผู้เขียน spec เลือก)

- gateway มีตัวเลือก env `AI_OCR_MODE=mock|live` (default `mock` บน local/dev จนกว่า service จริงพร้อม) — prod ห้ามเป็น mock
- โหมด mock **ไม่เรียก HTTP** สร้าง response ตามสัญญา §6 จาก `po_lines` ที่ส่งไปแบบกำหนดได้ (deterministic) เพื่อให้ทุกสถานะในหน้าจอเกิดได้:
  บรรทัดแรก `match` เท่ายอดค้าง · บรรทัดที่สอง `not_match` ครึ่งหนึ่งของยอดค้าง + `price_check: mismatch` · บรรทัดที่สาม `not_found` ·
  ที่เหลือ `match` · มี `unmatched_doc_lines` หนึ่งรายการ · หน่วงเวลา 2 วินาที
- ชื่อไฟล์ขึ้นต้น `error-` → mock ตอบ `UNREADABLE_DOCUMENT` (ไว้ทดสอบหน้าจอ error)
- mock ยังเก็บไฟล์ลง micro-file และคืน `file_id` จริง เพื่อให้ทดสอบการแนบไฟล์กับ GRN ได้ครบ
- mock ต้องผ่าน type/schema เดียวกับ client ของ service จริง — สลับเป็น `live` แล้วไม่ต้องแก้ FE

