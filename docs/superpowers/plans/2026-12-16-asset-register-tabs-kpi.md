# Asset Register: KPI, ฟิลด์ที่ขาด และหน้า detail แบบแท็บ — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** หน้ารายการ Asset Register มี KPI และคอลัมน์ Group/Depre?/NBV, หน้า detail แบ่งแท็บพร้อมประวัติค่าเสื่อม/จำหน่าย/โอน/กลุ่ม และเติมฟิลด์ Exch. Rate, Init. Accum. Depre, Remark, Unit, Serial No.

**Architecture:** BE เพิ่ม summary + ฟิลด์ต่อแถวใน list, endpoint ประวัติต่อใบ 2 ตัว, PATCH serial ต่อชิ้น และคอลัมน์ unit บนใบ Register; FE ปรับหน้ารายการและแตกหน้า detail เป็นแท็บด้วย primitive `components/ui/tabs.tsx` แบบหน้า AR Invoice

**Tech Stack:** NestJS micro-business + backend-gateway, Prisma tenant schema · Vite + React Router 7, TanStack DataGrid, react-hook-form

**Spec:** `docs/superpowers/specs/2026-12-16-asset-register-tabs-kpi-design.md`

## Global Constraints

- หนึ่งแถว = หนึ่งใบ Register (ไม่ทำรายการต่อชิ้น); ไม่ทำ Asset Counting, รูปถ่าย, ปุ่ม Disposal/Assign Group บนใบ, Tax Profile
- สูตรค่าเสื่อมคงเดิม (NBV สิ้นเดือนก่อน − ซาก) ÷ วันคงเหลือ; ไม่แสดงสูตรบนหน้าจอ
- KPI นับ**ทุกใบที่ตรงตัวกรอง** เฉพาะใบ posted: `active_units` = ชิ้น active + fully_depreciated, `fully_depreciated_units`, `total_cost` / `total_accum_dep` / `total_nbv` = ผลรวมของชิ้นที่ไม่ disposed (base currency)
- คอลัมน์ Group = กลุ่มของชิ้นแรกตาม `unit_no` ที่มีกลุ่ม + "+n"; draft/in_review → NBV และ Depre? เป็น "—"
- แท็บ: Register / Units / Depreciation / Disposal / Transfer / Group; draft/in_review เห็นแค่ Register; แท็บเก็บใน `?tab=`
- Init. Accum. Depre แก้ได้เฉพาะ Register Type = opening balance; Serial No. แก้ได้ทั้งใบ posted ด้วยปุ่มบันทึกแยกจากฟอร์มหลัก; Unit ไม่บังคับ
- api_name ใหม่: `asset-register.findDepreciationLines`, `asset-register.findDisposals` (สิทธิ์ `accounting.asset.view`), `asset-register.updateUnit` (สิทธิ์ `accounting.asset.update`)
- BE: field ใหม่ต้องมีทั้ง micro serializer และ gateway `@Serialize`/swagger · logic คืน Result (throw = 503) · rpc-contract, index และ `app-api-catalog.generated.ts` แก้มือ — **ห้ามรัน `bun run gen:rpc-contract`** · migration เขียนไฟล์เท่านั้น ห้ามรันกับ DB ใด (dev DB ใช้ร่วม)
- FE: ไฟล์ flat ใน `routes/accounting/asset/`; ห้าม import ข้ามโมดูลใต้ `routes/` (รวม relative path); DataGrid ใหม่ `"use no memo"` + memo columns และ data; view-mode ใช้ view flag ไม่ใช่ `disabled`; dark mode อ่านได้; `text-success-ink`/`text-warning-ink`; ไม่มีขนาดตัวอักษรนอก ladder; ข้อความ i18n ห้ามมี `{}` ดิบหรือ `<คำ>`; ไม่ผูก license key ใหม่
- ไม่เขียนเทสต์ใหม่ (กฎผู้ใช้) — รัน typecheck/lint/prettier และชุดเทสต์เดิมให้ผ่าน · commit ภาษาไทย

## Review Focus

1. ตัวกรองหลายตัวพร้อมกัน (หมวด + Group "ไม่สังกัดกลุ่ม" + สถานะ) — KPI ต้องตรงกับแถวที่กรองได้ ไม่ใช่ยอดทั้ง BU
2. ใบที่มีชิ้นจำหน่ายบางส่วน (ล็อต) — NBV/total_cost ใช้ remain ที่ถูกต้อง ไม่นับส่วนที่จำหน่ายแล้ว
3. ใบ void — แท็บประวัติยังเปิดได้ แต่ Serial No. แก้ไม่ได้
4. ใบสกุลเงินต่างประเทศ — KPI/NBV ใช้ base currency ไม่ปนกับยอดสกุลเดิม
5. สลับแท็บแล้วกดย้อนกลับ/รีเฟรช — อยู่แท็บเดิม และฟอร์ม Register ที่แก้ค้างไม่หายเงียบ ๆ ตอนสลับแท็บ

---

### Task 1: BE — คอลัมน์ Unit บนใบ Register

**Files:** `packages/prisma-shared-schema-tenant/prisma/schema.prisma` (model `tb_asset_register`), migration ใหม่ `<ts>_asset_register_unit/migration.sql`, micro `apps/micro-business/src/asset/asset-register/*` (DTO/serializer), gateway `apps/backend-gateway/src/application/asset-register/` (swagger + `@Serialize`)

**Produces:** `tb_asset_register.unit_id String? @db.Uuid` → `tb_unit`, `unit_name String? @db.VarChar` (snapshot ตอนบันทึก) · create/update รับ `unit_id?: string | null` · detail คืน `unit: { id, name } | null`

- [ ] **Step 1:** แก้ schema + เขียน migration (ADD COLUMN ×2, FK, index) · `prisma validate` + `prisma generate` + rebuild dist ของแพ็กเกจ prisma
- [ ] **Step 2:** DTO create/update (ตรวจว่า unit มีอยู่และไม่ถูกลบ → Result error), snapshot `unit_name`, serializer micro + gateway
- [ ] **Step 3:** tsc micro + gateway (`tsc --noEmit -p tsconfig.json --rootDir .`), eslint/prettier, `jest src/asset` ผ่าน · Commit `feat(asset): หน่วยนับบนใบ Register`

### Task 2: BE — summary และฟิลด์ต่อแถวในรายการ

**Files:** micro `asset-register.service.ts` (findAll) + serializer; gateway swagger/serializer ของ list

**Produces:** response list มี `summary { active_units, fully_depreciated_units, total_cost, total_accum_dep, total_nbv }` (ตัวเลขเป็น string ทศนิยมตาม convention เงินของ API) · ต่อแถว `calc_depre: boolean`, `nbv: string | null`, `groups: { id, code }[]` (เรียงตาม unit_no, ไม่ซ้ำ) · query filter ใหม่ `asset_group_id` (uuid หรือ `none`)

- [ ] **Step 1:** คำนวณ summary จาก where เดียวกับ list (ไม่จำกัดหน้า) เฉพาะใบ posted; NBV ต่อชิ้น = cost × remain_qty/quantity − accum_dep ตาม logic ที่ Asset Group ใช้ (`asset-group` summary) — ใช้ฟังก์ชันร่วมถ้ามี
- [ ] **Step 2:** ฟิลด์ต่อแถว + filter `asset_group_id`
- [ ] **Step 3:** checks เดียวกับ Task 1 · Commit `feat(asset): ยอดสรุปและคอลัมน์ NBV/กลุ่มในรายการ Register`

### Task 3: BE — ประวัติต่อใบ และแก้ Serial No. ต่อชิ้น

**Files:** micro asset-register controller/service (หรือ logic), gateway controller/service, `packages/rpc-contract/src/contracts/asset-register.ts` + index, `app-api-catalog.generated.ts`, swagger

**Produces:**
- `GET /api/:bu_code/asset-register/:id/depreciation-lines` → `[{ id, period_code, run_id, run_status, asset_id, asset_no, amount, accum_dep_before, accum_dep_after }]` เรียงงวดใหม่→เก่า, paginate (`page`, `perpage`)
- `GET /api/:bu_code/asset-register/:id/disposals` → `[{ id, doc_no, disposal_date, disposal_type, asset_id, asset_no, quantity, sale_price, gain_loss, doc_status }]` (ไม่รวมที่ลบ)
- `PATCH /api/:bu_code/asset-register/:id/units/:asset_id` body `{ serial_no: string | null }` → ใบต้องไม่ void, ชิ้นต้องอยู่ในใบนี้; คืน unit ที่อัปเดต
- detail `units[]` เพิ่ม `serial_no`, `asset_group: { id, code, name } | null`
- `@Permission`: GET ×2 = `accounting.asset` view, PATCH = update · ประกาศ route `/units/:asset_id` และ `/depreciation-lines` ก่อน `/:id` ถ้าจำเป็น

- [ ] **Step 1:** micro handlers + Result errors (ใช้ ASSET_REGISTER code เดิมที่เข้า; เพิ่มใน error-catalog ถ้าไม่มี แล้ว `bun run gen:reference`)
- [ ] **Step 2:** gateway routes + contracts + catalog ด้วยมือ
- [ ] **Step 3:** checks · Commit `feat(asset): ประวัติค่าเสื่อม/จำหน่ายต่อใบ และแก้ Serial No. ต่อชิ้น`

### Task 4: FE — รายการ Register: KPI, คอลัมน์ และตัวกรอง Group

**Files:** `routes/accounting/asset/asset-register-list.route.tsx`, `asset-register-model.ts`, `use-asset-register.ts`, `messages/{en,th}.json`

**Consumes:** Task 2 (`summary`, `calc_depre`, `nbv`, `groups`, filter `asset_group_id`)

- [ ] **Step 1:** การ์ด KPI 4 ใบแบบหน้า `asset-group-list.route.tsx` (ทรัพย์สินที่ใช้งาน + บรรทัดรอง "ครบอายุ m", ทุนรวม, ค่าเสื่อมสะสม, NBV) + บรรทัดอธิบายว่านับทุกใบที่ตรงตัวกรอง
- [ ] **Step 2:** คอลัมน์ Group ("CODE +n" / "—"), Depre? (Yes/No, draft = "—"), NBV (draft = "—"); รวม Location/Department เป็นคอลัมน์เดียว; card view และ Excel export ตามคอลัมน์ใหม่
- [ ] **Step 3:** ตัวกรอง Group (lookup กลุ่ม + ตัวเลือก "ไม่สังกัดกลุ่ม" → `none`)
- [ ] **Step 4:** `bun run typecheck`, eslint/prettier, `bun test:run` ผ่าน · Commit `feat(asset): KPI และคอลัมน์ Group/Depre?/NBV ในรายการ Register`

### Task 5: FE — หน้า detail แบบแท็บ และแถบสรุปบนหัว

**Files:** `asset-register-detail.route.tsx`, `asset-register-units.tsx`, `asset-register-history.tsx`, ไฟล์ใหม่ `asset-register-tabs.tsx` (ถ้าแยก)

- [ ] **Step 1:** แตก section ปัจจุบันเป็นแท็บ Register / Units / Transfer ด้วย `components/ui/tabs.tsx` (ดูหน้า `ar-invoice-detail.route.tsx`); แท็บเก็บใน `?tab=` (ค่าไม่รู้จัก → register); draft/in_review แสดงแค่ Register; ฟอร์ม Register ที่แก้ค้างต้องไม่ reset ตอนสลับแท็บ (mount ค้างหรือยก state)
- [ ] **Step 2:** แถบสรุปบน header card เมื่อใบ posted/void: Remain Qty (ผลรวม remain_qty), NBV (ผลรวมชิ้นที่ไม่ disposed), โอนล่าสุด (`last_transfer_date`)
- [ ] **Step 3:** ย้ายปุ่ม Print QR เข้าแท็บ Units
- [ ] **Step 4:** checks · Commit `feat(asset): หน้า Register แบ่งแท็บและแถบสรุปบนหัวเอกสาร`

### Task 6: FE — แท็บ Depreciation / Disposal / Group และ Serial No.

**Files:** ไฟล์ใหม่ flat: `asset-register-depreciation-tab.tsx`, `asset-register-disposal-tab.tsx`, `asset-register-group-tab.tsx`; `asset-register-units.tsx`, `use-asset-register.ts`

**Consumes:** Task 3 endpoints และ `units[].serial_no` / `asset_group`

- [ ] **Step 1:** แท็บ Depreciation: DataGrid (งวด, asset no., จำนวน, สะสมก่อน/หลัง, Run ลิงก์ไป `/asset/depreciation/:run_id`, สถานะ) + pagination; ว่าง = empty state
- [ ] **Step 2:** แท็บ Disposal: DataGrid (เลขที่ลิงก์ไป `/asset/disposal/:id`, วันที่, ชนิด, asset no., จำนวน, ราคาขาย, กำไร/ขาดทุน, สถานะ)
- [ ] **Step 3:** แท็บ Group: ชิ้น → กลุ่ม (ลิงก์ไป `/asset/group/:id`, "—" เมื่อไม่มี)
- [ ] **Step 4:** แท็บ Units: คอลัมน์ Serial No. แก้ inline ต่อแถว + ปุ่มบันทึกต่อแถว (สิทธิ์ `accounting.asset.update`, ซ่อนเมื่อใบ void); คอลัมน์ Group; หลังบันทึก invalidate detail
- [ ] **Step 5:** checks · Commit `feat(asset): แท็บประวัติค่าเสื่อม จำหน่าย กลุ่ม และแก้ Serial No.`

### Task 7: FE — ฟิลด์ที่เติมในแท็บ Register

**Files:** `asset-register-detail.route.tsx`, `asset-register-model.ts`, lookup หน่วยนับที่มีอยู่ใน `components/lookup/` (ถ้าไม่มีให้เพิ่มแบบ `lookup-asset-category.tsx`)

**Consumes:** Task 1 (`unit_id`, `unit`), ฟิลด์เดิม `exchange_rate`, `opening_accum_dep`, `description`

- [ ] **Step 1:** Exch. Rate ข้าง Currency (แก้ได้เมื่อไม่ใช่ base currency, base = 1 อ่านอย่างเดียว); Unit (lookup ไม่บังคับ) ข้าง Qty
- [ ] **Step 2:** Init. Accum. Depre (แก้ได้เฉพาะ opening balance), Calculation Method = "Straight-line (daily)" อ่านอย่างเดียว, NBV อ่านอย่างเดียว (posted เท่านั้น)
- [ ] **Step 3:** เปลี่ยนป้ายช่อง Description เป็น "Remark" / "หมายเหตุ" (ใช้ฟิลด์ `description` เดิม ไม่แตะ BE)
- [ ] **Step 4:** checks · Commit `feat(asset): ฟิลด์ Exch. Rate, Init. Accum. Depre, หน่วยนับ ในใบ Register`

---

## ลำดับ deploy

migration (Task 1) → BE micro + gateway → allowlist `asset-register.findDepreciationLines`, `.findDisposals`, `.updateUnit` (UAT/prod) → FE
