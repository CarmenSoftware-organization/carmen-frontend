# สแกนใบส่งของ: รับรูป HEIC แล้วแปลงเป็น JPG ที่ backend

**วันที่:** 2026-12-15 · **ขนาด:** งานเล็ก (gateway + FE หนึ่งบรรทัด) · ต่อยอดจาก `2026-12-01-grn-ocr-delivery-note-design.md`

## ทำไม

คนรับของใช้ iPhone ถ่ายรูปใบส่งของ รูปที่ได้เป็นไฟล์ HEIC (โดยเฉพาะเมื่ออัปโหลดจาก Mac หรือแชร์ไฟล์ข้ามเครื่อง) ตอนนี้ระบบปฏิเสธไฟล์ชนิดนี้
และสัญญากับทีม AI (v0.3 §8 ข้อ 2) ยังไม่รู้ว่าฝั่ง AI รองรับ HEIC ไหม ผู้ใช้ตัดสินให้ Carmen แปลงเป็น JPG เองก่อนส่งไป AI service จะได้ไม่ขึ้นกับทีม AI

## เป้าหมาย / ไม่ทำ

- ✅ อัปโหลด `.heic` / `.heif` ใน dialog สแกนได้ backend แปลงเป็น JPG แล้วส่งไป AI service แทนไฟล์เดิม
- ✅ ไฟล์ที่เก็บใน micro-file (แนบเป็น comment ของ GRN) เป็น **JPG ที่แปลงแล้ว** ชื่อไฟล์เปลี่ยนนามสกุลเป็น `.jpg`
- ❌ ไม่เก็บ HEIC ต้นฉบับ (Chrome/Edge เปิดไม่ได้ คนตรวจจะดูรูปไม่ได้)
- ❌ ไม่แปลงฝั่งเบราว์เซอร์ ไม่แตะ comment/attachment ทั่วไปของหน้าอื่น
- ❌ ไม่ย่อหรือแปลงไฟล์ JPG/PNG/PDF ที่รับอยู่แล้ว พฤติกรรมเดิมต้องเหมือนเดิมทุกไบต์
- Anti-goal: เปิดทางให้ไฟล์อะไรก็ได้ผ่าน เพราะนามสกุลหรือ mimetype บอกว่าเป็น HEIC

## ข้อจำกัด

- `sharp` 0.35.5 ใน gateway ตัวที่ติดมากับ package **ถอดรหัส HEIC (HEVC) ไม่ได้** อ่านได้แค่ AVIF (ตรวจแล้ว: `sharp.format.heif.input.fileSuffix = ['.avif']` และไม่มี libde265)
- เบราว์เซอร์มักส่ง HEIC มาเป็น `application/octet-stream` หรือ mimetype ว่าง จึงต้องดูชนิดไฟล์จาก magic bytes
- สัญญากับ AI: ไฟล์ไม่เกิน 10 MB · ชนิด JPG/PNG/PDF

## ทางเลือก

| | ทาง | ผล |
|---|---|---|
| **A (เลือก)** | `heic-convert` (libheif ที่คอมไพล์เป็น wasm) ถอดรหัส แล้วส่งให้ `sharp` ย่อและบีบอัดเป็น JPEG — **ตอนลงมือเปลี่ยนเป็น `heic-decode`** (ตัวถอดที่ heic-convert ใช้ข้างใน) เพื่อรู้ขนาดภาพก่อนถอด ดู §ปรับระหว่างลงมือ | ไม่ต้องแก้ Dockerfile และวิธี deploy dev ผ่าน SSH · ใช้ CPU ราว 1–3 วินาทีต่อรูป 12MP ซึ่งน้อยเมื่อเทียบกับเวลาที่ AI ใช้ |
| B | build libvips เองให้มี HEVC แล้วใช้ `sharp` ตัวเดียว | เร็วกว่า แต่ต้อง build `sharp` จาก source ใน Docker และบนเครื่อง dev ภาระดูแลสูง |
| C | เรียกโปรแกรม `heif-convert` ผ่าน child process | ต้องลง apt package เหมือน B และต้องดูแลการเรียก process ภายนอกเพิ่ม |

ผู้ใช้เลือก A

## การออกแบบ

### Gateway (`carmen-turborepo-backend`, `apps/backend-gateway/src/application/good-received-notes/ocr/`)

1. เพิ่ม dependency `heic-convert` ใน `apps/backend-gateway/package.json`
2. ไฟล์ใหม่ `ocr-heic.ts`
   - `isHeic(buffer)`: ไบต์ 4–7 = `ftyp` และ brand (ไบต์ 8–11) อยู่ใน `heic heix hevc hevx heim heis mif1 msf1`
   - `heicToJpeg(file)`: `heic-convert` → `{format:'JPEG', quality:1}` → `sharp(buf).rotate().resize({width:2560,height:2560,fit:'inside',withoutEnlargement:true}).jpeg({quality:85})`
     คืน `Express.Multer.File` ตัวใหม่: `buffer` เป็น JPG, `mimetype:'image/jpeg'`, `size` ใหม่, `originalname` เปลี่ยนนามสกุลเป็น `.jpg` (ไม่มีนามสกุลก็เติม `.jpg`)
3. `ocr-match.service.ts` → `match()`: **ก่อน** `validateFile` ถ้า `isHeic(file.buffer)` (ตัดสินจากไบต์เท่านั้น ไม่ดู mimetype) ให้
   - ตรวจขนาดต้นฉบับไม่เกิน 10 MB ก่อน (เกิน → `GRN_OCR_FILE_TOO_LARGE`)
   - แปลง แล้วใช้ไฟล์ที่แปลงแล้วตลอดเส้นทางที่เหลือ: `validateFile` (ผ่านเพราะเป็น JPEG จริง) → `ocrClient.match` (ทั้ง mock และ live) → `uploadFile` → `file_name` ใน response
   - แปลงไม่สำเร็จ (ไฟล์เสีย หรือเป็น HEIF แบบที่ libheif ไม่รู้จัก) → `GRN_OCR_UNSUPPORTED_FILE` และ log `request_id` / ขนาดไฟล์ / ข้อความ error (ไม่ log ไบต์)
   - ไฟล์ที่ไม่ใช่ HEIC เดินทางเดิมทุกอย่าง
4. ข้อความ error-catalog ของ `GRN_OCR_UNSUPPORTED_FILE` ถ้าระบุชนิดไฟล์ที่รับ ให้เพิ่ม HEIC
5. Swagger ของ `POST :bu_code/good-received-notes/ocr-match`: คำอธิบายบอกว่ารับ HEIC/HEIF และจะถูกแปลงเป็น JPG

### FE (`carmen-frontend`)

- `routes/procurement/goods-receive-note/from-po/scan-delivery-note-dialog.tsx:18`
  `ACCEPT = "image/jpeg,image/png,image/heic,image/heif,.heic,.heif,application/pdf"`
  ถ้ามีการตรวจชนิดไฟล์ฝั่ง client ใน dialog เดียวกัน ให้รับ `.heic/.heif` (mimetype อาจว่าง) ด้วย
- ข้อความ i18n (en/th) ที่บอกชนิดไฟล์ที่รับ ให้เพิ่ม HEIC
- ตัวอย่างรูปก่อนส่ง: เบราว์เซอร์ส่วนใหญ่แสดง HEIC ไม่ได้ ให้แสดงไอคอนไฟล์พร้อมชื่อแทนรูปเมื่อโหลดรูปไม่สำเร็จ

### ลำดับ deploy

ไม่มี api_name ใหม่ ไม่มี migration · deploy gateway ก่อน FE (FE ก่อน = ผู้ใช้เลือก HEIC ได้ แต่ gateway ตอบ unsupported ไม่พัง)

### ตรวจมือ

- curl `ocr-match` ด้วยไฟล์ HEIC จริงจาก iPhone (โหมด mock) → 200 และ `file_name` ลงท้าย `.jpg`
- ไฟล์ HEIC ที่ส่งมาเป็น `application/octet-stream` → ผ่าน
- ไฟล์ `.heic` ที่ไส้ในเป็นอย่างอื่น → `GRN_OCR_UNSUPPORTED_FILE`
- JPG/PNG/PDF เดิม → ผลเหมือนเดิม
- เปิดไฟล์ที่แนบใน comment ของ GRN ใน Chrome → เห็นรูปหมุนถูกทิศ

## ปล่อยให้คนสร้างตัดสิน

ชื่อฟังก์ชัน การจัด module ค่าคุณภาพหรือขนาดย่อถ้ามีเหตุผลดีกว่า (ต้องได้ไฟล์ไม่เกิน 10 MB) และวิธี import `heic-convert` (เป็น CJS ไม่มี types ต้องเขียน `declare module`)

## เรื่องที่ต้องแจ้งทีม AI

อัปเดตสัญญา v0.3 §8 ข้อ 2: Carmen แปลง HEIC เป็น JPG ก่อนส่ง AI service จึงรับแค่ JPG/PNG/PDF

## ปรับระหว่างลงมือ (2026-12-15)

- ถอดใน **worker thread**: บน main thread libheif (wasm) บล็อก event loop ของ gateway 1.4 วินาที/รูป
- ใช้ **`heic-decode`** แทน `heic-convert`: อ่านขนาดภาพได้ก่อนถอด → ปฏิเสธภาพเกิน **50MP** (`GRN_OCR_FILE_TOO_LARGE`), เลือก **ภาพใหญ่สุด** ในไฟล์หลายภาพ, ส่ง RGBA ดิบให้ sharp
- แปลง**ทีละไฟล์** ไฟล์ถัดไปรอคิว
