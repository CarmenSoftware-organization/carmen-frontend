# GRN OCR — รับ HEIC แล้วแปลงเป็น JPG Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> **ข้ามขั้นเขียน/รันเทสต์อัตโนมัติ** (ค่าเริ่มต้นของผู้ใช้: implement → type-check/lint → commit · ตรวจด้วย curl/เบราว์เซอร์แทน) ห้ามสร้าง `*.spec.ts` / `*.test.ts`

**Goal:** dialog สแกนใบส่งของรับไฟล์ HEIC/HEIF ได้ โดย gateway แปลงเป็น JPG ก่อนส่ง AI service และเก็บเป็น JPG

**Architecture:** ไฟล์ใหม่ `ocr-heic.ts` ใน gateway ใช้ magic bytes ตรวจว่าเป็น HEIC แล้วแปลงด้วย `heic-convert` จากนั้นให้ `sharp` หมุนตามข้อมูลกล้อง ย่อ และบีบอัด `OcrMatchService.match()` เปลี่ยนตัวไฟล์ก่อน `validateFile` ทำให้ทุกขั้นที่เหลือเห็นแต่ JPG ฝั่ง FE แค่เปิดให้เลือกไฟล์ HEIC ได้

**Tech Stack:** NestJS gateway, `heic-convert`, `sharp` 0.35.5 (มีอยู่แล้ว), React + use-intl

**Spec:** `docs/superpowers/specs/2026-12-15-grn-ocr-heic-design.md`

## Global Constraints

- ไฟล์ต้นฉบับไม่เกิน 10 MB (`MAX_FILE_BYTES` เดิม) · JPG ที่ส่งไป AI ต้องไม่เกิน 10 MB
- ย่อด้านยาวไม่เกิน **2560px** (`fit:'inside'`, `withoutEnlargement:true`) · JPEG **quality 85**
- brand ที่ถือว่าเป็น HEIC (ไบต์ 8–11 เมื่อไบต์ 4–7 = `ftyp`): `heic heix hevc hevx heim heis mif1 msf1`
- ตัดสินว่าเป็น HEIC **จากไบต์เท่านั้น** ไม่ดูนามสกุลหรือ mimetype
- เก็บใน micro-file เป็น JPG และเปลี่ยนนามสกุลใน `originalname` เป็น `.jpg`
- JPG/PNG/PDF ต้องทำงานเหมือนเดิมทุกอย่าง (ห้ามย่อหรือแปลง)
- ไม่มี api_name ใหม่ ไม่มี migration · deploy gateway ก่อน FE
- Commit message เป็นภาษาไทย · BE branch / FE branch ชื่อ `feature/grn-ocr-heic`

## Review Focus

ไม่มีเทสต์อัตโนมัติ (ตามค่าเริ่มต้นของผู้ใช้) ทุกข้อด้านล่างจึงเป็นการตรวจมือใน Task 1 Step 6 และ Task 2 Step 4

1. HEIC ที่ส่งมาเป็น `application/octet-stream` หรือไม่ระบุ mimetype (Chrome บน Windows/Mac) → ต้องผ่าน และได้ `file_name` ลงท้าย `.jpg`
2. รูปที่ถ่ายแนวตั้งจาก iPhone → JPG ที่เก็บต้องหมุนถูกทิศเมื่อเปิดใน Chrome
3. HEIC ที่มีหลายภาพในไฟล์ (Live Photo / burst) → ใช้ภาพหลักภาพเดียว ไม่ error
4. ไฟล์ `.heic` ที่ไส้ในไม่ใช่ HEIC → `GRN_OCR_UNSUPPORTED_FILE` (415) gateway ไม่ crash
5. ชื่อไฟล์ mock `error-*.heic` → ยังได้ 422 `UNREADABLE_DOCUMENT` (ชื่อไฟล์ใหม่ต้องคง prefix ไว้ เพราะ mock ตัดสินจากชื่อ)

---

### Task 1: Gateway แปลง HEIC → JPG

**Repo:** `carmen-turborepo-backend` — ทำใน worktree ใหม่:
`git -C /Users/samutpra/GitHub/carmensoftware-organize/carmen-turborepo-backend worktree add /Users/samutpra/GitHub/carmensoftware-organize/worktrees/grn-ocr-heic-backend -b feature/grn-ocr-heic origin/main` แล้ว `bun install`

**Files:**
- Modify: `apps/backend-gateway/package.json` (เพิ่ม `heic-convert`; ถ้าไม่มี `@types/heic-convert` ให้สร้าง `apps/backend-gateway/src/types/heic-convert.d.ts` ด้วย `declare module 'heic-convert'`)
- Create: `apps/backend-gateway/src/application/good-received-notes/ocr/ocr-heic.ts`
- Modify: `apps/backend-gateway/src/application/good-received-notes/ocr/ocr-match.service.ts` (`match()` ก่อน `validateFile`)
- Modify: `packages/error-catalog/src/catalog.ts:3721-3722` (`GRN_OCR_UNSUPPORTED_FILE`)
- Modify: `apps/backend-gateway/src/application/good-received-notes/good-received-notes.controller.ts:499-501` (คำอธิบาย Swagger)

**Interfaces:**
- Produces: `isHeic(buffer: Buffer): boolean` · `heicToJpeg(file: Express.Multer.File): Promise<Express.Multer.File>` (throw เมื่อแปลงไม่ได้)

- [ ] **Step 1: เพิ่ม dependency** — `bun add heic-convert --cwd apps/backend-gateway` (และ `-d @types/heic-convert` ถ้ามี) · ตรวจว่า `bun.lock` เปลี่ยน

- [ ] **Step 2: เขียน `ocr-heic.ts`**
  - `isHeic`: ความยาวต้องไม่น้อยกว่า 12 ไบต์ · `buffer.toString('ascii', 4, 8) === 'ftyp'` · brand `buffer.toString('ascii', 8, 12)` อยู่ในชุดใน Global Constraints
  - `heicToJpeg`: `convert({ buffer, format: 'JPEG', quality: 1 })` → `sharp(Buffer.from(out)).rotate().resize({ width: 2560, height: 2560, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer()`
    คืน object ใหม่ (spread `file`) ด้วย `buffer`, `size`, `mimetype: 'image/jpeg'` และ `originalname` ที่ใช้ regex `/\.(heic|heif)$/i` แทนด้วย `.jpg` หรือเติม `.jpg` ถ้าไม่มีนามสกุลนี้ ห้ามเปลี่ยนส่วนอื่นของชื่อ (Review Focus 5)
  - ใส่ JSDoc สองภาษาตามแบบไฟล์ข้างเคียง

- [ ] **Step 3: ต่อเข้า `match()`** — ก่อนบรรทัด `const invalid = await this.validateFile(file);`:
  ถ้า `file?.buffer && isHeic(file.buffer)`:
  - `file.size > MAX_FILE_BYTES` → `return this.fail(ERROR_CATALOG.GRN_OCR_FILE_TOO_LARGE, { max_mb: 10 })`
  - `try { file = await heicToJpeg(file) } catch (e) { logger.warn({ size: file.size, detail: e.message }, 'HEIC convert failed'); return this.fail(ERROR_CATALOG.GRN_OCR_UNSUPPORTED_FILE) }` (ห้าม log ไบต์ไฟล์)
  - เปลี่ยน parameter `file` เป็นตัวแปรที่ reassign ได้ (หรือใช้ `let source`) และใช้ตัวที่แปลงแล้วตลอด method รวมถึง `file.originalname` ตอนคืนผลทั้งสองจุด

- [ ] **Step 4: ข้อความ catalog + Swagger**
  - `message_en: 'Unsupported file type. Use JPG, PNG, HEIC or PDF'` · `message_th: 'ชนิดไฟล์ไม่รองรับ ใช้ได้เฉพาะ JPG, PNG, HEIC หรือ PDF'`
  - คำอธิบาย Swagger: เปลี่ยน `JPG, PNG or PDF` → `JPG, PNG, HEIC/HEIF or PDF` และต่อท้ายว่า `HEIC/HEIF is converted to JPG before matching and stored as JPG.` ทำแบบเดียวกันในฝั่งภาษาไทย

- [ ] **Step 5: static checks**
  Run: `bun run check-types` และ `bunx eslint <ไฟล์ที่แก้>` ใน `apps/backend-gateway` (และ `bun run build` ใน `packages/error-catalog` ถ้า package นั้นมี script build)
  Expected: ไม่มี error ใหม่

- [ ] **Step 6: ตรวจมือด้วย curl (gateway ในเครื่อง, `AI_OCR_MODE=mock`)**
  - สร้างไฟล์ทดสอบบน Mac: `sips -s format heic <รูป.jpg> --out /private/tmp/claude-501/s/813041755078/scratchpad/dn.heic` · ถ้ามีรูปจาก iPhone จริงที่ถ่ายแนวตั้ง ให้ใช้รูปนั้นด้วย
  - ยิง `POST /api/{bu}/good-received-notes/ocr-match` (ใช้ `--form-string vendor_id=...` และ `-F "file=@dn.heic;type=application/octet-stream"`) → 200 และ `file_name` = `dn.jpg`
  - Review Focus 4: `cp some.pdf fake.heic` แล้วยิงซ้ำ → 415
  - Review Focus 5: `error-x.heic` → 422
  - ยิงไฟล์ JPG/PDF เดิมซ้ำ → ผลเหมือนก่อนแก้
  - **ห้าม**สร้าง GRN จริงบน dev DB ร่วมโดยไม่ถามผู้ใช้ก่อน (curl ocr-match แค่อัปโหลดไฟล์ไป micro-file ไม่สร้างเอกสาร)

- [ ] **Step 7: Commit**
  ```bash
  git add apps/backend-gateway packages/error-catalog/src/catalog.ts bun.lock
  git commit -m "feat(grn-ocr): แปลงรูป HEIC เป็น JPG ก่อนส่ง AI และเก็บเป็น JPG"
  ```

### Task 2: FE ให้ dialog สแกนเลือกไฟล์ HEIC ได้

**Repo:** `carmen-frontend` branch `feature/grn-ocr-heic` (มีอยู่แล้ว · อย่า commit `package.json` ที่ dirty อยู่ก่อน)

**Files:**
- Modify: `routes/procurement/goods-receive-note/from-po/scan-delivery-note-dialog.tsx:18-19, 105`
- Modify: `messages/en.json:7775,7780` · `messages/th.json:7775,7780`

**Interfaces:** ไม่มี (ใช้ endpoint เดิม)

- [ ] **Step 1: ชนิดไฟล์ที่รับ**
  - `ACCEPT = "image/jpeg,image/png,image/heic,image/heif,.heic,.heif,application/pdf"`
  - ตรวจใน `pick()`: ผ่านเมื่อ `ACCEPTED_TYPES.has(next.type)` **หรือ** ชื่อไฟล์ตรง `/\.(heic|heif)$/i` (เพราะ `next.type` ของ HEIC มักเป็น `""`) ตั้ง `ACCEPTED_TYPES` จากรายการ mimetype เท่านั้น ไม่รวม `.heic`
  - dialog ไม่มีตัวอย่างรูป (แสดงไอคอน `FileText`) จึงไม่ต้องทำ fallback ตัวอย่างรูปตามที่ spec เขียนไว้

- [ ] **Step 2: ข้อความ**
  - en: `"scanDropHint": "JPG, PNG, HEIC or PDF, up to 10 MB"` · `"scanFileInvalidType": "Only JPG, PNG, HEIC or PDF files are supported."`
  - th: `"scanDropHint": "JPG, PNG, HEIC หรือ PDF ไม่เกิน 10 MB"` · `"scanFileInvalidType": "รองรับเฉพาะไฟล์ JPG, PNG, HEIC หรือ PDF"`

- [ ] **Step 3: static checks** — `bun run typecheck` และ `bunx eslint routes/procurement/goods-receive-note/from-po/scan-delivery-note-dialog.tsx` → ไม่มี error

- [ ] **Step 4: ตรวจในเบราว์เซอร์ (localhost ชี้ไปที่ gateway จาก Task 1)** — wizard GRN จาก PO → เลือกผู้ขาย และ PO → เปิด dialog สแกน → เลือก `dn.heic` → ได้ผลสแกนและจำนวนถูกเติม · เลือกไฟล์ `.txt` → ขึ้นข้อความ invalidType ฉบับใหม่ · ตรวจทั้งธีมสว่างและมืด (การดักคำขอ OCR ในเครื่อง → learning `2026-12-02-wizard-grn-gateway-thammanoon.md`)

- [ ] **Step 5: Commit**
  ```bash
  git add routes/procurement/goods-receive-note/from-po/scan-delivery-note-dialog.tsx messages/en.json messages/th.json
  git commit -m "feat(grn-ocr): dialog สแกนใบส่งของรับไฟล์ HEIC"
  ```

### หลังจบ (ไม่ใช่ task โค้ด)

- เปิด PR ทั้ง 2 รีโป ใส่ลำดับ deploy (gateway ก่อน FE) ใน PR description
- แก้สัญญา AI v0.3 §8 ข้อ 2 ใน Google Doc ว่า Carmen แปลง HEIC เอง (ถามผู้ใช้ก่อนแก้เอกสาร)
