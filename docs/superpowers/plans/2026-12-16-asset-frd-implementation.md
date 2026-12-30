# Asset FRD — แผน implement (BE/FE)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> **ข้ามขั้นเขียนเทสต์** ตาม preference ของผู้ใช้: implement → typecheck/lint → commit · ตรวจมือด้วย curl/เบราว์เซอร์แทน

**Goal:** ทำระบบทรัพย์สินให้ตรงกับข้อที่ตัดสินแล้วใน gap analysis (Claude Doc rev 108) ครบ 5 ส่วน: Category, Register (+ค่าเสื่อมรายวัน), Transfer, Disposal, Pre-Register, Group

**Architecture:** ต่อยอดของที่มีอยู่ (`tb_asset_category` / `tb_asset_register` / `tb_asset` / depreciation run) ไม่รื้อโครง: ใบ Register ยังแตกเป็น `tb_asset` ตอน post, ค่าเสื่อมยังลงบัญชีรายงวด GL แต่ยอดคิดจากจำนวนวัน · ของใหม่ (Asset Location/Department, Transfer, Disposal, Pre-Register, Group) เป็น module ใหม่ใน `apps/micro-business/src/asset/` + gateway คู่กัน + route ใหม่ใน FE

**Tech Stack:** BE: NestJS micro-business + backend-gateway, Prisma schema-per-tenant (`packages/prisma-shared-schema-tenant`) · FE: Vite + React Router 7, TanStack Table (`DataGrid`), react-hook-form

**Spec:** `docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md` (ตรงกับ Claude Doc rev 108 https://claude.ai/artifact/KafcX931kFzY7yePgP27cZ)

**Repo:** BE = `../carmen-turborepo-backend` (ย่อ `BE:`) · FE = repo นี้ (ย่อ `FE:`) · `MB` = `BE:apps/micro-business/src/asset` · `GW` = `BE:apps/backend-gateway/src`

## Global Constraints

- อายุใช้งานเป็น **ปีจำนวนเต็ม** อย่างเดียว ทั้งหมวดและใบ Register · ใบ Register แก้ทับไม่ได้ · ไม่มีช่องเลือกหน่วย
- ค่าเสื่อม **เส้นตรงเท่านั้น** ตัด `declining_balance` · ไม่คิดค่าเสื่อม = ธง `calc_depre = false` ที่หมวด (แทน `none`)
- อัตรารายวัน = (NBV สิ้นเดือนก่อนหน้า − ซาก) ÷ วันคงเหลือถึงวันครบอายุ · วันครบอายุ = Acquire Date + N ปี (ปฏิทินจริง) · เดือนแรกนับจาก Acquire Date, NBV = ทุน · ค่าเสื่อมงวด = อัตรารายวัน × จำนวนวันในงวด · ปัด 2 ตำแหน่ง (`round2` เดิม)
- ซาก = **บาทต่อชิ้น** ค่าตั้งต้น 1 ตั้งที่หมวด ใบ Register คัดลอกไป แก้ไม่ได้ · ล็อต: ซากรวม = ซากต่อชิ้น × จำนวน
- รหัสหมวด **≤ 10 ตัว** · รหัสกลุ่ม `{CAT}-GRP-0001`
- บัญชี 3 ขา (Asset Cost / Accum Dep / Dep Expense) อ่านจากหมวดแบบ read-only · CC + Dimension **ต่อขา**: ตั้งต้นจากหมวด ใบ Register แก้ทับได้ ทุกชิ้นในใบใช้ค่าเดียวกัน · Asset Department ที่ผูก CC ไว้ทับเฉพาะขา Dep Expense
- Asset Location / Asset Department เป็น master ของทรัพย์สินเอง **บังคับกรอก** ทั้งตอน Register และ Transfer
- Transfer: โอนทั้งใบ Register, ไม่มี workflow, Holder พิมพ์ชื่อเอง, CC/Dimension ไม่เปลี่ยน
- Disposal: ห้ามลงวันที่ในเดือนที่ Run ลงบัญชีแล้ว (ต้อง void Run ก่อน) · ค่าเสื่อมวันที่ 1 ถึงวันก่อนวันขายลงใน JV ของใบ Disposal · Cash/Bank + Gain/Loss เลือกต่อใบ · Void กลับรายการ Tax Reconciliation
- Pre-Register: ดึงได้เฉพาะ AP/GRN ที่ commit แล้ว · สถานะ `pending / registered / void` · ต้องลงทะเบียนครบทั้งบรรทัด จำนวนเต็ม
- ทุก endpoint ใหม่: ลำดับ deploy **migrate → BE (micro + gateway) → allowlist api_name → FE** · FE ก่อน BE = user โดน 401 เด้ง login (ดู memory `new-api-name-401-logs-users-out`)
- เพิ่ม field ใน entity ต้องแก้ทั้ง serializer ของ micro **และ** `@Serialize` ของ gateway ไม่งั้น field หายเงียบ ๆ
- Commit message ภาษาไทย · PR ภาษาอังกฤษ · merge แบบ merge commit

## Review Focus

1. **ข้อมูลเดิมที่ migrate ไม่ได้**: หมวด/ใบที่อายุ 30 เดือน, รหัสหมวด > 10 ตัว, location ที่เป็นคลังสินค้า — ต้องไม่ทำให้หน้าเปิดไม่ได้ แต่ต้องโชว์ป้ายเตือนและ Run ข้ามชิ้นนั้น
2. **ค่าเสื่อมงวดสุดท้าย**: เดือนที่ครบอายุกลางเดือนต้องตัดถึง NBV = ซากพอดี ไม่เหลือเศษจากการปัด ไม่ติดลบ
3. **ปีอธิกสุรทิน / Acquire Date วันที่ 29 ก.พ.**: วันครบอายุ + N ปีต้องไม่ล้ม (`addYears` ปัดเป็น 28 ก.พ.)
4. **Disposal ซ้อนกับ Run**: post Disposal ในเดือนที่ Run ลงแล้วต้องถูกปฏิเสธด้วยข้อความชัด ไม่ใช่ 500
5. **ล็อตจำหน่ายบางส่วนหลายครั้ง**: ผลรวมทุน/ค่าเสื่อมสะสมที่ตัดออกทุกครั้ง + ที่เหลือ ต้องเท่ายอดเดิมพอดี (เศษอยู่กับส่วนที่เหลือ)

---

## Phase 0 — Schema และ migration ข้อมูลเดิม (BE)

### Task 1: BE-0.1 — หมวดทรัพย์สินแบบใหม่

**Files:**
- Modify: `BE:packages/prisma-shared-schema-tenant/prisma/schema.prisma` (`tb_asset_category` ~3304, enum `enum_asset_depreciation_method` ~3030)
- Create: `BE:packages/prisma-shared-schema-tenant/prisma/migrations/<ts>_asset_category_years_salvage_cc/migration.sql`
- Create: `BE:packages/prisma-shared-schema-tenant/prisma/preflight.asset-category.sql` (นับแถวที่ migrate ไม่ได้)

**Interfaces — Produces (คอลัมน์ใหม่ของ `tb_asset_category`):**
- `useful_life_years Int?` · `calc_depre Boolean @default(true)` · `salvage_value Decimal @default(1) @db.Decimal(20,5)` · `tracking_mode enum_asset_tracking_mode @default(unit)` (enum ใหม่ `unit | lot`)
- `asset_cost_center_id / accum_dep_cost_center_id / dep_expense_cost_center_id String? @db.Uuid` → `tb_cost_center`
- ตารางใหม่ `tb_asset_category_dimension { asset_category_id, leg enum_asset_leg, dimension_id, dimension_value_id?, value_* , @@unique([asset_category_id, leg, dimension_id]) }` · enum ใหม่ `enum_asset_leg { asset_cost accum_dep dep_expense }`
- `useful_life_months` **คงไว้เป็น legacy อ่านอย่างเดียว** (ใช้หาแถวที่อายุไม่ลงตัว) · `depreciation_method`, `salvage_rate` คงไว้ก่อน ลบใน Task BE-8.1

- [ ] **Step 1:** เขียน preflight: นับหมวดที่ `useful_life_months % 12 <> 0`, `length(code) > 10`, `depreciation_method = 'declining_balance'` ต่อ schema — รันบน dev ทุก tenant แล้วจดผลไว้ใน PR
- [ ] **Step 2:** แก้ schema ตาม Interfaces + migration SQL: `useful_life_years = useful_life_months / 12 WHERE useful_life_months % 12 = 0` · `calc_depre = (depreciation_method <> 'none')` · `salvage_value = 1` · รหัสหมวด **ไม่** เปลี่ยนเป็น VarChar(10) ใน migration นี้ (บังคับที่ DTO แทน เพราะข้อมูลเดิมอาจยาวกว่า)
- [ ] **Step 3:** `bun run db:migrate` (dev) + `bunx prisma generate` แล้ว rebuild dist ของแพ็กเกจ prisma (ไม่ rebuild = micro เห็น type เก่า)
- [ ] **Step 4:** Commit `feat(asset): หมวดเก็บอายุเป็นปี ซากต่อชิ้น ธงคิดค่าเสื่อม และ CC/Dimension ต่อขา`

### Task 2: BE-0.2 — Asset Location / Asset Department master

**Files:**
- Modify: `schema.prisma` (model ใหม่ 2 ตัว + FK บน `tb_asset_register`, `tb_asset`)
- Create: migration `<ts>_asset_location_department/migration.sql`

**Interfaces — Produces:**
- `tb_asset_location { id, code VarChar(20), name, name_local?, is_active, note?, audit cols, @@unique([code, deleted_at]) }`
- `tb_asset_department { id, code VarChar(20), name, name_local?, cost_center_id String? (→ tb_cost_center), is_active, note?, audit cols, @@unique([code, deleted_at]) }`
- `tb_asset_register` + `tb_asset`: `asset_location_id String? @db.Uuid`, `asset_department_id String? @db.Uuid` (FK + index) · คอลัมน์ `department_* / location_*` เดิมคงไว้เป็น snapshot ชื่อ

- [ ] **Step 1:** migration SQL: `INSERT INTO tb_asset_location (code,name) SELECT DISTINCT location_code, location_name FROM tb_asset_register WHERE location_code IS NOT NULL` (ทำซ้ำกับ `tb_asset`) แล้ว `UPDATE ... SET asset_location_id` จับคู่ด้วย code · department ทำแบบเดียวกัน · ไม่ใส่ `NOT NULL` ตอนนี้ (บังคับที่ DTO)
- [ ] **Step 2:** migrate dev + generate + rebuild dist · ตรวจ: `SELECT count(*) FROM tb_asset_register WHERE location_code IS NOT NULL AND asset_location_id IS NULL` = 0
- [ ] **Step 3:** Commit `feat(asset): master Asset Location และ Asset Department พร้อมย้ายข้อมูลใบเดิม`

### Task 3: BE-0.3 — ฟิลด์ใหม่ของใบ Register / ชิ้น / ล็อต

**Files:** `schema.prisma`, migration `<ts>_asset_register_fields`

**Interfaces — Produces:**
- `tb_asset_register`: `useful_life_years Int?`, `acquire_date DateTime @db.Date` (backfill จาก `depreciation_start_date ?? doc_date`), `invoice_date DateTime? @db.Date`, `invoice_no String? VarChar(50)`, `vendor_name String?`, `holder_name String?`, `barcode String? VarChar(50)`, `specification String?`, `asset_cost_center_id / accum_dep_cost_center_id / dep_expense_cost_center_id String?`, `last_transfer_date DateTime? @db.Date`, `pre_register_line_id String? @db.Uuid`
- `tb_asset_register_dimension`: เพิ่ม `leg enum_asset_leg @default(asset_cost)` และเปลี่ยน unique เป็น `[asset_register_id, leg, dimension_id]` (`tb_asset_dimension` ทำเหมือนกัน)
- `tb_asset`: `useful_life_years Int?`, `quantity Int @default(1)`, `remain_qty Int @default(1)`, `asset_group_id String? @db.Uuid`, `holder_name String?`
- enum `enum_asset_register_status` ไม่เปลี่ยน

- [ ] **Step 1:** แก้ schema + migration (backfill `useful_life_years` แบบเดียวกับ BE-0.1, `acquire_date`)
- [ ] **Step 2:** migrate + generate + rebuild · Commit `feat(asset): ฟิลด์ Register ตาม FRD วันที่ได้มา ผู้ถือครอง CC ต่อขา และล็อต`

---

## Phase 1 — Asset Category

### Task 4: BE-1.1 — Category service/DTO

**Files:**
- Modify: `MB/asset-category/asset-category.service.ts`, `asset-category.logic.ts`, `dto/asset-category.serializer.ts`, `interface/asset-category.interface.ts`
- Modify: `GW/config/config_asset-categories/*.ts` (+ `swagger/request.ts`, `swagger/response.ts`)

**Interfaces — Produces (payload ของ create/update/get):**
```ts
interface IAssetCategoryLeg { cost_center_id: string | null; dimensions: IDimensionValueInput[] } // IDimensionValueInput = shape เดิมของ register dimension
interface IAssetCategoryPayload {
  code: string;               // ≤ 10
  name: string; name_local?: string | null;
  useful_life_years: number;  // int ≥ 1, ต้องมีเมื่อ calc_depre
  calc_depre: boolean;
  salvage_value: number;      // ≥ 0, default 1
  tracking_mode: 'unit' | 'lot';
  asset_account_id: string; accum_dep_account_id: string | null; dep_expense_account_id: string | null;
  legs: { asset_cost: IAssetCategoryLeg; accum_dep: IAssetCategoryLeg; dep_expense: IAssetCategoryLeg };
}
// response เพิ่ม: invalid_life_count: number  (ใบ/ชิ้นในหมวดที่ useful_life_years IS NULL และ calc_depre)
```
- [ ] **Step 1:** validation ใน logic: `code.length <= 10`, `Number.isInteger(useful_life_years)`, `calc_depre=false` ไม่ต้องมีบัญชี accum/expense
- [ ] **Step 2:** แก้อายุที่หมวด → `updateMany` ใบ Register + `tb_asset` ในหมวดที่ `useful_life_years IS NULL` ให้ใช้ค่าใหม่ (ตัดสินแล้ว: แก้ที่หมวดแล้วใบเก่าใช้ค่าใหม่)
- [ ] **Step 3:** serializer micro + gateway ครบทุก field · `bun run check-types` ใน `apps/micro-business` และ `apps/backend-gateway` ผ่าน
- [ ] **Step 4:** Commit `feat(asset): หมวดรับอายุเป็นปี ซากต่อชิ้น ธงคิดค่าเสื่อม และ CC/Dimension ต่อขา`

### Task 5: FE-1.1 — หน้า Asset Category

**Files:**
- Modify: `FE:routes/config/asset-category/asset-category-page.tsx`, `use-asset-category.ts`
- Modify: `FE:types/accounting-master.ts` (type `AssetCategory`, ลบ `AssetDepreciationMethod` ที่ไม่ใช้แล้วใน Task FE-8.1)

**Interfaces — Consumes:** payload ของ BE-1.1

- [ ] **Step 1:** ฟอร์ม: Code (maxLength 10), Name, Useful Life (ปี, จำนวนเต็ม), Calc Depreciation (switch), Salvage per unit (default 1), Tracking (Unit/Lot) · ตัดช่อง Method และ Salvage %
- [ ] **Step 2:** กลุ่ม 3 ขา (Asset Cost / Accum Dep / Dep Expense): บัญชี (`LookupChartOfAccount` เดิม) + Cost Center + Dimension ต่อขา — วางตามหน้าจอระบบเดิม (2 คอลัมน์: code | description)
- [ ] **Step 3:** list: คอลัมน์ Life (ปี), Calc Depre, ป้ายเตือน `invalid_life_count > 0` (`text-warning-ink` + ข้อความ "N items have a life that is not whole years")
- [ ] **Step 4:** `bun run typecheck` + `bun run lint` · ตรวจเบราว์เซอร์ทั้ง light/dark · Commit `feat(asset): หน้า Asset Category อายุเป็นปี ซาก และ CC/Dimension ต่อขา`

### Task 6: BE-1.2 + FE-1.2 — Asset Location / Asset Department CRUD

**Files:**
- Create: `MB/asset-location/*`, `MB/asset-department/*` (copy pattern จาก `MB/asset-category/`)
- Create: `GW/config/config_asset-locations/*`, `GW/config/config_asset-departments/*` + ลงทะเบียนใน `GW/config/route-config.ts`
- Create: `FE:routes/config/asset-location/asset-location.route.tsx`, `use-asset-location.ts`; `FE:routes/config/asset-department/…` เหมือนกัน
- Create: `FE:components/lookup/lookup-asset-location.tsx`, `lookup-asset-department.tsx` (ใช้ทั้ง accounting และ config → อยู่ `components/`)
- Modify: `FE:constant/module-list.ts` (เมนูใต้ Accounting › Config ข้าง Asset Category, licenseFeature เดียวกับ asset-category), `FE:lib/api-endpoints.ts`

**Interfaces — Produces:** `GET/POST/PUT/DELETE /api/config/asset-locations` และ `/asset-departments` · department payload มี `cost_center_id: string | null` · ลบไม่ได้ถ้ามีใบ/ชิ้นอ้างอยู่ (409)

- [ ] **Step 1:** BE micro + gateway + serializer · check-types · Commit `feat(asset): API master Asset Location และ Asset Department`
- [ ] **Step 2:** FE list/edit 2 หน้า (pattern หน้า config อื่น เช่น cost-center) + lookup 2 ตัว · typecheck/lint · Commit `feat(asset): หน้า Asset Location และ Asset Department`

---

## Phase 2 — เครื่องคิดค่าเสื่อมรายวัน (BE)

### Task 7: BE-2.1 — logic รายวัน

**Files:**
- Modify: `MB/asset-depreciation/asset-depreciation.logic.ts` (`IDepreciableUnit`, `chargeMonths`, `monthAmount`, `chargeForRun`)

**Interfaces — Produces:**
```ts
interface IDepreciableUnit {
  calc_depre: boolean;
  useful_life_years: number | null;   // null = อายุไม่ลงตัวปี → ข้าม
  acquire_date: Date;
  cost: Prisma.Decimal; salvage_value: Prisma.Decimal; accum_dep: Prisma.Decimal;
  first_month: number;                // เดือนแรกที่ Run นี้ต้องคิด (หลัง opening_as_of)
  last_month: number | null;
}
function lifeEndDate(acquire: Date, years: number): Date;               // addYears, 29 ก.พ. → 28 ก.พ.
function periodAmount(unit, accumAtMonthStart: Prisma.Decimal, periodStart: Date, periodEnd: Date): Prisma.Decimal;
  // rate = (cost − accumAtMonthStart − salvage) ÷ daysBetween(periodStart, lifeEnd)
  // amount = round2(rate × daysBetween(periodStart, min(periodEnd, lifeEnd)))
  // วันที่ periodEnd ≥ lifeEnd → คืน cost − salvage − accumAtMonthStart (กันเศษ)
function chargeForRun(unit, month: number): IUnitCharge | { skipped: 'invalid_life' } | null;
function chargeToDate(unit, date: Date): Prisma.Decimal;               // ใช้ใน Disposal: ต้นเดือน → วันก่อน date
```
- [ ] **Step 1:** implement ตาม Interfaces · เดือนแรก `periodStart = acquire_date` · `calc_depre=false` คืน `null` · ลบ branch `declining_balance`
- [ ] **Step 2:** check-types · Commit `feat(asset): ค่าเสื่อมเส้นตรงอัตรารายวันตาม NBV สิ้นเดือนก่อนหน้า`

### Task 8: BE-2.2 — Run ข้ามชิ้นอายุไม่ลงตัว + JV แยกตาม CC/Dimension

**Files:**
- Modify: `MB/asset-depreciation/asset-depreciation.service.ts`, `asset-depreciation.logic.ts` (`buildDepreciationJvLines`, `ICategoryAccounts`, `IChargedLine`)

**Interfaces — Produces:**
```ts
interface IChargedLine { asset_category_id: string; amount: Prisma.Decimal;
  accum_leg: ILegPosting; expense_leg: ILegPosting }      // จากใบ Register ของชิ้นนั้น
interface ILegPosting { cost_center_id: string | null; dimensions: ISubledgerDimension[] }
// JV: group by (category, leg, cost_center_id, dimension signature) → 1 บรรทัดต่อกลุ่ม
// response ของ Run เพิ่ม skipped: { asset_id, asset_no, reason: 'invalid_life' }[]
```
- [ ] **Step 1:** service โหลด CC/dimension ต่อขาจากใบ Register, เรียก `chargeForRun`, เก็บรายการ skipped แล้วคิดชิ้นอื่นต่อ
- [ ] **Step 2:** check-types · ตรวจ curl Run บน dev ด้วยใบที่ CC ต่างกัน 2 ใบ → JV ได้ 2 บรรทัด expense · Commit `feat(asset): Run ข้ามชิ้นอายุไม่ลงตัวปี และแยกบรรทัด JV ตาม CC/Dimension`

### Task 9: FE-2.1 — หน้า Depreciation Run

**Files:** `FE:routes/accounting/asset/asset-depreciation-run.route.tsx`, `asset-depreciation-lines.tsx`, `asset-depreciation-model.ts`

- [ ] **Step 1:** แสดงแถบ "Skipped N items (life not whole years)" พร้อมลิงก์ไปหมวด · คอลัมน์ CC ใน lines
- [ ] **Step 2:** typecheck/lint · Commit `feat(asset): หน้า Run แสดงชิ้นที่ถูกข้าม`

---

## Phase 3 — Asset Register

### Task 10: BE-3.1 — Register รับฟิลด์ใหม่ + ค่าตั้งต้นจากหมวด

**Files:** `MB/asset-register/asset-register.service.ts`, `asset-register.logic.ts` (`mergeUpdate`, `registerViolation`, `computeRegisterAmounts`, `salvageIsDefault` → ลบ), `dto/asset-register.serializer.ts`, `interface/asset-register.interface.ts`, `GW/application/asset-register/*`

**Interfaces — Produces (payload เพิ่ม):** `asset_location_id` (required), `asset_department_id` (required), `acquire_date` (required, ≤ `doc_date`), `invoice_date?`, `invoice_no?`, `vendor_name?`, `holder_name?`, `barcode?`, `specification?`, `legs: { asset_cost, accum_dep, dep_expense: IAssetCategoryLeg }` · ตัด `useful_life_months`, `depreciation_method`, `salvage_value`, `depreciation_start_date` ออกจาก input (คัดลอกจากหมวดเสมอ)
- `function defaultLegs(category, department): Legs` — ขาจากหมวด แล้ว `dep_expense.cost_center_id = department.cost_center_id ?? category.dep_expense_cost_center_id`

- [ ] **Step 1:** create/update: คัดลอก `useful_life_years`, `salvage_value`, `calc_depre` จากหมวด · `legs` ไม่ส่งมา = `defaultLegs` · validation `acquire_date <= doc_date`
- [ ] **Step 2:** post (`asset-register.posting.ts` `postInTx`): หมวด `tracking_mode='lot'` → สร้าง `tb_asset` 1 แถว `quantity = remain_qty = register.quantity`, cost/salvage × จำนวน · `unit` → แตกทีละชิ้นแบบเดิม · `buildRegisterJvLines` ใส่ CC/dimension ของขา asset_cost
- [ ] **Step 3:** check-types · Commit `feat(asset): Register ใช้ Asset Location/Department, วันที่ได้มา, CC/Dimension ต่อขา และโหมดล็อต`

### Task 11: FE-3.1 — หน้า Register

**Files:** `FE:routes/accounting/asset/asset-register-detail.route.tsx` (แทน `LookupDepartment` ~667 / `LookupLocation` ~677), `asset-register-model.ts`, `asset-register-units.tsx`, `asset-register-list.route.tsx`, `use-asset-register.ts`

- [ ] **Step 1:** header card (กติกา standing: General อยู่ใน header card): Input Date, Acquire Date, Invoice Date/No, Vendor, Holder, Barcode, Asset Location*, Asset Department*
- [ ] **Step 2:** ส่วนบัญชี: 3 ขาแสดงบัญชี read-only + CC + Dimension แก้ได้ · เปลี่ยน Asset Department → เติม CC ขา Dep Expense ใหม่ (ถามก่อนถ้าผู้ใช้แก้ไว้แล้ว)
- [ ] **Step 3:** Life (ปี) / Salvage / Calc depre แสดง read-only จากหมวด · ป้าย "Life not whole years — fix in category" เมื่อ `useful_life_years == null`
- [ ] **Step 4:** list: ป้าย **Expired** เมื่อ `today >= lifeEndDate` · คอลัมน์ Location/Department/Holder
- [ ] **Step 5:** typecheck/lint · Commit `feat(asset): หน้า Register ฟิลด์ตาม FRD และ CC/Dimension ต่อขา`

### Task 12: BE-3.2 + FE-3.2 — Copy ใบ Register (สูงสุด 50)

**Files:** `MB/asset-register/asset-register.service.ts` (+ controller/gateway route `POST /api/asset-registers/:id/copy`), FE dialog ใน `asset-register-detail.route.tsx`

**Interfaces:** body `{ copies: { asset_location_id, asset_department_id, holder_name? }[] }` (1–50) → คืนใบ draft ใหม่ N ใบ แต่ละใบรหัสใหม่จาก running code

- [ ] **Step 1:** BE validate `1 <= copies.length <= 50`, สร้างใน transaction เดียว · Commit `feat(asset): คัดลอกใบ Register ได้สูงสุด 50 ใบ`
- [ ] **Step 2:** FE dialog ตารางแก้ location/department/holder ต่อแถว · Commit `feat(asset): ปุ่ม Copy ใบ Register`

---

## Phase 4 — Asset Transfer

### Task 13: BE-4.1 — Transfer

**Files:**
- Modify: `schema.prisma` → `tb_asset_transfer { id, asset_register_id, transfer_date Date, from_/to_asset_location_id, from_/to_asset_department_id, from_/to_holder_name, reason String, audit cols }` + migration
- Create: `MB/asset-transfer/*`, `GW/application/asset-transfer/*`

**Interfaces:** `POST /api/asset-registers/:id/transfer { transfer_date, asset_location_id, asset_department_id, holder_name?, reason }` → อัปเดตใบ + ทุก `tb_asset` ในใบ + `last_transfer_date` ใน transaction เดียว · `GET /api/asset-registers/:id/transfers`
- ใบต้อง `posted` · ไม่แตะ CC/Dimension · ไม่มี workflow · location/department บังคับ

- [ ] **Step 1:** implement + check-types · Commit `feat(asset): โอนย้ายทั้งใบ Register บันทึกประวัติ`

### Task 14: FE-4.1 — ปุ่ม Transfer + แท็บประวัติ

**Files:** `FE:routes/accounting/asset/asset-register-detail.route.tsx`, Create `asset-register-transfer-dialog.tsx`, `asset-register-history.tsx`

- [ ] **Step 1:** ปุ่ม Transfer (เฉพาะใบ posted) → dialog · แถบสรุปส่วนหัวแสดง Last Transfer Date
- [ ] **Step 2:** แท็บ History: Transfer (ใส่ Depreciation/Group/Disposal ตาม phase ที่ทำ) · typecheck/lint · Commit `feat(asset): ปุ่ม Transfer และแท็บประวัติ`

---

## Phase 5 — Asset Disposal

### Task 15: BE-5.1 — ตารางและ logic

**Files:**
- Modify: `schema.prisma` → `tb_asset_disposal` (header: `doc_no` running code `ASSET-DISPOSAL` เดิม, `doc_date`, `disposal_date`, `disposal_type enum(sale|write_off)`, `asset_id`, `quantity`, `sale_amount`, `vat_rate/vat_amount`, `cash_account_id`, `gain_loss_account_id`, `cost_out`, `accum_dep_out`, `depreciation_to_date`, `nbv`, `gain_loss`, `doc_status`, workflow cols, `gl_jv_id/no`, void cols, `tax_reconciliation_id?`) + `tb_asset_disposal_dimension` ถ้าต้องการ
- Create: `MB/asset-disposal/{asset-disposal.logic,service,posting,controller,module}.ts`, `GW/application/asset-disposal/*`

**Interfaces — Produces (logic):**
```ts
function disposalAmounts(asset, qty, disposalDate, saleExVat): {
  depreciation_to_date; cost_out; accum_dep_out; nbv; gain_loss }   // ใช้ chargeToDate จาก BE-2.1, ล็อต: pro-rata ปัด 2 ตำแหน่ง, เศษอยู่กับส่วนที่เหลือ
function buildDisposalJvLines(...): ISubledgerPostingLine[]          // Cash/Bank Dr, AccumDep Dr, Gain/Loss Dr|Cr, Cost Cr, Output VAT Cr + บรรทัดค่าเสื่อมถึงวันขาย (Dep Exp Dr / AccumDep Cr ตาม CC ต่อขา)
function runPostedFor(month): boolean                                // มี Run status=posted ของเดือน disposal_date → ปฏิเสธ (error catalog key ใหม่)
```
- [ ] **Step 1:** schema + migration · check-types · Commit `feat(asset): ตาราง Asset Disposal`
- [ ] **Step 2:** logic + post/void (void = JV กลับรายการ + คืน `remain_qty`/status + กลับรายการ Tax Reconciliation) · post: unit → `status=disposed`, lot → ลด `remain_qty` (0 → disposed) · Run ของเดือนต่อ ๆ ไปข้ามชิ้น disposed (มีอยู่แล้วจาก status)
- [ ] **Step 3:** Tax Reconciliation: ตรวจว่า AR/ภาษีขายมี API รับรายการขายหรือยัง — ถ้ายังไม่มี ให้หยุดแล้วถามผู้ใช้ก่อน (อย่าสร้างระบบภาษีขายเอง)
- [ ] **Step 4:** check-types · ตรวจ curl: ขายกลางเดือน, เดือนที่ Run posted → 409 · Commit `feat(asset): post/void Asset Disposal พร้อม JV และค่าเสื่อมถึงวันขาย`

### Task 16: FE-5.1 — หน้า Disposal

**Files:**
- Create: `FE:routes/accounting/asset-disposal/asset-disposal-list.route.tsx`, `asset-disposal-detail.route.tsx`, `use-asset-disposal.ts`, `asset-disposal-model.ts`
- Modify: `FE:routes/router.tsx` (แทน route mock ของ `/asset/disposal`)

- [ ] **Step 1:** list + KPI · detail: ทรัพย์สิน (lookup ชิ้นที่ active), qty (ล็อต), ประเภท, ราคาขาย/VAT, บัญชี Cash/Bank + Gain/Loss, สรุป NBV/Gain-Loss, ตาราง JV preview
- [ ] **Step 2:** typecheck/lint · Commit `feat(asset): หน้า Asset Disposal`

---

## Phase 6 — Pre-Register

### Task 17: BE-6.1 — ตาราง + ดึงจาก AP/GRN

**Files:**
- Modify: `schema.prisma` → `tb_asset_pre_register { id, source_module enum(ap_invoice|grn), source_doc_id, source_line_id, source_doc_no, invoice_date, vendor_name, product_name, account_id, quantity Int, unit_cost, total_amount, status enum_asset_pre_register_status(pending|registered|void), void_reason?, audit, @@unique([source_module, source_line_id]) }` + config ต่อ BU (ใน business setting: `asset.pre_register.source`, `asset.pre_register.code_format CAT_DEPT|CAT_ONLY`, `asset.pre_register.asset_accounts: string[]`)
- Create: `MB/asset-pre-register/*`, `GW/application/asset-pre-register/*`

**Interfaces:**
- `POST /api/asset-pre-registers/import { from_date, to_date }` — ดึงบรรทัดที่บัญชีอยู่ใน `asset_accounts` จากเอกสาร **committed** เท่านั้น, ข้ามบรรทัดที่ import แล้ว (unique)
- `POST /api/asset-pre-registers/:id/register { mode: 'single'|'multiple', items: { quantity, name, asset_category_id, asset_location_id, asset_department_id, doc_date, acquire_date, legs?, attachments? }[] }` — `sum(quantity) === line.quantity` และทุกตัวเป็นจำนวนเต็ม ไม่งั้น 400 · สร้างใบ Register draft ต่อ item (`pre_register_line_id`) · สถานะ → `registered`
- `POST …/:id/void`, `POST …/:id/unvoid` (→ `pending`) · ห้าม void ถ้ามีใบ Register ที่ post แล้ว
- default split ของ multiple: `splitQuantity(total, k): number[]` → 8,3 → [3,3,2] (เศษไปตัวสุดท้าย)

- [ ] **Step 1:** schema + migration · Commit `feat(asset): ตาราง Pre-Register`
- [ ] **Step 2:** import/register/void/unvoid + check-types · Commit `feat(asset): ดึงบรรทัดทรัพย์สินจาก AP/GRN ที่ commit แล้ว และลงทะเบียนเป็นใบ Register`
- [ ] **Step 3:** permission keys `accounting.asset.pre_register.{view,import,create,void}` ผูก license `accounting.asset` — ตรวจคีย์กับ DB (memory `permission-key-audit-against-db`) · Commit

### Task 18: FE-6.1 — หน้า Pre-Register

**Files:** Create `FE:routes/accounting/asset-pre-register/{asset-pre-register-list.route.tsx, asset-pre-register-register-dialog.tsx, use-asset-pre-register.ts}`; Modify `constant/module-list.ts`, `routes/router.tsx`; ตั้งค่า BU ผ่าน skill `add-business-setting-config`

- [ ] **Step 1:** list (filter สถานะ/ช่วงวันที่) + ปุ่ม Import · dialog Single/Multiple ตามหน้าจอ FRD v1.3: ตารางรหัส แก้จำนวน/ชื่อ/หมวด/Location/Department/รูป, Input + Acquire Date แก้ได้ (Acquire ตั้งต้น = Invoice Date), ปุ่ม Register ปิดจนผลรวม = จำนวนบรรทัด
- [ ] **Step 2:** หน้าตั้งค่า source / code format / บัญชีทรัพย์สิน · typecheck/lint · Commit `feat(asset): หน้า Pre-Register`

---

## Phase 7 — Asset Group

### Task 19: BE-7.1 — Group

**Files:** `schema.prisma` → `tb_asset_group { id, code VarChar(20) unique, name, main_asset_category_id, asset_location_id, asset_department_id, status, remark, attachments, audit }` + FK `tb_asset.asset_group_id`; Create `MB/asset-group/*`, `GW/application/asset-group/*`

**Interfaces:** CRUD + `POST /:id/members { asset_ids }` / `DELETE /:id/members/:assetId` · รหัส `{CAT}-GRP-{0001}` เลขรันต่อหมวด · 1 ชิ้นอยู่ได้ 1 กลุ่ม (409) · สมาชิกต่างหมวดได้ · ลบกลุ่มที่มีสมาชิก = 409 · summary: cost/accum/NBV เฉพาะ `status=active` · list KPI 4 ตัว

- [ ] **Step 1:** implement + check-types · Commit `feat(asset): Asset Group`

### Task 20: FE-7.1 — หน้า Group

**Files:** Create `FE:routes/accounting/asset-group/{asset-group-list.route.tsx, asset-group-detail.route.tsx, use-asset-group.ts}`; ผูก attachment + activity sheet (skill `activity-sheet`)

- [ ] **Step 1:** list + KPI · detail + ตารางสมาชิก (เพิ่ม/ถอด) · แท็บ History ของ Register แสดงกลุ่ม · typecheck/lint · Commit `feat(asset): หน้า Asset Group`

---

## Phase 8 — เก็บกวาด

### Task 21: BE-8.1 + FE-8.1 — ลบคอลัมน์เก่า

- [ ] **Step 1 (BE):** หลังทุก env migrate และไม่มีแถว `useful_life_years IS NULL` ที่ยังไม่แก้: drop `depreciation_method`, `salvage_rate`, `useful_life_months`, `depreciation_start_date`, enum `enum_asset_depreciation_method` · Commit `refactor(asset): ลบคอลัมน์ค่าเสื่อมแบบเดือนและ declining balance`
- [ ] **Step 2 (FE):** ลบ type/label ที่เกี่ยว (`METHOD_LABEL` ใน `asset-category-page.tsx`, `formatLife`) · Commit

### Task 22: FE-8.2 — พิมพ์ QR

- [ ] **Step 1:** ปุ่ม Print QR บนใบ Register/list (เลือกหลายชิ้น) → QR ของ `asset_no` + ชื่อ + location · Commit `feat(asset): พิมพ์ QR ทรัพย์สิน`

---

## ลำดับ deploy ต่อ phase

แต่ละ phase merge/deploy ได้แยกกัน: **preflight SQL → migrate ทุก schema → BE micro + gateway → allowlist api_name ใหม่ (UAT/prod) → seed permission/license ถ้ามี → FE** · Phase 0 ต้องขึ้นก่อนทุก phase · Phase 2 ต้องขึ้นพร้อม Phase 1 (หมวดไม่มี method แล้ว)
