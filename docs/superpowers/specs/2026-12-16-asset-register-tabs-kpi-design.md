# Asset Register: KPI, ฟิลด์ที่ขาด และหน้า detail แบบแท็บ — Design

วันที่ 2026-12-16 · ต้นทาง: mockup `carmen_cloud_erp_asset_register_screen_2_v1_5.html` (Google Drive, 6 ธ.ค. 2026) เทียบกับหน้า Register ที่ขึ้น dev แล้ว (FE #829/#830, BE #1176/#1177)

## ทำไม

mockup v1.5 ของทีมออกแบบมีของที่หน้า Register ปัจจุบันยังไม่มี: การ์ด KPI บนรายการ, ฟิลด์บางตัว, และหน้า detail ที่แบ่งประวัติเป็นแท็บ ผู้ใช้ต้องการเติมของเหล่านี้ **โดยคง UI pattern ของแอป** (primitive ใน `components/ui/`, header card แบบ PR, DataGrid, แท็บแบบหน้า AR) ไม่ลอกหน้าตา mockup

## เป้าหมาย

1. รายการ Register มีการ์ด KPI และคอลัมน์ Group / Depre? / NBV
2. หน้า detail ของใบ Register แบ่งเป็นแท็บ และมีแถบสรุปบนหัวเอกสาร
3. เติมฟิลด์ที่ mockup มีแต่หน้าจอยังไม่แสดง

## ไม่ทำ (non-goals)

- **หนึ่งแถว = หนึ่งชิ้น** ตาม mockup — ผู้ใช้เลือกให้หนึ่งแถวยังเป็นหนึ่งใบ Register (โอนย้าย, CC/Dimension, workflow ทำทั้งใบตาม Doc rev 108)
- แท็บ / โมดูล Asset Counting — นอกขอบเขต FRD ที่ตัดสินแล้ว
- รูปถ่ายทรัพย์สิน และคอลัมน์ Photo — component แนบไฟล์ตัวเดียวอยู่ใน `routes/accounting/accounts-payable/` ต้องย้ายเป็นของกลางก่อน (งานแยก)
- ปุ่ม Disposal / Assign Group / Pre-Asset บนแถบเครื่องมือของใบ — ยังทำที่หน้าของแต่ละเรื่อง
- สูตรค่าเสื่อมใน mockup `(Cost − Init. Accum − Salvage) ÷ (Life × 365)` — **ใช้สูตรที่ตัดสินแล้ว** (NBV สิ้นเดือนก่อน − ซาก) ÷ วันคงเหลือ; ไม่แสดงสูตรบนหน้าจอ
- Tax Profile / บรรทัดภาษีขายในการจำหน่าย — อยู่ในงาน Tax Reconciliation ที่พักไว้

## Anti-goals

- หน้าตาต่างจากหน้าเอกสารอื่นในแอป (สีเอง ขนาดตัวอักษรนอก ladder การ์ดซ้อนการ์ด)
- KPI ที่นับแค่หน้าที่เห็น แล้วอ่านเหมือนยอดรวมทั้งหมด

## ข้อจำกัด

- Module boundary: ทุกไฟล์อยู่ flat ใน `routes/accounting/asset/`; ห้าม import ข้ามโมดูลใต้ `routes/`
- DataGrid ใหม่ทุกตัวต้อง `"use no memo"` + memo columns และ data (ดู `routes/CLAUDE.md`)
- โหมดดูเปลี่ยนข้อความด้วย view flag ไม่ใช่ `disabled`; ฟิลด์ General อยู่ใน header card
- Dark mode ต้องอ่านได้; สถานะใช้ `text-success-ink` / `text-warning-ink`
- BE: field ใหม่ต้องมีทั้ง micro serializer และ gateway `@Serialize`/swagger; api_name ใหม่ต้องเพิ่มใน rpc-contract + `app-api-catalog.generated.ts` ด้วยมือ (ห้าม `gen:rpc-contract`); logic คืน Result
- api_name ใหม่ต้องเติม allowlist ก่อน FE บน UAT/prod (ไม่งั้นผู้ใช้ถูก logout)
- ไม่ผูก license key ใหม่

## Approaches ที่พิจารณา

| ทาง | คืออะไร | แลกกับอะไร |
|---|---|---|
| **A. แถว = ใบ Register, detail แบ่งแท็บ (เลือก)** | คงหน่วยเอกสารเดิม เพิ่มแท็บประวัติและ KPI | ประวัติดูต่อใบ ไม่ใช่ต่อชิ้น (แก้ด้วยคอลัมน์ asset no. ในแท็บประวัติ) |
| B. แถว = ชิ้นตาม mockup | หน้า detail ต่อชิ้นพร้อมแท็บประวัติ | การแก้ไขยังต้องไปที่ใบ Register → ผู้ใช้เจอหน้าสองแบบ; ต้องมี API รายการต่อชิ้น |

ผู้ใช้เลือก A

## การออกแบบ

### 1. หน้ารายการ (`asset-register-list.route.tsx`)

```
[ทรัพย์สินที่ใช้งาน n ชิ้น · ครบอายุ m]  [ทุนรวม THB]  [ค่าเสื่อมสะสม THB]  [NBV THB]
ค้นหา · ตัวกรอง (หมวด · Group · สถานะ)
# | รหัส | วันที่ | ชื่อ | หมวด | Group | Location / Dept | Holder | Depre? | Qty | ทุน | NBV | สถานะ
```

- KPI ใช้การ์ดสถิติแบบเดียวกับหน้า Asset Group / Pre-Register; **นับทุกใบที่ตรงตัวกรอง** (มีบรรทัดอธิบายใต้การ์ดแบบหน้า Group)
  - ทรัพย์สินที่ใช้งาน = จำนวนชิ้นสถานะ active + fully_depreciated ของใบที่ posted; บรรทัดรอง "ครบอายุ m" = ชิ้น fully_depreciated
  - ทุนรวม / ค่าเสื่อมสะสม / NBV = ผลรวมของชิ้นที่ยังไม่จำหน่ายในใบที่ posted (base currency)
- คอลัมน์ใหม่: **Group** (กลุ่มของชิ้นแรกที่มีกลุ่ม + "+n" เมื่อมีหลายกลุ่ม, "—" เมื่อไม่มี), **Depre?** (Yes/No จาก calc_depre ของหมวด), **NBV** (ผลรวม NBV ของชิ้นที่ยังไม่จำหน่าย); Location และ Department รวมเป็นคอลัมน์เดียว
- ตัวกรองใหม่: Group (รวม "ไม่สังกัดกลุ่ม")

### 2. หน้า detail (`asset-register-detail.route.tsx`)

หัวเอกสาร (header card เดิม) เพิ่มแถบสรุปด้านขวาเมื่อใบ posted: **Remain Qty · NBV · โอนล่าสุด** (ไม่มี "นับล่าสุด" เพราะไม่มี Asset Counting)

ปุ่มเดิมคงไว้ (Copy / Transfer / Void / workflow) — Print QR ย้ายไปแท็บ Units

แท็บ (ใช้ primitive Tabs แบบหน้า AR Invoice):

| แท็บ | แสดงเมื่อ | เนื้อหา |
|---|---|---|
| Register | เสมอ | ฟอร์มเดิมทุก section (General, Cost & Depreciation, Accounting 3 ขา) + ฟิลด์ใหม่ข้อ 3 |
| Units | ใบ posted/void | ตารางชิ้นเดิม + คอลัมน์ Serial No., Group; ปุ่ม Print QR |
| Depreciation | ใบ posted/void | บรรทัดค่าเสื่อมของทุกชิ้นในใบ: งวด, asset no., จำนวนเงิน, สะสมก่อน/หลัง, เลข Run (ลิงก์), สถานะ Run |
| Disposal | ใบ posted/void | ใบจำหน่ายที่อ้างชิ้นของใบนี้: เลขที่ (ลิงก์), วันที่, ชนิด, asset no., จำนวน, ราคาขาย, กำไร/ขาดทุน, สถานะ |
| Transfer | ใบ posted/void | ตารางประวัติการโอนเดิม (ย้ายจาก section History) |
| Group | ใบ posted/void | ชิ้น → กลุ่ม (รหัสกลุ่มเป็นลิงก์ไปหน้า Group detail) |

ใบ draft / in_review แสดงแค่แท็บ Register (ยังไม่มีชิ้นหรือประวัติ)

แท็บที่เลือกเก็บใน URL query `?tab=` เพื่อแชร์ลิงก์ / ย้อนกลับแล้วอยู่แท็บเดิม

### 3. ฟิลด์ที่เติม

| ฟิลด์ (mockup) | ที่เก็บ | สถานะตอนนี้ | งาน |
|---|---|---|---|
| Exch. Rate | `tb_asset_register.exchange_rate` | มีใน DB ไม่แสดง | FE แสดงข้าง Currency; แก้ได้เมื่อสกุลเงินไม่ใช่ base |
| Init. Accu. Depre | `tb_asset_register.opening_accum_dep` | มีใน DB | FE แสดงใน Cost & Depreciation (แก้ได้เฉพาะ Register Type = Opening balance) |
| Remark | `tb_asset_register.description` | มีเป็น Description | ใช้ฟิลด์เดิม ไม่เพิ่มคอลัมน์ |
| Calculation Method | — | — | แสดง "Straight-line (daily)" อ่านอย่างเดียว |
| Unit (หน่วยนับ) | **ใหม่** `tb_asset_register.unit_id` → `tb_unit` (+ `unit_name` snapshot) | ไม่มี | migration + DTO/serializer + lookup หน่วยนับใน FE; ไม่บังคับกรอก |
| Serial No. | `tb_asset.serial_no` (ต่อชิ้น) | มีใน DB | แสดง/แก้ในแท็บ Units (แก้ได้ทั้งใบ posted — ไม่กระทบบัญชี) |
| NBV ในส่วน Cost | คำนวณ | ไม่มี | แสดงผลรวม NBV ของชิ้น (อ่านอย่างเดียว) |

### 4. BE ที่ต้องเพิ่ม

1. **ยอดสรุปรายการ** — `GET /api/:bu_code/asset-register` คืน `summary { active_units, fully_depreciated_units, total_cost, total_accum_dep, total_nbv }` คำนวณจากทุกใบที่ตรงตัวกรอง (ไม่ใช่แค่หน้า)
2. **ฟิลด์ต่อแถวในรายการ** — `calc_depre`, `nbv`, `groups: [{id, code}]`
3. **ประวัติต่อใบ** — endpoint ใหม่ `GET /api/:bu_code/asset-register/:id/depreciation-lines` และ `GET /api/:bu_code/asset-register/:id/disposals` (api_name `asset-register.findDepreciationLines`, `asset-register.findDisposals`, สิทธิ์ `accounting.asset.view`)
4. **ชิ้นในใบ** — `units[]` คืน `serial_no`, `asset_group {id, code, name} | null`
5. **แก้ Serial No. ต่อชิ้น** — `PATCH /api/:bu_code/asset-register/:id/units/:asset_id` รับ `serial_no` (สิทธิ์ `accounting.asset.update`)
6. **Unit** — migration `unit_id` + `unit_name` บน `tb_asset_register`, รับใน create/update, คืนใน detail

### 5. การตัดสินเล็ก (ของผู้เขียน ค้านได้)

- KPI ใช้ตัวกรองที่เลือกอยู่ทุกตัว และนับเฉพาะใบ posted
- คอลัมน์ Group เลือก "กลุ่มแรก" ตามลำดับ `unit_no`
- แถวที่ยังเป็น draft / in_review: คอลัมน์ NBV และ Depre? แสดง "—"
- แก้ Serial No. ในแท็บ Units มีปุ่มบันทึกของตัวเอง แยกจากฟอร์มหลักและสถานะ edit/discard ของใบ
- ตรวจแล้วว่า `exchange_rate`, `opening_accum_dep` (ใบ), `serial_no` (ชิ้น), `tb_unit`, `tb_asset_depreciation_line.asset_id` และ `tb_asset_disposal.asset_id` มีอยู่จริงใน schema

## เหลือให้ผู้สร้างตัดสิน

- จะคำนวณ NBV/summary ด้วย Prisma aggregate หรือ raw SQL
- ชื่อคีย์ i18n และข้อความ
- การแบ่ง component ของแต่ละแท็บ (ไฟล์ flat ใน `routes/accounting/asset/`)
- pagination ของแท็บ Depreciation (ใบเก่าที่มีหลายงวด)

## Deploy

migration (unit) → BE micro + gateway → allowlist `asset-register.findDepreciationLines`, `.findDisposals`, `.updateUnit` (UAT/prod) → FE
