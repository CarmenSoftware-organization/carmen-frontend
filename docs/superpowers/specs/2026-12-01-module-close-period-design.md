# Close Period ในแต่ละโมดูลบัญชี (GL / AP / AR / Asset) — Design

วันที่: 2026-12-01 · รีโป: `carmen-frontend` + `carmen-turborepo-backend`
ต่อยอดจาก `2026-11-30-accounting-period-design.md` (BE #1139 / FE #780)

## เจตนา

ตอนนี้ปิดงวดได้ที่ `/system-admin/accounting-period` ที่เดียว ผู้ใช้ต้องการให้**คนของแต่ละโมดูล
ปิดงวดของโมดูลตัวเองได้จากเมนูของโมดูลนั้น** ไม่ต้องเข้า System Admin และ**ปิดต่อจากงวดที่แล้ว
เสมอ ห้ามปิดข้ามงวด — รวมถึงข้ามปี**

## Goals

- เมนูใหม่ "Close Period" ใต้ทั้ง 4 โมดูล:
  `/general-ledger/close-period`, `/accounts-payable/close-period`,
  `/accounts-receivable/close-period`, `/asset/close-period`
- หน้าแสดง **การ์ด "งวดถัดไปที่ต้องปิด"** หนึ่งใบ + ปุ่ม Close Period และ **ตารางประวัติงวดที่ปิดแล้ว**
  ปุ่ม Reopen มีเฉพาะงวดที่ปิดล่าสุด
- หน้า GL: การ์ดบอกว่ารอโมดูลไหนอยู่ (เช่น "รอ AP, AR ปิดงวด 4") และปุ่มปิดใช้ไม่ได้จนกว่าจะครบ
- Backend บังคับลำดับ**ข้ามปี**ทั้งตอน close และ reopen (ภายในปีบังคับอยู่แล้ว)
- หน้า System Admin ยังอยู่ (สร้างปีบัญชี + ภาพรวม 4 แท็บ) แต่แท็บเปลี่ยนไปใช้ component ใหม่ตัวเดียวกัน

## Non-goals

- ไม่เปลี่ยน schema / ไม่มี migration
- ไม่ย้ายปุ่ม Generate year ออกจาก System Admin
- ไม่ทำเอกสาร Asset
- ไม่แตะ Inventory Period

## Anti-goals

- หน้าโมดูลเปิดแล้ว 403 ให้คนที่ควรใช้ได้ (สิทธิ์/ license ผูกผิดตัว)
- UI บอกว่า "งวดถัดไป" ไม่ตรงกับที่ backend ยอมรับ (ปุ่มกดได้แต่ได้ 409 เป็นประจำ)
- ปิดงวด 1 ปีใหม่ได้ทั้งที่ปีก่อนยังเปิดค้าง

## Approaches ที่พิจารณา

- **A. เมนู Close Period ต่อโมดูล + เก็บหน้า System Admin** ← **ผู้ใช้เลือก**
  ตรงเป้าที่สุด (คนของโมดูลปิดเอง) และไม่ทิ้งภาพรวมของ admin · ราคาคือมีสองทางเข้า แต่ใช้ component เดียว กติกาเดียว
- B. การ์ดปิดงวดบน dashboard ของโมดูล — dashboard ทั้ง 4 ใช้ route เดียว ต้องแตกเงื่อนไข และใส่ตารางประวัติไม่ได้
- C. ย้ายออกจาก System Admin ทั้งหมด — ต้องย้าย Generate year และเสียหน้าภาพรวมที่เพิ่งทำ

## Backend (`carmen-turborepo-backend`)

ไฟล์: `apps/micro-business/src/gl/gl-period/gl-period.service.ts`

### กติกาข้ามปี (ผู้ใช้ตัดสินแล้ว)

"ปีก่อน" = `fiscal_year - 1` ที่มีแถวใน `tb_gl_period` (deleted_at null) — **ไม่มีปีก่อนในระบบ = ไม่บล็อก**

| การกระทำ | เงื่อนไขเพิ่ม |
|---|---|
| `close` GL งวด 1 | GL งวด **13** ของปีก่อนต้อง `closed` หรือ `locked` |
| `closeModule` งวด 1 | แถวโมดูลเดียวกันของงวด **12** ปีก่อนต้อง `closed` |
| `reopen` GL งวดใด ๆ | ปีถัดไปต้องไม่มีงวด GL ที่ไม่ใช่ `open` |
| `reopenModule` งวดใด ๆ | ปีถัดไปต้องไม่มีแถวโมดูลเดียวกันที่ `closed` |

- ละเมิด → ใช้ error เดิม `GL_PERIOD_SEQUENCE` / `GL_PERIOD_MODULE_SEQUENCE` (409) ใส่ `fiscal_year`
  ของงวดที่ขวางใน details · ไม่เพิ่มรหัส error ใหม่ (ไม่ต้อง publish error-catalog)
- ถ้าปีก่อนมีอยู่แต่ไม่มีแถวงวด 12/13 (ข้อมูลไม่ครบ) → บล็อก (ถือว่ายังไม่ปิด) — ตรงกับกฎภายในปีที่ `!previous` = บล็อก
- "ปีก่อน/ปีถัดไป" = **ปีที่มีอยู่ใกล้ที่สุด** ที่น้อยกว่า/มากกว่า (ไม่ใช่ ±1 ตายตัว) เพื่อไม่ให้ปีที่หายไปกลายเป็นช่องข้าม
  (**การตัดสินของผม**)
- **แถวโมดูลที่ GL ของงวดนั้นไม่ใช่ `open` แล้ว ให้ถือว่าผ่าน** ในการตรวจลำดับ (ทั้งภายในปีและข้ามปี) — migration
  backfill โมดูลเป็น `closed` ตาม GL แล้ว แต่ยังมีช่องที่โมดูลเปิดค้างใต้ GL ที่ปิด: โมดูลที่ไม่มี license ตอน GL ปิด
  แล้วซื้อทีหลัง แถวพวกนี้ปิดไม่ได้อีก (`GL_PERIOD_MODULE_GL_CLOSED`) ถ้าไม่ถือว่าผ่านจะติดตายทั้ง BU
  (**การตัดสินของผม**; ครอบกรณีปีที่ `locked` ด้วย) — ต้องแก้กฎภายในปีของ `closeModule` เดิมให้ตรงกันด้วย
- `close` GL งวด 1 ตรวจแค่ GL งวด 13 ปีก่อน ไม่ตรวจโมดูลข้ามปี (โมดูลถูกบังคับผ่านการปิด GL งวด 12 อยู่แล้ว)
- งวด 13 ของ GL ไม่รอโมดูล (กฎเดิม) การ์ด GL งวด 13 จึงไม่มีบรรทัด "รอ …"
- unit test ใน `gl-period.service.spec.ts` (repo มีอยู่แล้ว) — เพิ่มเคสข้ามปี (ตามนโยบายผู้ใช้: ข้าม TDD ระหว่าง execute
  แต่ suite เดิมต้องผ่าน)

ไม่ต้องแก้ gateway / allowlist / permission seed / license — endpoint เดิมทั้งหมด

## Frontend (`carmen-frontend`)

### Route + เมนู

- `routes/router.tsx`: เพิ่ม `path: "close-period"` ใต้ `general-ledger`, `accounts-payable`,
  `accounts-receivable`, `asset` — ทุกตัว lazy import route เดียวกันที่อ่าน module จาก handle/ตำแหน่ง
  หรือ 4 route file บาง ๆ ที่ส่ง `module` เข้า (ให้ผู้ทำ plan เลือก)
- โค้ดหน้าอยู่ `routes/accounting/close-period/` (ตาม learning: 4 โมดูลอยู่ใต้ `routes/accounting/` ร่วมกัน)
- `constant/module-list.ts`: leaf `closePeriod` ใต้ทั้ง 4 section
  - `permission: PERMISSIONS.accounting.config.<module>.view`
  - `licenseFeature: "accounting.config.<module>"` (gl/ap/ar/asset) — ตรงกับ license ที่ gateway ใช้ตรวจ endpoint
    ของโมดูลนั้น · ทั้งนี้ GET รายการงวด (`config:gl-periods`) ผูก license `accounting.config.gl` — BU ที่มี AP
    แต่ไม่มี GL config จะโหลดหน้าไม่ได้ ยอมรับไว้ (BU ที่ใช้บัญชีมี GL เสมอ) และให้หน้าแสดง error state ปกติ
  - ผู้ใช้ที่มีสิทธิ์ AP view แต่ไม่มี GL view ใช้หน้า AP ได้ — ตั้งใจ (GET งวดไม่ผูก permission มีแค่ license)
  - ต้องผ่าน `module-list.permission.test.ts` / `module-list.license-feature.test.ts`
- i18n `messages/en.json` + `th.json` (ห้าม `{{}}`/`<คำ>` ในข้อความ)

### Component ใหม่ (ใช้ทั้งหน้าโมดูลและแท็บ System Admin)

`ClosePeriodPanel({ module: "gl" | "ap" | "ar" | "asset" })`

- ข้อมูล: `useGlPeriods()` ทุกปี (มี `modules` แล้ว) เรียงตาม `(fiscal_year, period_no)`
- **งวดถัดไป** = งวดแรกในลำดับข้ามปีที่ยัง open สำหรับโมดูลนั้น (GL: `status === "open"`, งวด 1–13;
  โมดูล: `modules[m].status === "open"`, งวด 1–12) — ฟังก์ชัน pure `nextPeriodToClose()` ที่ใช้กติกาเดียวกับ backend
  (รวม "แถวโมดูลที่ GL ของงวดไม่ใช่ open ถือว่าผ่าน" และปีใกล้สุดแทน ±1) — โมดูล: ข้ามงวดที่ GL ปิดแล้ว
- ไม่มีงวดถัดไป (ปีล่าสุดปิดหมด) → การ์ดบอกให้สร้างปีบัญชีถัดไป (ลิงก์ไป System Admin ถ้ามีสิทธิ์ `accounting.config.gl.create`)
- โมดูล: ถ้า GL ของงวดถัดไปปิดแล้ว (เคส edge) แสดงสถานะเฉย ๆ
- GL: แสดงจุดสถานะ AP/AR/Asset ของงวดถัดไป (เฉพาะโมดูลที่ BU มี license — ใช้ `licensedPeriodModules`
  จาก `use-accounting-period-tabs.ts`) ปุ่ม Close disabled + ข้อความ "รอ … ปิดงวด N"
- **ตารางประวัติ**: งวดที่ปิดแล้วของโมดูลนั้น ใหม่→เก่า (ข้ามปี) คอลัมน์ งวด/ปี · ช่วงวันที่ · สถานะ · ปิดเมื่อ/โดย
  · ปุ่ม Reopen เฉพาะแถวบนสุด (และไม่ใช่ `locked`) · หน้าโมดูล: ถ้า GL ของงวดนั้นปิดแล้ว ปุ่ม Reopen disabled พร้อมคำใบ้
  "เปิด GL งวดนี้ก่อน" (backend ตอบ `GL_PERIOD_MODULE_GL_CLOSED` อยู่แล้ว ห้ามปล่อยให้กดแล้ว 409)
  · หน้า GL Reopen ได้แม้โมดูลปิดอยู่ (reopen GL ไม่เปิดโมดูลตาม — กฎเดิม) — `"use no memo"` + memo columns/data ตามกฎ DataGrid
- ปุ่ม Close/Reopen ตรวจสิทธิ์ `accounting.config.<module>.close/reopen` (ไม่มี = ไม่แสดงปุ่ม) ยืนยันด้วย dialog
  · action ใช้ hook เดิม `use-module-period-action.ts` (โมดูล) และ logic close/reopen ใน `gl-period-tab.tsx` (GL)
  → ย้ายทั้งสองไปที่ shared layer ที่ ESLint ยอมให้ทั้ง `routes/accounting/` และ `routes/system-admin/` ใช้
  (`components/` + `hooks/`) — **ห้าม import ข้าม routes/<module>**
- 409 SEQUENCE / MODULES_OPEN → toast ข้อความจาก error catalog แล้ว refetch
- ต้องอ่านออกทั้ง light/dark · ใช้ `text-success-ink`/`text-warning-ink` สำหรับข้อความสถานะ · ขนาดตัวอักษรใน ladder
  · ใช้ skill `carmen-blue-ui-design` ตอนจัดหน้า

### หน้า System Admin

- แท็บ GL/AP/AR/Asset ใน `accounting-period-page.tsx` เปลี่ยนเป็น `ClosePeriodPanel` · Generate year คงที่เดิม
- `gl-period-tab.tsx` / `module-period-tab.tsx` ลบเมื่อไม่มีผู้ใช้แล้ว แต่ **คงตัวเลือกปี + ตารางงวดครบทั้งปี
  (รวมงวดที่ยังเปิด)** ไว้ในหน้า System Admin ใต้ panel เป็นมุมมองอ่านอย่างเดียว เพื่อให้ admin ยังเห็นปีอนาคต
  ที่เพิ่ง generate (**การตัดสินของผม**)

## ลำดับ deploy

BE ก่อน FE ไม่บังคับ (FE ไม่พึ่งอะไรใหม่ของ BE) แต่ถ้า FE ขึ้นก่อน การ์ดจะบอกงวดถัดไปข้ามปีถูก
ขณะที่ BE เก่ายังยอมให้ข้ามปีหากยิงตรง — ไม่มีอะไรพัง · ไม่มี migration / seed / allowlist

## ที่เหลือให้ผู้ทำ plan

- route file เดียว vs 4 ไฟล์
- ตำแหน่งที่แน่นอนใน `components/` / `hooks/` ของ panel และ action hook
- ข้อความ i18n ทั้งหมด
