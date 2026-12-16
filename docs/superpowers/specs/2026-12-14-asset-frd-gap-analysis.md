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

คอลัมน์ "ข้อเสนอ" ด้านล่างเป็นความเห็นฝั่งพัฒนา ยังไม่ใช่ข้อสรุป ตรงกับ dropdown ในฉบับแชร์ (Claude Doc rev 28, 2026-12-16)

## 1. โครงหลักที่กระทบทุกโมดูล

FRD นับ 1 แถวเป็น 1 ทรัพย์สิน แต่ระบบเราใช้ใบ Register ที่แตกเป็นแถว `tb_asset` ทีละชิ้นตอน post
ทุกเรื่องในเอกสารที่ผูกกับทรัพย์สิน (Group, Disposal, Transfer) จึงต้องอ่านว่าผูกกับ `tb_asset`

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ | หมายเหตุ |
| --- | --- | --- | --- | --- |
| หน่วยของทรัพย์สิน | 1 แถว `asset_register` = 1 รหัส + เลขรัน มี Remain Qty | ใบ `tb_asset_register` 1 ใบมีหลายชิ้น post แล้วแตกเป็น `tb_asset` ทีละชิ้น (`code-000N`) | เพิ่ม/ทำใหม่ | ตามหมวด: หมวดตั้ง `tracking_mode` · **unit** แตกเป็น `tb_asset` ทีละชิ้นแบบเดิม (คอมพิวเตอร์ รถ แอร์) · **lot** post แล้วได้ `tb_asset` 1 แถวมี `quantity` + `remain_qty` ค่าเสื่อมคิดทั้งล็อต จำหน่ายบางส่วนตัดทุน/ค่าเสื่อมสะสมตามสัดส่วน (ช้อน จาน แก้ว ผ้า) |
| การอนุมัติ | ไม่มี workflow ใช้สิทธิ์ (Senior Accountant void ได้) | มี workflow ทั้ง Register และ Disposal | ตามโครงเรา | workflow type มีอยู่แล้ว |
| ชื่อสถานะ | ACTIVE / DISPOSED / VOID และคำนวณ Expired เป็นธง | ใบ: draft / in_review / posted / void · ชิ้น: active / fully_depreciated / disposed | ตามโครงเรา | เพิ่มป้าย Expired คำนวณจาก NBV ≤ ซาก |
| แบบตาราง | MySQL: `bigint`, `bu_code`, `carmen_*`, `created_by` เป็นข้อความ | Prisma, uuid, schema ต่อ tenant, `*_by_id` | ตามโครงเรา | ใช้ FRD เป็นรายการฟิลด์เท่านั้น |
| Audit | `carmen_audit_logs` เก็บ IP | activity sheet กลาง | ตามโครงเรา | |
| ทศนิยม | 18,2 / 18,4 | 20,5 | ตามโครงเรา | |

## 2. Asset Register

มีของจริงแล้ว เรื่องที่กระทบโครงมากที่สุดคือคิดค่าเสื่อมรายวันหรือรายงวด เพราะหน้า Depreciation Run ที่เสร็จแล้วคิดรายงวด GL

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ | หมายเหตุ |
| --- | --- | --- | --- | --- |
| รหัส | `{Cat}{5 หลัก}` เช่น ME60001 ไม่เกิน 15 ตัว + เลขรัน 4 หลัก | running code ASSET-REGISTER ไม่เกิน 30 ตัว + `-000N` ต่อชิ้น | ตามโครงเรา | เปิดให้ตั้ง format ตามหมวดได้หรือไม่ |
| อายุใช้งาน | ปี (จำนวนเต็ม) ดึงจากหมวด แก้ไม่ได้ | เดือน เก็บต่อใบ | ตามโครงเรา | UI แสดงเป็นปีได้ |
| ซาก | 1 บาทต่อชิ้น คงที่ | `salvage_rate` % + `salvage_value` ต่อชิ้น | ตามโครงเรา | |
| วิธีคิดค่าเสื่อม | เส้นตรงอย่างเดียว รายวัน (÷ อายุ × 365) | เส้นตรง / declining balance / none รายงวด GL | **ต้องตัดสินใจ** | ถ้าเปลี่ยนเป็นรายวัน ต้องรื้อ Depreciation Run |
| คิดค่าเสื่อมหรือไม่ | ธง `calc_depre` | `depreciation_method = none` | ตามโครงเรา | |
| บัญชี 3 ตัว | เก็บที่ทรัพย์สิน แต่ละขามี Cost Center + Dimension ของตัวเอง | อ่านจากหมวด dimension ชุดเดียวต่อใบ | **ต้องตัดสินใจ** | ต้องแยก CC/dimension ต่อขาหรือไม่ |
| ค่าเสื่อมสะสมยกมา | ฟิลด์บนทรัพย์สิน | `register_type = opening` + `opening_accum_dep` | ตามโครงเรา | |
| วันที่ | Invoice Date / Input Date / Acquire Date | `doc_date`, `depreciation_start_date` | เพิ่ม/ทำใหม่ | เพิ่ม invoice_date |
| ฟิลด์เพิ่มเติม | holder, barcode, vendor, invoice_no, photo, specification, remark หลายแถว | ไม่มี | เพิ่ม/ทำใหม่ | |
| Copy หลายรหัส (สูงสุด 50) | มี | ไม่มี | เพิ่ม/ทำใหม่ | คัดลอกใบ Register เป็นใบใหม่ได้สูงสุด 50 ใบ แต่ละใบได้รหัสของตัวเองและแก้แผนก สถานที่ หรือผู้ถือครองแยกกันได้ ต่างจาก quantity ที่ให้หลายชิ้นในใบเดียวโดยค่าทุกช่องเหมือนกัน |
| แท็บประวัติ | ค่าเสื่อม / โอนย้าย / กลุ่ม / ตรวจนับ / จำหน่าย | รายการชิ้น + ค่าเสื่อมดูจากหน้า Run | เพิ่ม/ทำใหม่ | เพิ่มตามโมดูลที่ทำ |
| พิมพ์ QR | มี | ไม่มี | เพิ่ม/ทำใหม่ | |

ยังไม่ได้ตรวจว่าหน้า list มีการ์ด KPI และป้าย Expired ตาม FRD ครบหรือไม่

## 3. Pre-Register Asset

ยังไม่มีเลยทั้ง FE และ BE ตอนนี้ผู้ใช้สร้าง Register ด้วยมือ และหน้า GRN/AP ไม่มีจุดต่อกับทรัพย์สิน

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ | หมายเหตุ |
| --- | --- | --- | --- | --- |
| แหล่งข้อมูล | บรรทัดบัญชีทรัพย์สินจาก AP Invoice หรือ GRN ดึงตามช่วงวันที่ ต่อ BU เลือกทางเดียว | ไม่มี | เพิ่ม/ทำใหม่ | |
| สถานะ | DRAFT / POSTED / VOID + Un-Void | — | **ต้องตัดสินใจ** | POSTED ของ FRD = "ลงทะเบียนแล้ว" ซึ่งคนละความหมายกับ posted (ลง GL) ของเรา ควรตั้งชื่อใหม่ |
| การลงทะเบียน | Single (1 รหัส × n ชิ้น) / Multiple (K รหัส หารจำนวนให้ เช่น 8 → 3, 3, 2 เศษปัดไปรหัสสุดท้าย) | — | ตาม FRD | Single = 1 ใบ Register, Multiple = K ใบ |
| ย้อนรอยต้นทาง | `prereg_id`, `source_module/doc/line` unique ต่อบรรทัด | `source_doc_ref` ข้อความอิสระ | ตาม FRD | เพิ่ม FK |
| การตั้งค่า | แหล่งข้อมูล, format รหัส (CAT_DEPT / CAT_ONLY), บัญชีที่นับเป็นทรัพย์สิน | — | เพิ่ม/ทำใหม่ | config ต่อ BU |
| สิทธิ์ | AS_PREREG_VIEW / IMPORT / CREATE / VOID | — | เพิ่ม/ทำใหม่ | ผูกกับ license `accounting.asset` |
| Cost Center ของหมวด | สืบทอดจากหมวด | หมวดไม่มี CC | ตาม FRD | |

## 4. Asset Disposal

มีแค่เปลือก: เมนู `/asset/disposal`, เลขรัน ASSET-DISPOSAL (FD) และ workflow type แต่ route ชี้ไปหน้าเอกสาร mock ตัวกลาง และ backend ไม่มีตาราง/service มีแค่ `tb_asset.disposed_at` กับสถานะ disposed ที่ยังไม่มีใครเขียน

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ | หมายเหตุ |
| --- | --- | --- | --- | --- |
| หน้าจอ | list + KPI + detail 3 ส่วน + ตาราง JV | หน้า mock ตัวกลาง | เพิ่ม/ทำใหม่ | |
| Backend | `asset_disposal_header` + `asset_disposal_gl_detail` | ไม่มี | เพิ่ม/ทำใหม่ | |
| ขอบเขตใบ | 1 ใบ = 1 ทรัพย์สิน จำหน่ายบางส่วนตาม Remain Qty | ชิ้นแยกเป็นแถวอยู่แล้ว | ตาม FRD | 1 ใบ = ทรัพย์สิน 1 แถวของ `tb_asset` · แบบ lot จำหน่ายบางส่วนได้ ตัด `remain_qty` และตัดทุน/ค่าเสื่อมสะสมตามสัดส่วน · แบบ unit จำหน่ายทั้งชิ้น |
| ประเภท | ขาย (VAT ขาย + ใบกำกับ) / ตัดจำหน่าย | — | ตาม FRD | |
| JV | 5 บรรทัด: Cash/Bank Dr, ค่าเสื่อมสะสม Dr, Gain/Loss, ทุน Cr, VAT ขาย Cr · Gain/Loss = ราคาขายก่อน VAT − NBV | — | ตาม FRD | |
| เลขเอกสาร | `DSP{YYMM}-{Run}` ใช้เป็นเลข JV ด้วย | `FD26110001` และ JV มีเลขของตัวเอง | ตามโครงเรา | |
| แก้ไขหลัง post | แก้แล้ว re-post ได้ระหว่างงวดเปิด | เอกสารบัญชีแก้ผ่าน workflow | ตาม FRD | |
| Void | สร้าง JV กลับรายการ | pattern void มีแล้วใน Register | ตาม FRD | |
| จำหน่ายทีละหลายชิ้น | ของหมดอายุ สร้าง N ใบเต็มจำนวน | — | ตาม FRD | ทำทีหลังได้ |
| Tax Reconciliation | ส่งต่อเป็นภาษีขาย | — | ตาม FRD | ต้องดูว่าฝั่ง AR มีรองรับหรือยัง |

## 5. Asset Group

Asset Group ไม่ใช่ Asset Category: เป็นการจับทรัพย์สินหลายชิ้นเป็นชุด (เช่นระบบ HVAC) สมาชิกเท่ากัน ไม่มีแม่-ลูก ค่าเสื่อมยังคิดต่อชิ้น ยังไม่มีโค้ดส่วนนี้เลย

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ | หมายเหตุ |
| --- | --- | --- | --- | --- |
| ตารางกลุ่ม | `asset_group`: ชื่อ, หมวดหลัก, แผนก, สถานที่, สถานะ, remark | ไม่มี | เพิ่ม/ทำใหม่ | |
| ผูกกับอะไร | `asset_register.asset_group_code` | — | ตาม FRD | `asset_register` ของ FRD = `tb_asset` ของเรา (1 แถวต่อชิ้นหรือต่อล็อต) จึงผูก `asset_group_id` ที่ `tb_asset` ไม่ใช่ที่ใบ `tb_asset_register` |
| รหัส | `{CAT}-GRP-0001` ไม่เกิน 20 ตัว | รหัสหมวดยาวได้ถึง 20 ตัว อาจล้น | **ต้องตัดสินใจ** | ขยายความยาวหรือให้ format ตั้งค่าได้ |
| ยอดรวม | ทุน / ค่าเสื่อมสะสม / NBV ของสมาชิก ACTIVE + KPI 4 ตัวบน list | — | ตาม FRD | คำนวณจาก `tb_asset` |
| กติกา | 1 ชิ้นอยู่ได้ 1 กลุ่ม, ลบกลุ่มที่ยังมีสมาชิกไม่ได้ | — | ตาม FRD | |
| ไฟล์แนบ + ประวัติ | มี | component กลางมี แต่ยังไม่ผูก entity กลุ่ม | เพิ่ม/ทำใหม่ | |

## 6. คำถามค้างและข้อที่ต้องตัดสินใจ

ข้อที่กระทบโครงมากที่สุดคือคิดค่าเสื่อมรายวันหรือรายงวด ตามด้วยการอนุมัติผ่าน workflow หรือสิทธิ์อย่างเดียว

Transfer (เปลี่ยนแผนก / สถานที่ / ผู้ถือครอง) และ Asset Counting ถูกอ้างในแท็บของ Register แต่ยังไม่มี FRD ของตัวเอง

คำถามถึงผู้เขียน FRD:

- [ ] Register แล้วต้องลง JV ด้วยหรือไม่
- [ ] เหตุผลที่เลือกคิดค่าเสื่อมรายวัน มาจากความต้องการของลูกค้าหรือไม่
- [ ] จำหน่ายกลางงวดที่ค่าเสื่อมยังรันไม่ถึง ใช้ NBV ณ วันไหน
- [ ] ค่าเสื่อมที่ post ไปแล้วหลังวันจำหน่าย ต้องกลับรายการหรือไม่
- [ ] "หมดอายุ" คือ NBV ≤ ซาก หรือครบอายุใช้งาน
- [ ] บัญชี Cash/Bank และ Gain/Loss ของ Disposal มาจากไหน (ตั้งที่หมวดหรือเลือกต่อใบ)
- [ ] Void ใบ Disposal ต้องกลับรายการ Tax Reconciliation ด้วยหรือไม่
- [ ] Pre-Register: สถานะ AP/GRN แบบไหนนับว่าดึงได้ ลงทะเบียนบางส่วนได้หรือไม่ และจำนวนต้องเป็นจำนวนเต็มหรือไม่
- [ ] Group: มีสมาชิกต่างหมวดได้หรือไม่ และสมาชิกที่จำหน่ายแล้วยังอยู่ในกลุ่มหรือไม่
- [ ] Location และ Department บังคับกรอกตาม FRD หรือเว้นว่างได้แบบปัจจุบัน
- [ ] เงื่อนไข `Acquire Date ≤ Input Date` กลับด้านหรือเปล่า
- [ ] ของชิ้นเล็กมูลค่าต่ำ (ช้อน จาน แก้ว ผ้า) ควรเป็นทรัพย์สินถาวร หรือเป็น Operating Equipment ที่ตั้งค่าใช้จ่าย/ตัดจ่ายแบบ base stock และควรมีเกณฑ์มูลค่าขั้นต่ำที่หมวดหรือไม่
- [ ] ทรัพย์สินแบบ lot: โอนย้ายแผนก/สถานที่บางส่วนได้หรือไม่ (ถ้าได้ต้องแยกล็อตเป็นแถวใหม่)
- [ ] ทรัพย์สินแบบ lot: จำหน่ายบางส่วนตัดทุนและค่าเสื่อมสะสมตามสัดส่วนตรง ๆ และเศษจากการปัดไปลงที่ใด
