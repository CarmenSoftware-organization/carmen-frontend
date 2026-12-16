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

คอลัมน์ "ข้อเสนอ" ด้านล่างเป็นความเห็นฝั่งพัฒนา ยังไม่ใช่ข้อสรุป ตรงกับ dropdown ในฉบับแชร์ (Claude Doc rev 97, 2026-12-16)

## 1. โครงหลักที่กระทบทุกโมดูล

FRD นับ 1 แถวเป็น 1 ทรัพย์สิน แต่ระบบเราใช้ใบ Register ที่แตกเป็นแถว `tb_asset` ทีละชิ้นตอน post
ทุกเรื่องในเอกสารที่ผูกกับทรัพย์สิน (Group, Disposal, Transfer) จึงต้องอ่านว่าผูกกับ `tb_asset`

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ | หมายเหตุ |
| --- | --- | --- | --- | --- |
| หน่วยของทรัพย์สิน | 1 แถว `asset_register` = 1 รหัส + เลขรัน มี Remain Qty | ใบ `tb_asset_register` 1 ใบมีหลายชิ้น post แล้วแตกเป็น `tb_asset` ทีละชิ้น (`code-000N`) | เพิ่ม/ทำใหม่ | ตามหมวด: หมวดตั้ง `tracking_mode` · **unit** แตกเป็น `tb_asset` ทีละชิ้นแบบเดิม (คอมพิวเตอร์ รถ แอร์) · **lot** post แล้วได้ `tb_asset` 1 แถวมี `quantity` + `remain_qty` ค่าเสื่อมคิดทั้งล็อต จำหน่ายบางส่วนตัดทุน/ค่าเสื่อมสะสมตามสัดส่วน (ช้อน จาน แก้ว ผ้า) · ช้อน จาน แก้ว ผ้า ปกติเป็น Operating Equipment ไม่ใช่ทรัพย์สินถาวร แต่ถ้าผู้ใช้บันทึกเป็น asset ก็คำนวณครบทุกอย่างเหมือนทรัพย์สินอื่น (ไม่มีเกณฑ์มูลค่าขั้นต่ำ ไม่ตั้งค่าใช้จ่ายทันที) |
| การอนุมัติ | ไม่มี workflow ใช้สิทธิ์ (Senior Accountant void ได้) | มี workflow ทั้ง Register และ Disposal | ตามโครงเรา | workflow type มีอยู่แล้ว |
| ชื่อสถานะ | ACTIVE / DISPOSED / VOID และคำนวณ Expired เป็นธง | ใบ: draft / in_review / posted / void · ชิ้น: active / fully_depreciated / disposed | ตามโครงเรา | เพิ่มป้าย Expired เมื่อครบอายุ (วันนี้ ≥ Acquire Date + จำนวนปี) |
| แบบตาราง | MySQL: `bigint`, `bu_code`, `carmen_*`, `created_by` เป็นข้อความ | Prisma, uuid, schema ต่อ tenant, `*_by_id` | ตามโครงเรา | ใช้ FRD เป็นรายการฟิลด์เท่านั้น |
| Audit | `carmen_audit_logs` เก็บ IP | activity sheet กลาง | ตามโครงเรา | |
| ทศนิยม | 18,2 / 18,4 | 20,5 | ตามโครงเรา | |

## 2. Asset Register

มีของจริงแล้ว ค่าเสื่อมตัดสินแล้วว่าคิดอัตรารายวันแต่ลงบัญชีรวมรายเดือน หน้า Depreciation Run ยังลงรายงวด GL ได้เหมือนเดิม แต่ยอดแต่ละเดือนต้องเปลี่ยนเป็นตามจำนวนวัน

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ | หมายเหตุ |
| --- | --- | --- | --- | --- |
| รหัส | `{Cat}{5 หลัก}` เช่น ME60001 ไม่เกิน 15 ตัว + เลขรัน 4 หลัก | running code ASSET-REGISTER ไม่เกิน 30 ตัว + `-000N` ต่อชิ้น | ตามโครงเรา | เปิดให้ตั้ง format ตามหมวดได้หรือไม่ |
| อายุใช้งาน | ปี (จำนวนเต็ม) ดึงจากหมวด แก้ไม่ได้ | เดือน เก็บต่อใบ | ตาม FRD | เก็บเป็นปีจำนวนเต็มอย่างเดียว ทั้งที่หมวดและใบ Register (ใบ Register คัดลอกค่าจากหมวด แก้ทับไม่ได้ · อายุที่ไม่ลงตัวปีแก้ที่หมวด แล้วระบบดึงค่าใหม่ไปใช้กับใบเก่าทุกใบในหมวด · หมวดที่มีใบอายุไม่ลงตัวปีแสดงป้ายเตือน · Depreciation Run ข้ามชิ้นที่อายุไม่ลงตัวปีแล้วคิดชิ้นอื่นต่อ) แทน `useful_life_months` ไม่มีเดือน · วันครบอายุ = Acquire Date + จำนวนปี · ต้อง migrate ข้อมูลเดิมที่เป็นเดือน: ค่าที่หาร 12 ลงตัวแปลงเป็นปี ค่าที่ไม่ลงตัว (เช่น 30 เดือน) ถือว่าข้อมูลผิด ต้องให้ผู้ใช้แก้เป็นปีเอง ไม่แปลงอัตโนมัติ |
| ซาก | 1 บาทต่อชิ้น คงที่ | `salvage_rate` % + `salvage_value` ต่อชิ้น | ตามโครงเรา | |
| วิธีคิดค่าเสื่อม | เส้นตรงอย่างเดียว รายวัน (÷ อายุ × 365) | เส้นตรง / declining balance / none รายงวด GL | เพิ่ม/ทำใหม่ | คิดอัตรารายวัน แต่ลงบัญชีรวมเป็นรายเดือน เส้นตรงเท่านั้น ตัด declining balance ออกจากระบบ · อัตรารายวัน = (NBV สิ้นเดือนก่อนหน้า − ซาก) ÷ วันคงเหลือของอายุ คิดใหม่ทุกเดือน · ค่าเสื่อมของงวด = อัตรารายวัน × จำนวนวันของงวด (เดือนแรกนับจาก Acquire Date และใช้ NBV = ทุน) · วันคงเหลือนับตามปฏิทินจริงถึงวันครบอายุ (Acquire Date + จำนวนปี) · ขายกลางเดือน: ค่าเสื่อมสะสม ณ วันขาย = ค่าเสื่อมสะสมต้นเดือน + อัตรารายวัน × จำนวนวันตั้งแต่ต้นเดือนถึงวันก่อนวันขาย (วันขายไม่นับเป็นวันที่มีค่าเสื่อม) ค่าเสื่อมส่วนนี้ลงใน JV ของใบ Disposal และ Depreciation Run ของเดือนนั้นข้ามชิ้นที่จำหน่ายแล้ว · ห้ามบันทึก Disposal ลงวันที่ในเดือนที่ Depreciation Run ลงบัญชีแล้ว ต้องล้าง Run เดือนนั้นก่อน บันทึก Disposal แล้วค่อยลงบัญชี Run ใหม่ จึงไม่มีค่าเสื่อมหลังวันจำหน่ายให้กลับรายการ · ปัจจุบันคิดเต็มเดือนเท่ากันทุกเดือน ไม่ pro-rata ต้องแก้ Depreciation Run |
| คิดค่าเสื่อมหรือไม่ | ธง `calc_depre` | `depreciation_method = none` | ตามโครงเรา | |
| บัญชี 3 ตัว | เก็บที่ทรัพย์สิน แต่ละขามี Cost Center + Dimension ของตัวเอง | อ่านจากหมวด dimension ชุดเดียวต่อใบ | เพิ่ม/ทำใหม่ | รหัสบัญชีทั้ง 3 ขา (Asset Cost, Accumulated Depreciation, Depreciation Expense) สืบทอดจาก Asset Category แบบ read-only · Cost Center และ Dimension กำหนดแยกอิสระต่อขา เช่น Asset Cost กับ Accum. Depre ลง CC GEN ส่วน Depreciation Expense ลง CC ของแผนกเจ้าของ (601 Engineering, 503 IT) · ตั้งที่ระดับใบ Register ทุกชิ้นในใบใช้ค่าเดียวกัน · JV ค่าเสื่อมต้องแยกบรรทัดตาม CC/Dimension · Register แล้วลง JV ด้วย (ขา Asset Cost ใช้ CC/Dimension ของขานั้น) |
| ค่าเสื่อมสะสมยกมา | ฟิลด์บนทรัพย์สิน | `register_type = opening` + `opening_accum_dep` | ตามโครงเรา | |
| วันที่ | Invoice Date / Input Date / Acquire Date | `doc_date`, `depreciation_start_date` | เพิ่ม/ทำใหม่ | Input Date = วันบันทึกเข้าระบบ (`doc_date`) · Acquire Date = วันได้มา และเป็นวันเริ่มคิดค่าเสื่อมรายวัน (รวม `depreciation_start_date` เข้าไป) · เงื่อนไข Acquire ≤ Input · Invoice Date เก็บเป็นข้อมูลอ้างอิง ไม่มีผลกับการคำนวณ |
| ฟิลด์เพิ่มเติม | holder, barcode, vendor, invoice_no, photo, specification, remark หลายแถว | ไม่มี | เพิ่ม/ทำใหม่ | |
| Copy หลายรหัส (สูงสุด 50) | มี | ไม่มี | เพิ่ม/ทำใหม่ | คัดลอกใบ Register เป็นใบใหม่ได้สูงสุด 50 ใบ แต่ละใบได้รหัสของตัวเองและแก้แผนก สถานที่ หรือผู้ถือครองแยกกันได้ ต่างจาก quantity ที่ให้หลายชิ้นในใบเดียวโดยค่าทุกช่องเหมือนกัน |
| แท็บประวัติ | ค่าเสื่อม / โอนย้าย / กลุ่ม / ตรวจนับ / จำหน่าย | รายการชิ้น + ค่าเสื่อมดูจากหน้า Run | เพิ่ม/ทำใหม่ | เพิ่มตามโมดูลที่ทำ |
| โอนย้าย (Transfer) | อ้างในแท็บประวัติ แต่ยังไม่มี FRD | ไม่มี และยังไม่มีช่อง Holder | เพิ่ม/ทำใหม่ | ปุ่ม Transfer แยกเฉพาะ โอนทั้งใบ Register (ทุกชิ้นย้ายพร้อมกัน สอดคล้องกับ CC/Dimension ระดับใบ ล็อตโอนได้ทั้งล็อตเท่านั้น) บันทึกประวัติการเปลี่ยน Department, Location และ Holder (ผู้ถือครอง พิมพ์ชื่อพนักงานเอง ไม่ผูกกับผู้ใช้ในระบบ) พร้อมเหตุผลการโอนย้าย · ไม่ผ่าน workflow บันทึกแล้วมีผลทันที เป็นประวัติเท่านั้น · CC/Dimension ทั้ง 3 ขาไม่เปลี่ยนตามแผนกใหม่ ค่าเสื่อมเดือนที่โอนจึงไม่ต้องแบ่งตามวัน · อัปเดต Last Transfer Date บนแถบสรุปส่วนหัวทันที · ใช้ค้นหาและตรวจนับว่าพนักงานคนใดถือครองชิ้นใดอยู่ · Location และ Department บังคับกรอกตาม FRD (ทั้งตอน Register และตอนโอน) |
| Asset Location / Asset Department | บังคับกรอก | ใช้ `tb_department` และ `tb_location` (คลังสินค้า) ร่วมกับทั้งระบบ | เพิ่ม/ทำใหม่ | แยกเป็น master ของทรัพย์สินเอง: Asset Location และ Asset Department ไม่ใช้ Location คลังสินค้าและ Department ของระบบ · ใช้ทั้งใน Register, Pre-Register, Transfer และ Group |
| พิมพ์ QR | มี | ไม่มี | เพิ่ม/ทำใหม่ | |

ยังไม่ได้ตรวจว่าหน้า list มีการ์ด KPI และป้าย Expired ตาม FRD ครบหรือไม่

## 3. Pre-Register Asset

ยังไม่มีเลยทั้ง FE และ BE ตอนนี้ผู้ใช้สร้าง Register ด้วยมือ และหน้า GRN/AP ไม่มีจุดต่อกับทรัพย์สิน

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ | หมายเหตุ |
| --- | --- | --- | --- | --- |
| แหล่งข้อมูล | บรรทัดบัญชีทรัพย์สินจาก AP Invoice หรือ GRN ดึงตามช่วงวันที่ ต่อ BU เลือกทางเดียว | ไม่มี | เพิ่ม/ทำใหม่ | ดึงได้เฉพาะ AP Invoice / GRN ที่ commit แล้ว |
| สถานะ | DRAFT / POSTED / VOID + Un-Void | — | **ต้องตัดสินใจ** | POSTED ของ FRD = "ลงทะเบียนแล้ว" ซึ่งคนละความหมายกับ posted (ลง GL) ของเรา ควรตั้งชื่อใหม่ |
| การลงทะเบียน | Single (1 รหัส × n ชิ้น) / Multiple (K รหัส หารจำนวนให้ เช่น 8 → 3, 3, 2 เศษปัดไปรหัสสุดท้าย) | — | ตาม FRD | Single = 1 ใบ Register, Multiple = K ใบ (แก้จำนวนต่อรหัสได้) · ลงทะเบียนบางส่วนไม่ได้ ผลรวมต้องเท่าจำนวนทั้งบรรทัด · จำนวนเป็นจำนวนเต็ม · แต่ละรหัสแก้ชื่อ หมวด Department Location และแนบรูปได้ · Input Date และ Acquire Date แก้ได้ (Acquire Date ตั้งต้นเท่าวันที่ Invoice ต่างจากหน้าจอ FRD v1.3 ที่ล็อกไว้) Invoice Date เป็นค่าอ้างอิง · อายุ ซาก บัญชี และ CC มาจากหมวด แก้ไม่ได้ |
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
| ขอบเขตใบ | 1 ใบ = 1 ทรัพย์สิน จำหน่ายบางส่วนตาม Remain Qty | ชิ้นแยกเป็นแถวอยู่แล้ว | ตาม FRD | 1 ใบ = ทรัพย์สิน 1 แถวของ `tb_asset` · แบบ lot จำหน่ายบางส่วนได้ ตัด `remain_qty` และตัดทุน/ค่าเสื่อมสะสมตามสัดส่วนตรง ๆ เศษจากการปัดยกไปกับส่วนที่ยังเหลือในล็อต · แบบ unit จำหน่ายทั้งชิ้น |
| ประเภท | ขาย (VAT ขาย + ใบกำกับ) / ตัดจำหน่าย | — | ตาม FRD | |
| JV | 5 บรรทัด: Cash/Bank Dr, ค่าเสื่อมสะสม Dr, Gain/Loss, ทุน Cr, VAT ขาย Cr · Gain/Loss = ราคาขายก่อน VAT − NBV | — | ตาม FRD | บัญชี Cash/Bank และ Gain/Loss เลือกต่อใบ Disposal (ไม่ได้ตั้งที่หมวด) · ทุนกับค่าเสื่อมสะสมมาจากหมวดตามเดิม |
| เลขเอกสาร | `DSP{YYMM}-{Run}` ใช้เป็นเลข JV ด้วย | `FD26110001` และ JV มีเลขของตัวเอง | ตามโครงเรา | |
| แก้ไขหลัง post | แก้แล้ว re-post ได้ระหว่างงวดเปิด | เอกสารบัญชีแก้ผ่าน workflow | ตาม FRD | |
| Void | สร้าง JV กลับรายการ | pattern void มีแล้วใน Register | ตาม FRD | |
| จำหน่ายทีละหลายชิ้น | ของหมดอายุ สร้าง N ใบเต็มจำนวน | — | ตาม FRD | ทำทีหลังได้ |
| Tax Reconciliation | ส่งต่อเป็นภาษีขาย | — | ตาม FRD | ต้องดูว่าฝั่ง AR มีรองรับหรือยัง · Void ใบ Disposal ต้องกลับรายการ Tax Reconciliation ด้วย |

## 5. Asset Group

Asset Group ไม่ใช่ Asset Category: เป็นการจับทรัพย์สินหลายชิ้นเป็นชุด (เช่นระบบ HVAC) สมาชิกเท่ากัน ไม่มีแม่-ลูก ค่าเสื่อมยังคิดต่อชิ้น ยังไม่มีโค้ดส่วนนี้เลย

| เรื่อง | FRD | ปัจจุบัน | ข้อเสนอ | หมายเหตุ |
| --- | --- | --- | --- | --- |
| ตารางกลุ่ม | `asset_group`: ชื่อ, หมวดหลัก, แผนก, สถานที่, สถานะ, remark | ไม่มี | เพิ่ม/ทำใหม่ | |
| ผูกกับอะไร | `asset_register.asset_group_code` | — | ตาม FRD | `asset_register` ของ FRD = `tb_asset` ของเรา (1 แถวต่อชิ้นหรือต่อล็อต) จึงผูก `asset_group_id` ที่ `tb_asset` ไม่ใช่ที่ใบ `tb_asset_register` |
| รหัส | `{CAT}-GRP-0001` ไม่เกิน 20 ตัว | รหัสหมวดยาวได้ถึง 20 ตัว อาจล้น | **ต้องตัดสินใจ** | ขยายความยาวหรือให้ format ตั้งค่าได้ |
| ยอดรวม | ทุน / ค่าเสื่อมสะสม / NBV ของสมาชิก ACTIVE + KPI 4 ตัวบน list | — | ตาม FRD | คำนวณจาก `tb_asset` |
| กติกา | 1 ชิ้นอยู่ได้ 1 กลุ่ม, ลบกลุ่มที่ยังมีสมาชิกไม่ได้ | — | ตาม FRD | สมาชิกต่างหมวดได้ · สมาชิกที่จำหน่ายแล้วยังอยู่ในกลุ่ม (ยอดรวมนับเฉพาะ ACTIVE) |
| ไฟล์แนบ + ประวัติ | มี | component กลางมี แต่ยังไม่ผูก entity กลุ่ม | เพิ่ม/ทำใหม่ | |

## 6. คำถามค้างและข้อที่ต้องตัดสินใจ

ค่าเสื่อม อายุ วันที่ และความหมายของหมดอายุตัดสินแล้ว คำตอบอยู่ในตารางของแต่ละหัวข้อ ที่ยังต้องตัดสินเหลือ 2 แถวในตาราง คือสถานะของ Pre-Register และรหัสของ Group

Transfer ตัดสินแนวทางแล้ว (แถว "โอนย้าย" ในตาราง Register) ส่วน Asset Counting ถูกอ้างในแท็บของ Register แต่ยังไม่มี FRD ของตัวเอง

คำถามถึงผู้เขียน FRD: ข้อเดิมตอบครบแล้ว คำตอบอยู่ในหมายเหตุของตารางแต่ละหัวข้อ เหลือ 2 ข้อใหม่จากการแยก Asset Location / Asset Department

- [ ] Asset Department ผูกกับ Cost Center หรือไม่: ตอนนี้ CC ของแต่ละขาบัญชีตั้งอิสระที่ใบ Register ถ้า Asset Department มี CC ประจำ ระบบเติม CC ของขา Depreciation Expense ให้อัตโนมัติได้ (เช่น แผนก 503 IT ใช้ CC 503) และผู้ใช้ยังแก้ทับได้หรือไม่
- [ ] ใบ Register เดิมที่ชี้ Department และ Location ของระบบ: ย้ายมาใช้ Asset Location / Asset Department อัตโนมัติ (สร้าง master ใหม่จากค่าที่ใช้อยู่) หรือให้ผู้ใช้ตั้งค่าใหม่เอง
