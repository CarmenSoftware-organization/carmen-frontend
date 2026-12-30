# GL Budget config — ตั้งงบประมาณให้ครบเท่า Carmen4 + dimension ต่อบรรทัด

**วันที่:** 2026-11-30 · **รีโป:** carmen-turborepo-backend (micro-business, gateway, prisma tenant) + carmen-frontend
**อ้างอิง:** Carmen4 `https://dev.carmen4.com/#/budget` · BE spec `docs/superpowers/specs/2026-09-09-gl-core-accounting-design.md` §3.4 (plan c1, PR #617)

## 1. เจตนา

ผู้ใช้ที่ย้ายจาก Carmen4 ต้องตั้งงบประมาณรายปีใน CARMEN BLUE ได้**ครบฟังก์ชันเท่า Carmen4** (ไม่จำเป็นต้องหน้าตาเหมือน)
และเพิ่มสิ่งที่ Carmen4 ทำได้ไม่เต็มที่: ตั้งงบแยกตาม **dimension** ของบรรทัด (เช่น บัญชีเดียวกันแยกงบตาม event/โครงการ)
โดยให้ข้อมูลอยู่ในรูปที่รายงาน budget vs actual และ budget check ในอนาคตใช้ต่อได้ทันที

### ของที่ Carmen4 ทำ (สำรวจ 2026-11-30)
- หนึ่งรายการ = ปี × Department × บัญชี (+ช่อง Dimension) กรอก 12 งวด
- หน้าสร้าง: สามปีเคียงกัน (ปีก่อนอ่านอย่างเดียว · ปีนี้ · ปีหน้า) ปุ่ม **COPY TO >>** คัดลอกคอลัมน์ไปปีถัดไป
- แท็บ Revision Budget: Revision 1–4 เป็นคอลัมน์ตายตัวต่อบัญชี หัวคอลัมน์เปลี่ยนชื่อได้
- ปีที่อยู่ในงวดที่ปิดแล้วแก้ไม่ได้ ("Cannot edit this Year in this budget it is within closed period")

## 2. เป้าหมาย / ไม่ทำ / ห้ามเกิด

**เป้าหมาย**
1. หน้า list ชุดงบ (ปี · revision · ชื่อ · สถานะ · ยอดรวม · audit) + สร้าง / แก้ / ลบ draft / activate
2. หน้ารายละเอียดชุดงบ: บรรทัดจัดกลุ่มเป็น **cost center × บัญชี × ชุดค่า dimension** แต่ละกลุ่มกรอก 12 งวด
   พร้อมคอลัมน์อ้างอิง "ปีก่อน (ชุด active)" อ่านอย่างเดียว
3. คัดลอกชุดงบ → **revision ถัดไปของปีเดียวกัน** หรือ → **ปีถัดไป** (แทน COPY TO >>)
4. มุมมอง**เทียบ revision** ทุกชุดของปีเดียวกันต่อกลุ่มบรรทัด (แทนแท็บ Revision 1–4 แต่ไม่จำกัด 4)
5. **ห้ามแก้ยอดของงวดที่ปิด/ล็อกแล้ว** (บังคับที่ backend)
6. **dimension ต่อกลุ่มบรรทัด** ตามกฎ dimension ของบัญชี (`tb_gl_account_dimension_rule`) แบบเดียวกับบรรทัด JV
   และ dimension เป็นส่วนหนึ่งของตัวระบุบรรทัด (บัญชีเดียวกันมีหลายกลุ่มได้เมื่อค่า dimension ต่างกัน)

**ไม่ทำในรอบนี้**
- budget check / เตือนหรือบล็อกเกินงบตอนบันทึก PR/PO/JV
- รายงาน budget vs actual (แต่ออกแบบให้ทำต่อได้)
- Excel import/export, ปุ่มเกลี่ยยอดเท่ากัน 12 งวด, workflow อนุมัติงบ
- เปลี่ยนชื่อ "คอลัมน์ revision" แบบ Carmen4 — ใช้ฟิลด์ `name` ของชุดงบแทน (มีอยู่แล้ว)

**ห้ามเกิด (anti-goals)**
- ยอดงบของงวดที่ปิดแล้วเปลี่ยนได้ ไม่ว่าทางแก้ตรง ทางคัดลอก หรือทางสร้างใหม่
- สองบรรทัดที่ตัวระบุเหมือนกัน (cost center + บัญชี + ชุด dimension + งวด) อยู่ในชุดงบเดียวกัน
- ค่า dimension ที่ผิดกฎของบัญชี (ขาดมิติบังคับ / ค่าที่ไม่อนุญาต) ถูกบันทึกลงงบ

## 3. ข้อจำกัดจากของเดิม

- BE `gl-budgets` (merge แล้ว PR #617): `tb_gl_budget` (fiscal_year, revision auto = max+1, name, status draft→active→superseded,
  active ได้ชุดเดียวต่อปี — partial unique ใน migration) + `tb_gl_budget_detail` (cost_center_id?, chart_of_accounts_id,
  period_no 1–12, amount Decimal(20,5)) partial unique `glbudgetdetail_key_live_u` บน (budget_id, COALESCE(cost_center_id,nil), coa, period_no)
- endpoint: `GET/POST api/:bu_code/gl-budgets`, `GET/PATCH/DELETE :gl_budget_id`, `POST :gl_budget_id/activate`;
  update เป็น delta `details.add/update/remove`, แก้ได้เฉพาะ draft (`GL_BUDGET_NOT_DRAFT`)
- permission resource `accounting.gl.budget` × view/create/update/delete/activate และ license key `accounting.gl.budget`
  มีใน seed แล้ว · FE ยังไม่มี `PERMISSIONS.accounting.gl_budget` และไม่มีหน้า budget เลย
- ช่อง `dimension` JSON ของบรรทัดงบถูกถอดแล้ว (BE `36b4abf27`) — ไม่มีข้อมูล dimension เก่าต้องย้าย
- dimension ของเอกสารอื่นใช้ตารางลูก `tb_<doc>_detail_dimension` (typed: value_text/number/date/boolean/dimension_value_id
  + snapshot dimension_code/value_code) และ validator กลาง `gl-dimension.validator.ts` (`validateLineDimensions`)
  + `dimensionRowKey()` ใน `master/dimension/line-dimension/typed-value.ts`
- งวดบัญชี: `tb_gl_period` (fiscal_year, period_no, status `open|closed|locked`)
- FE: GL อยู่ใต้ URL `/general-ledger/*` แต่โค้ดอยู่ `routes/accounting/` (ตั้งใจ) · ของ dimension ใช้ซ้ำได้:
  `components/dimension/document-line-dimension-row.tsx`, `hooks/use-line-dimension-rules.ts`
- `LICENSE_ENFORCEMENT` เปิดทุก env: เมนูผูก `accounting.gl.budget` จะล็อกจนกว่า BU ถูก assign feature นี้
- endpoint ใหม่ = api_name ใหม่ ต้องเข้า allowlist ก่อน FE ไม่งั้นผู้ใช้ถูก logout (401 → clear token)

## 4. แนวทางที่พิจารณา

**โครงข้อมูล (ตัดสินกับผู้ใช้ 2026-11-30)**
1. ✅ **คงโครง backend เดิม** — revision คือ "ชุดงบทั้งปี" ทำหน้าจอให้ได้ฟังก์ชันแบบ Carmen4 (คอลัมน์อ้างอิง/คัดลอก/เทียบ revision)
2. ✗ แก้ backend ให้เหมือน Carmen4 (ปี × แผนก × บัญชี, revision 1–4 เป็นคอลัมน์) — ต้องรื้อ schema/API ที่ merge แล้ว และจำกัด 4 revision
   ผู้ใช้ไม่ต้องการหน้าตาเหมือนเดิม ขอแค่ฟังก์ชันครบ

**dimension (ตัดสินกับผู้ใช้ 2026-11-30)**
1. ✅ **dimension เป็นส่วนของตัวระบุบรรทัด** — ตารางลูก `tb_gl_budget_detail_dimension` แบบ JV + กฎตามบัญชี
2. ✗ dimension เป็นป้ายกำกับ ไม่นับในตัวระบุ — บัญชีเดียวมีงบได้ชุดเดียว แยกยอดตาม dimension ไม่ได้
3. ✗ dimension ระดับชุดงบ — ชนกติกา active ชุดเดียวต่อปี

## 5. การออกแบบ

### 5.1 Backend — schema (migration additive ชุดเดียว)

- `tb_gl_budget_detail.dimension_key VARCHAR NOT NULL DEFAULT ''` — คีย์ normalize ของชุดค่า dimension ของบรรทัด
  = `dimensionRowKey()` ของทุกค่า เรียงตาม `dimension_id` ต่อด้วย `|` (ไม่มี dimension = `''`)
- แทน partial unique `glbudgetdetail_key_live_u` ด้วย
  `(budget_id, COALESCE(cost_center_id,nil), chart_of_accounts_id, dimension_key, period_no) WHERE deleted_at IS NULL`
  และปรับ `@@unique` ใน prisma ให้ตรง (ใส่ `dimension_key`) — แถวเดิมได้ `''` ตาม default จึงไม่ชน
- ตารางใหม่ `tb_gl_budget_detail_dimension` คอลัมน์ตาม `tb_gl_jv_detail_dimension` ทุกตัว (FK `gl_budget_detail_id` onDelete Cascade,
  `@@unique([gl_budget_detail_id, dimension_id])`, index ที่ `dimension_value_id`) + relation กลับที่ `tb_dimension`/`tb_dimension_value`
- **ทำไมเก็บต่อแถวงวด ไม่ใช่ต่อกลุ่ม:** schema ปัจจุบันหนึ่งแถว = หนึ่งงวด การเพิ่มตาราง "กลุ่ม" ต้องรื้อโครง detail;
  การซ้ำ dimension 12 แถวต่อกลุ่มยอมได้ (ปริมาณเล็ก) และ query budget vs actual join ตรงได้

### 5.2 Backend — service `gl-budget`

- `IGlBudgetDetailInput` เพิ่ม `dimensions?: IDimensionRef[]` (รูปเดียวกับบรรทัด JV) · serializer คืน `dimensions[]` ต่อแถว (พร้อม code/name ของมิติและค่า)
- `validateLines`: ตรวจ dimension ผ่าน `validateLineDimensions` ตามกฎบัญชีของแต่ละแถว; คำนวณ `dimension_key`;
  คีย์ซ้ำ = `cost_center|coa|dimension_key|period_no` (ทั้งในคำขอและเทียบกับแถวที่มีอยู่ในชุด)
- **ล็อกงวดปิด** — error ใหม่ `GL_BUDGET_PERIOD_CLOSED` (409, พร้อม period_no ที่ผิด):
  งวดที่ `tb_gl_period(fiscal_year, period_no).status ∈ {closed, locked}` ห้าม add/update/remove แถวที่ทำให้ยอดของ
  คีย์นั้นต่างจากเดิม (เดิม = ค่าที่เก็บไว้ในชุดนี้, หรือ 0 ถ้าไม่มีแถว) — ใช้กับ `create`, `update` เท่ากัน
  (การสร้างชุดแรกของปีที่ปิดงวดไปแล้วจึงกรอกยอดงวดที่ปิดไม่ได้ — ตรงกับพฤติกรรม Carmen4)
- **endpoint ใหม่ `POST :gl_budget_id/copy`** body `{ target: 'next_revision' | 'next_year', name? }`
  - `next_revision`: สร้าง draft ปีเดียวกัน revision = max+1 คัดลอกทุกแถว + dimension
  - `next_year`: สร้าง draft ปี +1 คัดลอกยอดตามงวดเดียวกัน
  - การคัดลอกไม่ตรวจล็อกงวดปิด**ของแหล่ง** แต่ `next_year` ตรวจงวดของปีปลายทางตามกฎล็อก (ปกติยังเปิด)
  - ทำใน transaction เดียว ฝั่ง server (ไม่ส่งแถวทั้งชุดผ่าน FE) · คืน `{ id, fiscal_year, revision }`
  - permission: `accounting.gl.budget:create` (route-map override เหมือน activate)
- `findAll` เพิ่ม `total_amount` ต่อชุด (sum ของ live detail) สำหรับคอลัมน์ยอดรวมใน list
- delete ชุด active: คงพฤติกรรมเดิมของ service (ไม่เปลี่ยนในรอบนี้)

### 5.3 Gateway / ops
- route `POST api/:bu_code/gl-budgets/:gl_budget_id/copy` + Swagger + regenerate RPC contract
- api_name ใหม่ของ copy ต้องเข้า allowlist ทุก app ที่ไม่ allow_all **ก่อน** deploy FE
- error catalog: `GL_BUDGET_PERIOD_CLOSED` (+ ข้อความ TH/EN), error ของ dimension ใช้ catalog ที่ JV ใช้อยู่

### 5.4 Frontend

**เมนู/สิทธิ์:** leaf ใหม่ `/general-ledger/budget` ใน `constant/module-list.ts` (`permission: PERMISSIONS.accounting.gl_budget.view`,
`licenseFeature: "accounting.gl.budget"`) · เพิ่ม `PERMISSIONS.accounting.gl_budget` (view/create/update/delete/activate)
ตรงกับ seed backstage · โค้ดอยู่ `routes/accounting/budget/`

**หน้า list** `/general-ledger/budget` — ใช้ list-page-shell มาตรฐาน คอลัมน์: ปี · Revision · ชื่อ · สถานะ (chip) · ยอดรวม · Created/Updated
ตัวกรองปี/สถานะ · ปุ่ม New (สร้าง draft ใหม่: ปี + ชื่อ + หมายเหตุ) · ปุ่ม "Compare revisions" ไปหน้าเทียบของปีที่กรองอยู่

**หน้ารายละเอียด** `/general-ledger/budget/:id` — การ์ดหัวเอกสาร (ปี, revision, ชื่อ, หมายเหตุ, สถานะ) ตามมาตรฐาน detail ·
action: Activate (draft) · Copy → revision ถัดไป / ปีถัดไป · Delete (draft) · Comment/Activity ถ้ามี registry
ตารางกลุ่มบรรทัด (หนึ่งแถว = cost center × บัญชี × dimension):

```
Cost center | Account          | Dimensions            | ปีก่อน (active) | ปีนี้ (รวม 12 งวด)
HO-ADMIN    | 5101 Salary      | Event: MK Event       |    1,200,000    |   1,320,000   [✎] [🗑]
HO-ADMIN    | 5101 Salary      | —                     |      600,000    |     600,000   [✎] [🗑]
                                                      [+ เพิ่มบรรทัดงบ]
```

**ตัวแก้กลุ่มบรรทัด** (sheet/dialog ต่อหนึ่งกลุ่ม — ตรงกับ "หนึ่งรายการ" ของ Carmen4):
เลือก cost center + บัญชี → แถบ dimension (`document-line-dimension-row` + `use-line-dimension-rules` ตามบัญชี) →
ตาราง 12 งวดแนวตั้ง:

```
Period | วันสิ้นงวด  | ปีก่อน (active, อ่านอย่างเดียว) | ปีนี้
  1    | 31/01/2026 |          100,000.00            | [ 110,000.00 ]  (งวดปิด = ช่องล็อก + ไอคอนกุญแจ)
 ...   |            |                                |
 รวม   |            |        1,200,000.00            |   1,320,000.00
                         [คัดลอกจากปีก่อน]            [Cancel] [Save]
```

- Save ส่ง PATCH เฉพาะแถวของกลุ่มนั้น (add/update/remove ≤ 12 แถว) — payload เล็กเสมอ
- ปีก่อน = ชุด `active` ของ `fiscal_year - 1` จับคู่ด้วย cost center + บัญชี + dimension_key; ไม่มี = แสดง "—"
- งวดที่ปิด/ล็อก (จาก GL period ของปีนั้น) แสดงเป็นช่องล็อก — backend ยังเป็นด่านจริง
- ชุดที่ไม่ใช่ draft = ทุกอย่างอ่านอย่างเดียว (ข้อความแนะนำให้ Copy เป็น revision ใหม่)

**หน้าเทียบ revision** `/general-ledger/budget/compare?year=YYYY` — ดึงทุกชุดของปี (findOne รายชุด) ตารางกลุ่มบรรทัด ×
คอลัมน์ revision (ยอดรวมปี) ขยายแถวดู 12 งวดได้ · ชุด active ไฮไลต์ · กลุ่มที่ไม่มีในบาง revision แสดง "—"

i18n TH/EN ครบ · dark mode · 5 ขนาดจอตามมาตรฐาน CARMEN BLUE

### 5.5 กติกาที่ผู้เขียนตัดสินเอง (จาก builder check — ผู้ใช้ตรวจได้)

1. **ไม่มีแถว `tb_gl_period`** ของปี/งวดนั้น = **เปิด** — งวด GL สร้างทีละปีด้วยมือ (`gl-period.createYear`)
   งบปีหน้ามักตั้งก่อนสร้างงวด ล็อกเฉพาะงวดที่มีแถวสถานะ `closed`/`locked`
2. **ยอดงวดปิดที่ติดมากับการคัดลอก** คงไว้และแก้ไม่ได้ (เป็นเจตนา: revision กลางปีห้ามย้อนแก้เดือนที่ปิด) ·
   **ลบกลุ่ม**ที่มียอดไม่เป็นศูนย์ในงวดปิด = ถูกปฏิเสธทั้งคำขอ (`GL_BUDGET_PERIOD_CLOSED`) ให้แก้เฉพาะงวดที่เปิดแทน
3. **เปลี่ยนตัวระบุกลุ่ม** (cost center / บัญชี / dimension) = FE ส่ง remove 12 แถวเดิม + add 12 แถวใหม่ใน PATCH เดียว
   → ติดกฎข้อ 2 ถ้ามียอดในงวดปิด · `details.update` ที่มี `dimensions` = **แทนที่ชุด dimension ทั้งชุด** ของแถวนั้นและคำนวณ `dimension_key` ใหม่
4. **กฎ dimension ของบัญชีเปลี่ยนภายหลัง** — ตรวจเฉพาะแถวที่อยู่ในคำขอ (การ save กลุ่มจึงตรวจทั้ง 12 แถวของกลุ่มนั้น)
   แถวอื่นไม่ถูกตรวจย้อน · `dimension_key` ใช้ `dimensionRowKey()` ตัวเดียวกับ JV (normalize typed value อยู่แล้ว) เรียงตาม `dimension_id`
   (UUID เดียวกันทุก schema ของ BU นั้น — คีย์เปรียบเทียบภายในชุดงบเดียวเท่านั้น)
5. **copy** — `next_year` ได้ revision = max+1 ของปีปลายทาง (1 ถ้าไม่มี) · แถวที่อ้าง cost center / บัญชี / ค่า dimension
   ที่ปิดใช้แล้ว **คัดลอกตามเดิม** (ไม่ทิ้งยอดเงียบ ๆ) และ FE แสดงป้ายเตือนที่กลุ่มนั้น ผู้ใช้แก้ก่อน save กลุ่มได้ ·
   `name` ไม่ส่ง = `"<ชื่อเดิม> (copy)"`
6. **คอลัมน์อ้างอิง** — ตัวแก้กลุ่ม/ตารางรายละเอียด = ชุด active ของ `fiscal_year - 1` · หน้าเทียบ = ทุกชุดของปีเดียวกัน ·
   กลุ่มของปีก่อนที่ไม่มีในชุดนี้ไม่แสดง (ใช้ copy `next_year` เมื่อต้องการยกมาทั้งชุด)
7. `total_amount` ของ `findAll` = ผลรวมแถว live ของแต่ละชุดในหน้านั้น (ไม่ใช่ทั้งตาราง)
8. **migration ไม่ต้อง preflight** — unique ใหม่ต่อคอลัมน์ `dimension_key` เพิ่มจากคีย์เดิม จึงหลวมกว่าเดิมเสมอ แถวเดิมชนไม่ได้ ·
   permission ใน seed backstage ยืนยันแล้ว: `accounting.gl.budget` × view/create/update/delete/activate

## 6. ลำดับ deploy

migration (ทุก schema tenant) → micro-business + gateway → allowlist api_name ของ `copy` (env ที่ไม่ allow_all) →
backstage: assign feature `accounting.gl.budget` ให้ BU ที่ขาย → FE

## 7. ปล่อยให้ผู้สร้างตัดสิน
- รูปแบบ dialog vs sheet ของตัวแก้กลุ่ม, ไอคอน, ข้อความ
- จะ query ปีก่อนด้วย findAll(filter fiscal_year, status=active)+findOne หรือเพิ่ม filter ใน endpoint เดิม
- ลงทะเบียน `tb_gl_budget` ใน activity registry ถ้ายังไม่มี (ทำตาม skill `activity-sheet`)

## 8. แก้ไข 2026-11-30 (หลังทดสอบจริง): หน้าจอแบบ Carmen4 — ทีละบรรทัด ไม่มี master–detail

ผู้ใช้ทดสอบแล้วไม่ต้องการหน้าหัวเอกสาร + ตารางกลุ่ม ต้องการแบบ Carmen4 (`/#/budget`, `/#/budget/create`)
ที่ list เป็น**บรรทัดงบ**โดยตรง และสร้าง/แก้**ทีละบรรทัด**ในฟอร์มเต็มหน้า · Department ของ Carmen4 = Cost center
· backend ไม่เปลี่ยน (ชุดงบ ปี × revision ยังอยู่ แต่ผู้ใช้ไม่ต้องจัดการหัวเอกสารเอง)

- **List `/general-ledger/budget`** — ตัวเลือก ปี + Revision (ทุก revision ของปี, ค่าตั้งต้น = active ถ้ามี ไม่งั้น revision ล่าสุด)
  · แถว = กลุ่ม (cost center × บัญชี × dimension) ของชุดที่เลือก: Cost center · Account · Dimensions · ปีก่อน · ปีนี้
  · action ของ revision ที่เลือก วางบนแถบเดียวกับตัวเลือก: Activate (draft) · Copy ▸ revision ถัดไป / ปีถัดไป · Delete (draft)
  · ปุ่มหลัก **Add** (draft หรือยังไม่มีชุดของปีนั้น) · คลิกแถว = เปิดฟอร์มแก้บรรทัดนั้น · ลบบรรทัดจากแถวได้ (draft)
- **ฟอร์มบรรทัด `/general-ledger/budget/new?year=&budget=`** และ **`/general-ledger/budget/:budgetId/line?key=<groupKey>`** (เต็มหน้า ไม่ใช่ sheet)
  · หัว: Year (อ่านอย่างเดียว) · Cost center · Account · แถบ Dimension
  · แท็บ **Annual**: งวด 1–12 แนวตั้ง · วันสิ้นงวด · ปีก่อน (active, อ่านอย่างเดียว) · ปีนี้ (กรอก) · ปุ่ม COPY จากปีก่อน · งวดปิด = ล็อก
  · แท็บ **Revisions**: ยอดของบรรทัดนี้ในทุก revision ของปีเดียวกัน (อ่านอย่างเดียว) เหมือนคอลัมน์ Revision 1–4 ของ Carmen4
  · Save: ถ้าปีนั้นยังไม่มีชุดงบ → สร้าง draft Rev 1 (ชื่อ `Budget <ปี>`) ก่อนแล้วค่อย PATCH บรรทัด · ชุดที่ไม่ใช่ draft = ฟอร์มอ่านอย่างเดียว
- หน้า detail ของชุดงบและหน้าเทียบ revision เดิม **ถอดออก** (แท็บ Revisions แทน) · logic `groupDelta` / `identityChanged` / lock / dimension ใช้ของเดิม
