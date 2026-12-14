# Asset: FRD concept vs ระบบปัจจุบัน (gap analysis)

สถานะ: **แนวคิดตั้งต้น** (ผู้ใช้ยืนยัน 2026-12-14 ว่า FRD ไม่ใช่สเปกที่ล็อกแล้ว ปรับให้เข้ากับโครงปัจจุบันได้)
ฉบับแชร์กับทีม (แก้/คอมเมนต์ได้): https://claude.ai/artifact/KafcX931kFzY7yePgP27cZ

## ที่มา

FRD ทรัพย์สิน 4 ฉบับใน Google Drive โฟลเดอร์ Asset
(https://drive.google.com/drive/folders/1__ux4JgeYZ-SZ6JTn_OLBFAZLA9bFLLU) พร้อมหน้าจอตัวอย่าง HTML:

| เอกสาร | Drive file id |
| --- | --- |
| Pre-Register Asset FRD v1.5 | `1DMRHdHAZj_nXYyWaGYowwPu_48Kdrt9X` |
| Asset Register FRD v1.5 | `12YcJWBLLXnoFril_aVO0U810hSgx91XQ` |
| Asset Disposal FRD v1.2 | `1lriIE-HpR09T11YChRbF1K57ptPJPBCr` |
| Asset Group FRD v1.2 | `1cAJnf_6Lc_GIG4WHSO1wBEKzA2Y-zWRN` |

ระบบปัจจุบัน = carmen-frontend + carmen-turborepo-backend บน main ณ 2026-12-14

flow ตาม FRD: ซื้อ/รับของ (AP Invoice หรือ GRN) → Pre-Register → Register → Group / Transfer / Count → Disposal

| ส่วน | สถานะปัจจุบัน |
| --- | --- |
| Asset Category | มีแล้ว ใช้ API จริง (`routes/config/asset-category/`) |
| Register (list, detail, workflow, แตกเป็นรายชิ้นหลัง post) | มีแล้ว แต่ออกแบบคนละแบบกับ FRD (`routes/accounting/asset/`) |
| Depreciation Run (ต่องวด GL: preview, post, void) | มีแล้ว |
| Disposal | มีเมนู เลขรัน FD และ workflow type แต่ route ชี้ไปหน้าเอกสาร mock ตัวกลาง ไม่มีตาราง/service ฝั่ง backend |
| Pre-Register, Group, Transfer, Count, พิมพ์ QR | ไม่มีทั้ง FE และ BE |

คอลัมน์ "ข้อเสนอ" ด้านล่างเป็นความเห็นฝั่งพัฒนา ยังไม่ใช่ข้อสรุป

## 1. โครงหลักที่กระทบทุกโมดูล

FRD นับ 1 แถวเป็น 1 ทรัพย์สิน แต่ระบบเราใช้ใบ Register ที่แตกเป็นแถว `tb_asset` ทีละชิ้นตอน post
ทุกเรื่องที่ผูกกับทรัพย์สิน (Group, Disposal, Transfer) จึงต้องผูกกับ `tb_asset`

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ |
| --- | --- | --- | --- |
| หน่วยของทรัพย์สิน | 1 แถว `asset_register` = 1 รหัส + เลขรัน มี Remain Qty | ใบ `tb_asset_register` หลายชิ้น → `tb_asset` ทีละชิ้น (`code-000N`) | ตามโครงเรา |
| การอนุมัติ | ไม่มี workflow ใช้สิทธิ์ | workflow ทั้ง Register และ Disposal | ตามโครงเรา |
| ชื่อสถานะ | ACTIVE / DISPOSED / VOID + Expired เป็นธง | ใบ: draft/in_review/posted/void · ชิ้น: active/fully_depreciated/disposed | ตามโครงเรา + ป้าย Expired (NBV ≤ ซาก) |
| แบบตาราง | MySQL `bigint`, `bu_code`, `carmen_*` | Prisma, uuid, schema ต่อ tenant, `*_by_id` | ตามโครงเรา ใช้ FRD เป็นรายการฟิลด์ |
| Audit | `carmen_audit_logs` เก็บ IP | activity sheet กลาง | ตามโครงเรา |
| ทศนิยม | 18,2 / 18,4 | 20,5 | ตามโครงเรา |

## 2. Asset Register

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ |
| --- | --- | --- | --- |
| รหัส | `{Cat}{5 หลัก}` ≤ 15 ตัว + เลขรัน 4 หลัก | running code ASSET-REGISTER ≤ 30 ตัว + `-000N` | ต้องตัดสินใจ (format ตามหมวด?) |
| อายุใช้งาน | ปี ดึงจากหมวด แก้ไม่ได้ | เดือน ต่อใบ | ตามโครงเรา (UI แสดงเป็นปีได้) |
| ซาก | 1 บาท/ชิ้น | `salvage_rate` % + `salvage_value` | ตามโครงเรา |
| วิธีคิดค่าเสื่อม | เส้นตรง รายวัน (÷ อายุ × 365) | เส้นตรง / declining / none รายงวด GL | **ต้องตัดสินใจ** — รายวันต้องรื้อ Depreciation Run |
| คิดค่าเสื่อมหรือไม่ | `calc_depre` | `depreciation_method = none` | ตามโครงเรา |
| บัญชี 3 ตัว | ที่ทรัพย์สิน แต่ละขามี CC + Dimension | จากหมวด dimension ชุดเดียว | ต้องตัดสินใจ |
| ค่าเสื่อมสะสมยกมา | ฟิลด์บนทรัพย์สิน | `register_type = opening` + `opening_accum_dep` | ตามโครงเรา |
| วันที่ | Invoice / Input / Acquire | `doc_date`, `depreciation_start_date` | เพิ่ม invoice_date |
| ฟิลด์เพิ่ม | holder, barcode, vendor, invoice_no, photo, specification, remark | ไม่มี | เพิ่ม |
| Copy หลายรหัส | ≤ 50 | ไม่มี | ไม่ต้องทำ (ใบเดียวหลายชิ้นอยู่แล้ว) |
| แท็บประวัติ | ค่าเสื่อม / โอนย้าย / กลุ่ม / ตรวจนับ / จำหน่าย | รายการชิ้น + Run | เพิ่มตามโมดูล |
| พิมพ์ QR | มี | ไม่มี | เพิ่ม |

ยังไม่ได้ตรวจ: การ์ด KPI และป้าย Expired บนหน้า list

## 3. Pre-Register Asset

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ |
| --- | --- | --- | --- |
| แหล่งข้อมูล | บรรทัดบัญชีทรัพย์สินจาก AP Invoice หรือ GRN ตามช่วงวันที่ ต่อ BU ทางเดียว | ไม่มี | ทำใหม่ |
| สถานะ | DRAFT / POSTED / VOID + Un-Void | — | ต้องตัดสินใจ — POSTED ของ FRD = "ลงทะเบียนแล้ว" ชนกับ posted (GL) |
| การลงทะเบียน | Single (1 รหัส × n) / Multiple (K รหัส หารจำนวน 8 → 3,3,2) | — | Single = 1 ใบ, Multiple = K ใบ |
| ย้อนรอยต้นทาง | `prereg_id`, `source_module/doc/line` unique | `source_doc_ref` ข้อความ | ตาม FRD (FK) |
| การตั้งค่า | แหล่งข้อมูล, format รหัส, บัญชีที่นับเป็นทรัพย์สิน | — | config ต่อ BU |
| สิทธิ์ | AS_PREREG_VIEW/IMPORT/CREATE/VOID | — | เพิ่ม ผูก license `accounting.asset` |
| CC ของหมวด | สืบทอดจากหมวด | หมวดไม่มี CC | ต้องตัดสินใจ |

## 4. Asset Disposal

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ |
| --- | --- | --- | --- |
| หน้าจอ | list + KPI + detail 3 ส่วน + ตาราง JV | mock ตัวกลาง | ทำใหม่ |
| Backend | `asset_disposal_header` + `_gl_detail` | ไม่มี | ทำใหม่ |
| ขอบเขตใบ | 1 ใบ = 1 ทรัพย์สิน จำหน่ายบางส่วนได้ | ชิ้นแยกแถวแล้ว | 1 ใบหลายชิ้นของ `tb_asset` ไม่มีบางส่วน |
| ประเภท | ขาย (VAT ขาย + ใบกำกับ) / ตัดจำหน่าย | — | ตาม FRD |
| JV | 5 บรรทัด, Gain/Loss = ราคาขายก่อน VAT − NBV | — | ตาม FRD |
| เลขเอกสาร | `DSP{YYMM}-{Run}` = เลข JV | `FD26110001`, JV มีเลขเอง | ตามโครงเรา |
| แก้หลัง post | re-post ได้ระหว่างงวดเปิด | ผ่าน workflow | ต้องตัดสินใจ |
| Void | JV กลับรายการ | pattern มีใน Register | ตามโครงเรา |
| Batch (ของหมดอายุ) | สร้าง N ใบ | — | ทีหลัง |
| Tax Reconciliation | ส่งต่อภาษีขาย | — | ต้องดูฝั่ง AR |

## 5. Asset Group

ไม่ใช่ Asset Category: เป็นการจับทรัพย์สินหลายชิ้นเป็นชุด (เช่น HVAC) สมาชิกเท่ากัน ค่าเสื่อมยังต่อชิ้น

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ |
| --- | --- | --- | --- |
| ตารางกลุ่ม | ชื่อ, หมวดหลัก, แผนก, สถานที่, สถานะ, remark | ไม่มี | ทำใหม่ |
| ผูกกับอะไร | `asset_register.asset_group_code` | — | ผูกที่ `tb_asset` |
| รหัส | `{CAT}-GRP-0001` ≤ 20 ตัว | รหัสหมวดยาวได้ 20 อาจล้น | ต้องตัดสินใจ |
| ยอดรวม | ทุน / ค่าเสื่อมสะสม / NBV ของ ACTIVE + KPI 4 ตัว | — | ตาม FRD จาก `tb_asset` |
| กติกา | 1 ชิ้น 1 กลุ่ม, ลบกลุ่มที่มีสมาชิกไม่ได้ | — | ตาม FRD |
| ไฟล์แนบ + ประวัติ | มี | component กลางมี ยังไม่ผูก | เพิ่ม |

## 6. คำถามค้างและข้อที่ต้องตัดสินใจ

ข้อที่กระทบโครงมากที่สุด: ค่าเสื่อมรายวันหรือรายงวด, workflow หรือสิทธิ์อย่างเดียว

Transfer และ Asset Counting ถูกอ้างในแท็บ Register แต่ยังไม่มี FRD

คำถามถึงผู้เขียน FRD:

- [ ] Register แล้วต้องลง JV ด้วยหรือไม่
- [ ] เหตุผลที่เลือกคิดค่าเสื่อมรายวัน มาจากลูกค้าหรือไม่
- [ ] จำหน่ายกลางงวดที่ค่าเสื่อมยังรันไม่ถึง ใช้ NBV ณ วันไหน
- [ ] ค่าเสื่อมที่ post ไปแล้วหลังวันจำหน่าย ต้องกลับรายการหรือไม่
- [ ] "หมดอายุ" คือ NBV ≤ ซาก หรือครบอายุใช้งาน
- [ ] บัญชี Cash/Bank และ Gain/Loss ของ Disposal มาจากไหน
- [ ] Void ใบ Disposal ต้องกลับรายการ Tax Reconciliation ด้วยหรือไม่
- [ ] Pre-Register: สถานะ AP/GRN ที่ดึงได้, ลงทะเบียนบางส่วนได้ไหม, จำนวนต้องเต็มไหม
- [ ] Group: สมาชิกต่างหมวดได้ไหม, สมาชิกที่จำหน่ายแล้วยังอยู่ในกลุ่มไหม
- [ ] Location / Department บังคับตาม FRD หรือว่างได้แบบปัจจุบัน
- [ ] เงื่อนไข `Acquire Date ≤ Input Date` กลับด้านหรือเปล่า
