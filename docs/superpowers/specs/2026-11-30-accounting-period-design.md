# Accounting Period (GL / AP / AR / Asset) — Design

วันที่: 2026-11-30 · รีโป: `carmen-turborepo-backend` + `carmen-frontend`

## เจตนา

หน้า GL Period (`/config/gl-period`) ปิด/เปิดงวดได้แค่ GL ผู้ใช้ต้องการแบบ Carmen4 คือ
**งวดบัญชีชุดเดียว** แต่ AP, AR และ Asset **ปิดงวดของตัวเองได้แยกกัน** และย้ายหน้านี้ไปอยู่ใน
System Administrator ใต้ชื่อ **Accounting Period** ซึ่งมี 4 ส่วน: GL Period, AP Period,
AR Period และ Asset Period

## Goals

- ปฏิทินงวดยังเป็น `tb_gl_period` เดิม (ปีบัญชี × งวด 1–13) ไม่มีปฏิทินที่สอง
- AP / AR / Asset แต่ละโมดูลมีสถานะ `open | closed` ต่องวด พร้อมเวลาและคนที่ปิด
- ลำดับการปิดแบบ Carmen4 (ผู้ใช้เลือก "A"):
  - GL ปิดงวด N (1–12) ได้เมื่อ AP, AR และ Asset ของงวด N **เฉพาะโมดูลที่ BU มี license**
    เป็น `closed` ครบแล้ว
  - reopen GL ไม่เปิดโมดูลตาม · งวดโมดูลที่ปิดบล็อกเฉพาะ post/void
  - เอกสาร AP (Invoice/Payment) และ AR (Invoice/Receipt) จะ post/void ได้ต่อเมื่อ
    **สถานะของโมดูลตัวเองและสถานะ GL** ของงวดที่ครอบวันที่เอกสารเปิดอยู่ทั้งคู่
- หน้าใหม่ `/system-admin/accounting-period` มี 4 แท็บ และ `/config/gl-period` redirect มาที่หน้านี้
- เมนู `glPeriod` ใต้ Config ถูกถอดออก แล้วเพิ่ม `accountingPeriod` ใต้ System Admin

## Non-goals

- ไม่ rename ตาราง `tb_gl_period` หรือ endpoint `/config/:bu/gl-periods` (มีไฟล์ใน
  micro-business และ gateway ใช้อยู่ราว 14 ไฟล์ เช่น posting, budget lock, JV template,
  gl-balance และ serializer)
- ไม่ทำเอกสาร Asset ในรอบนี้ — สถานะ Asset ทำได้แค่ปิด/เปิด และเป็นเงื่อนไขก่อนปิด GL
- ไม่แตะ Inventory Period (`tb_inventory_period`) ซึ่งเป็นคนละระบบกันโดยตั้งใจ
- ไม่มีสถานะ `locked` ระดับโมดูล — `locked` (ปิดปี) ยังเป็นของ GL เท่านั้น

## Anti-goals (ถือว่าล้มเหลวแม้ว่าโค้ดจะทำงานได้)

- เอกสาร AP/AR สร้าง JV ลงงวด GL ที่ปิดแล้วได้
- งวดที่มีอยู่แล้วบน DB ไม่มีสถานะโมดูล แล้วทำให้ post ทุกใบพังหลัง migrate
  (ต้อง backfill ให้เป็น `open` ทุกแถว)
- ผู้ใช้ที่ไม่ใช่ admin เข้าหน้าไม่ได้เพราะใช้คีย์ permission ที่ไม่มีอยู่ใน DB

## Approaches ที่พิจารณา

1. **เพิ่มคอลัมน์ `ap_status / ar_status / asset_status` (+ closed_at/by)** ใน `tb_gl_period`
   — query ตรวจตอน post ได้ในครั้งเดียว แต่เพิ่มคอลัมน์ 9 ตัว และถ้ามีโมดูลใหม่ต้องแก้ schema อีก
2. **ตารางลูก `tb_gl_period_module` (งวด × โมดูล)** ← **ผู้ใช้เลือกแบบนี้**
   — เพิ่มโมดูลใหม่ได้โดยไม่ต้องแก้ schema และประวัติการปิดแยกเป็นระเบียบ
   ข้อเสียคือต้อง join ตอน post ต้อง backfill และต้องสร้างแถวลูกทุกครั้งที่สร้างปี
3. ~~เก็บสถานะไว้ใน `info` JSON~~ — ตัดทิ้ง เพราะทำ index ไม่ได้ และ Prisma ตรวจชนิดข้อมูลให้ไม่ได้

ลำดับการปิดอีกสองแบบที่ไม่เลือก: (B) ให้ทุกโมดูลปิดได้อิสระ — ตัดทิ้งเพราะ AP ที่ยังเปิดอยู่จะลง JV
ในงวด GL ที่ปิดแล้วได้ · (C) ปิด GL ได้โดยไม่ต้องรอโมดูลอื่น — ผู้ใช้ไม่เลือก

## Backend

### Schema (`packages/prisma-shared-schema-tenant`)

```prisma
enum enum_accounting_module {
  ap
  ar
  asset
}

enum enum_gl_period_module_status {
  open
  closed
}

model tb_gl_period_module {
  id            String                       @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  gl_period_id  String                       @db.Uuid
  module        enum_accounting_module
  status        enum_gl_period_module_status @default(open)
  closed_at     DateTime?                    @db.Timestamptz(6)
  closed_by_id  String?                      @db.Uuid
  doc_version   Int                          @default(0)
  created_at / created_by_id / updated_at / updated_by_id   (ตาม convention ตารางอื่น)

  tb_gl_period  tb_gl_period @relation(fields: [gl_period_id], references: [id])

  @@unique([gl_period_id, module], map: "glperiodmodule_period_module_u")
  @@index([module, status], map: "glperiodmodule_module_status_idx")
}
```

- **ไม่มี soft delete** ในตารางลูก เพราะแถวลูกมีอายุเท่ากับงวดแม่ (งวดไม่เคยถูกลบผ่าน API)
- ใช้ `module` ตัวพิมพ์เล็กให้ตรงกับคีย์ permission/license (`accounting.config.ap` …)
- relation field ฝั่งแม่ชื่อ `tb_gl_period_module` — ระวัง: ชื่อ relation field กลายเป็น key
  ใน JSON ถ้า serializer ไม่ได้กรองไว้

### Migration

1. สร้าง enum + ตาราง + unique/index
2. **Backfill**: `INSERT … SELECT` ทุกงวดที่ `deleted_at IS NULL` × 3 โมดูล โดยให้ status =
   `closed` ถ้า GL ของงวดนั้นเป็น `closed`/`locked` และ `open` ถ้า GL ยังเปิดอยู่ (ไม่อย่างนั้นงวด GL
   ที่ปิดไปแล้วจะมี AP เปิดค้าง ซึ่งขัดกับกฎข้อแรก) — ใส่ `closed_at`/`closed_by_id` ตาม GL
3. รันได้ทุก schema ของ tenant (dev มี 11–13 schema) และรันซ้ำได้ (`ON CONFLICT DO NOTHING`)
4. backfill เฉพาะงวด 1–12 ที่ `deleted_at IS NULL` งวดที่ถูก soft delete ไม่มีผลกับการ post
   หรือการปิดงวด จึงไม่ต้องมีแถวลูก

### micro-business — `gl/gl-period/gl-period.service.ts`

- `createYear`: สร้างแถวลูก 3 โมดูลให้ทุกงวดใน transaction เดียวกัน (status `open`)
- `findAll` / `findOne`: include `tb_gl_period_module` แล้ว serialize เป็น
  `modules: { ap: {status, closed_at, closed_by}, ar: …, asset: … }`
- `close(id, licensedModules)` (GL): แถวลูกของ**โมดูลที่ BU มี license** ต้อง `closed`
  ไม่อย่างนั้นตอบ `GL_PERIOD_MODULES_OPEN` (ใหม่) พร้อมรายชื่อโมดูลที่ยังเปิด
  (ผู้ใช้ตัดสินแล้ว: โมดูลที่ไม่มี license ไม่ต้องรอ) gateway ต้องเป็นผู้ส่ง
  `licensedModules` มา (micro-business ไม่รู้เรื่อง license) โดยอ่านจาก license
  evaluator ของ BU ปัจจุบัน — ถ้า `LICENSE_ENFORCEMENT` ปิด ให้ถือว่ามีครบทั้ง 3 โมดูล
  ใช้กฎนี้กับงวด 1–12 เท่านั้น งวด 13 ไม่ต้องรอโมดูล (ดูหัวข้องวด 13)
- `reopen(id)` (GL): **ไม่แตะแถวลูก** (ผู้ใช้ตัดสินแล้ว) โมดูลยังปิดอยู่ ใครต้องแก้เอกสาร
  AP/AR ต้อง reopen โมดูลนั้นเองหลัง reopen GL
- **ใหม่** `closeModule(id, module)`:
  - GL ของงวดต้อง `open` (ปิด AP ในงวดที่ GL ปิดแล้วไม่มีความหมาย)
  - แถวลูกต้อง `open`
  - ลำดับภายในโมดูล: งวด N-1 ของโมดูลเดียวกันในปีเดียวกันต้อง `closed` (สมมาตรกับกฎของ GL)
- **ใหม่** `reopenModule(id, module)`:
  - GL ของงวดต้อง `open` (ถ้า GL ปิดแล้ว ต้อง reopen GL ก่อน)
  - ไม่มีงวดถัดไปของโมดูลเดียวกันในปีเดียวกันที่ `closed` (ช่วงที่เปิดต้องต่อเนื่อง)
- **ใหม่** helper `isPostingOpen(db, date, module)`: งวดปกติ (1–12) ที่ครอบวันที่, GL `open`
  และแถวลูกของโมดูล `open` — เรียกด้วย transaction client ตัวเดียวกับที่ posting ใช้
  และ**ล็อกแถวงวดด้วย `SELECT … FOR UPDATE`** (การตัดสินของผม) ส่วน `close`,
  `closeModule` และ `reopenModule` ก็ล็อกแถวงวดเดียวกันใน transaction ของตัวเอง เพื่อไม่ให้
  การ post แทรกเข้าไปในงวดที่กำลังถูกปิด ส่วน `doc_version` ให้เพิ่มค่าทุกครั้งที่เปลี่ยนสถานะ
  ตาม convention เดิม แต่ไม่ได้ใช้ทำ optimistic lock

### งวด 13 (งวดปรับปรุง) — การตัดสินของผม

- แถวลูกสร้างเฉพาะงวด **1–12** (AP/AR ไม่เคย post ลงงวด 13 อยู่แล้ว) backfill และ
  `createYear` ข้ามงวด 13
- การปิด GL งวด 13 ใช้กฎเดิมทุกอย่าง ไม่ต้องรอโมดูล
- กฎลำดับภายในโมดูล: งวด N-1 ของโมดูลต้อง `closed` (แถวลูกไม่มีสถานะ `locked`)

### ขอบเขตการบล็อก (ผู้ใช้ตัดสินแล้ว)

งวดของโมดูลที่ปิดแล้ว**บล็อกเฉพาะ post และ void** เท่านั้น สร้าง แก้ submit และอนุมัติได้ตามปกติ
ซึ่งตรงกับพฤติกรรมของ GL period ในปัจจุบัน

### Posting (4 จุด)

`ap-invoice.posting.ts`, `ap-payment.posting.ts`, `ar-invoice.posting.ts`,
`ar-receipt.posting.ts` — แต่ละไฟล์มี helper ตรวจงวด GL ของตัวเอง (เช่น
`ap-invoice.posting.ts` ใช้ตอน post บรรทัด ~415 และตอน void ~910) ให้**แทน helper เดิมในทั้ง
4 ไฟล์**ด้วย `isPostingOpen(…, 'ap' | 'ar')` ทั้งตอน post และ void ถ้าไม่ผ่านให้ตอบ:
- GL ปิด → `GL_PERIOD_NOT_OPEN` (เดิม)
- โมดูลปิด → `AP_PERIOD_NOT_OPEN` / `AR_PERIOD_NOT_OPEN` (ใหม่)

จุดที่ไม่เปลี่ยน: JV ที่ลงตรง (`gl-posting.service.ts`), JV template, budget period lock,
gl-balance — ยังดูแค่สถานะ GL

### Error catalog (`packages/error-catalog`)

เพิ่ม `GL_PERIOD_MODULES_OPEN`, `AP_PERIOD_NOT_OPEN`, `AR_PERIOD_NOT_OPEN`,
`GL_PERIOD_MODULE_SEQUENCE`, `GL_PERIOD_MODULE_GL_CLOSED` พร้อมข้อความ en/th
และเพิ่ม key ใน `messages/*.json` ของ FE

### Gateway — `config_gl-periods.controller.ts`

- `POST :gl_period_id/modules/:module/close` และ `…/reopen` (`module` ∈ `ap|ar|asset`
  ตรวจด้วย ParseEnumPipe)
- Permission แยกตามโมดูล: `{ 'accounting.config.<module>': ['close'] }` / `['reopen']`
  → ต้องประกาศ guard ต่อ module ใน handler (decorator ตรึงค่าตายตัว: แยก 3 handler หรือ
  ตรวจสิทธิ์ใน handler เอง — ให้ผู้ทำ plan เลือก)
- serializer ของ gateway ต้องเพิ่มฟิลด์ `modules` (เคยมีบทเรียนว่าต้องแก้ทั้ง micro และ gateway)
- `route-config.ts`: ลงทะเบียน route ใหม่ และ license resolver ผูก route ใหม่กับ
  `accounting.config.<module>`
- **allowlist** api_name ใหม่ต้องเติมก่อน deploy FE บน env ที่ไม่ได้ allow_all
  (ไม่อย่างนั้น user ถูกเด้งออกไปหน้า login)

### Permission seed (`prisma-shared-schema-backstage`)

- `seed.permission.data.ts`: เพิ่ม `close` และ `reopen` ให้ `accounting.config.ap`,
  `.ar` และ `.asset` (ตอนนี้มีแค่ `view` และไม่ได้อยู่ใน PLANNED_RESOURCES)
- `permission.route-map.ts`: เพิ่ม key ของ route ใหม่ต่อโมดูล (route-map เดิม map
  `config:gl-periods:close` → `accounting.config.gl`)
- `seed.role-permission.ts`: ตอนนี้ทุก role มี `[]` สำหรับ ap/ar/asset — role ที่มี
  `accounting.config.gl` close/reopen ให้ได้ `view`, `close` และ `reopen` ของทั้ง 3 โมดูลด้วย
  (การตัดสินของผม)
- deploy: ต้องรัน `db:seed.permission` หลัง BE

## Frontend

### Route + เมนู

- ย้าย `routes/config/gl-period/` → `routes/system-admin/accounting-period/`
  (`accounting-period.route.tsx` + component ของแต่ละแท็บ)
- `routes/router.tsx`: เพิ่ม `system-admin/accounting-period` และเปลี่ยน `config/gl-period`
  เป็น `<Navigate to="/system-admin/accounting-period" replace />` (แบบที่ inventory-period ใช้)
- `constant/module-list.ts`: ถอด `glPeriod` ออกจาก Config แล้วเพิ่ม `accountingPeriod` ไว้
  ข้าง `inventoryPeriod` ใน System Admin (`licenseFeature: "accounting.config.gl"`,
  `permission: PERMISSIONS.accounting.config.gl.view`) — ต้องผ่าน
  `module-list.permission.test.ts` / `module-list.license-feature.test.ts`
- การ์ดใน `system-admin-landing.tsx` ถ้าหน้า landing ลิสต์จาก module-list อยู่แล้วก็ไม่ต้องแก้
- i18n: `accountingPeriod` = "Accounting Period" / "งวดบัญชี" และชื่อแท็บ

### หน้า

```
Accounting Period                                    [Year 2026 ▾] [+ Generate year]
[ GL Period ] [ AP Period ] [ AR Period ] [ Asset Period ]
 #  Period  Start       End         Status   Closed at / by        ⋯
 1  01      01/01/2026  31/01/2026  ● Closed 05/02/2026 · somchai  Reopen
 2  02      01/02/2026  28/02/2026  ● Open                         Close
```

- ทุกแท็บใช้ข้อมูลชุดเดียวกัน (`useGlPeriods` ซึ่งตอนนี้มี `modules`) แต่ละแท็บดึงสถานะของ
  โมดูลตัวเองไปแสดง
- แท็บ GL: เหมือนหน้าปัจจุบัน และเพิ่มคอลัมน์จุดสถานะ AP/AR/Asset เล็ก ๆ เพื่อให้รู้ว่าทำไมยังปิดไม่ได้
  ปุ่ม Close ใช้ได้เมื่อทั้งสามโมดูลปิดแล้ว (และ backend ตรวจซ้ำอีกที)
- แท็บโมดูล: ปุ่ม Close/Reopen เรียก endpoint ของโมดูล ถ้า GL ปิดแล้ว ให้แสดงว่า "GL closed"
  และไม่มีปุ่ม
- "Generate year" อยู่ระดับหน้า (ไม่ผูกกับแท็บ) สร้างทั้ง GL และแถวลูก
- แต่ละแท็บแสดงเมื่อผู้ใช้มีทั้ง license feature `accounting.config.<module>` และ
  permission `accounting.config.<module>.view` ไม่ครบให้ซ่อน (การตัดสินของผม) ตัวหน้าเองยังผูกกับ
  GL (`accounting.config.gl`) เพราะทุกแท็บใช้ปฏิทินของ GL และคนที่ปิดงวด AP ได้ก็ควรเห็นงวด GL
  ด้วย
- แท็บ GL: ถ้า BU ไม่มี license ของโมดูลไหน ไม่ต้องแสดงจุดสถานะของโมดูลนั้น และไม่นับเป็นเงื่อนไขของปุ่ม Close
- แท็บที่เลือกอยู่เก็บใน URL (`?tab=ap`) เพื่อให้ลิงก์ตรงไปที่แท็บนั้นได้
- ตารางใช้ `"use no memo"` + memo columns/data ตามกฎ DataGrid ใน `routes/CLAUDE.md`

### ผู้ใช้หน้าเดิมอื่น ๆ

`hooks/use-accounting-master.ts` (`useGlPeriods`) ใช้หลายที่ — เพิ่ม type `modules` แบบ
optional เพื่อไม่ให้ที่เรียกอยู่เดิมพัง `routes/config/accounting-master-mock.ts` ใช้แค่ใน test

## ลำดับ deploy

migrate (backfill) → BE (micro-business + gateway) → `db:seed.permission` → allowlist
api_name ใหม่ → FE ถ้า FE ขึ้นก่อน BE แท็บโมดูลจะไม่มีข้อมูล (`modules` undefined) — FE
ต้องแสดงสถานะ "ไม่มีข้อมูล" แทนที่หน้าจะพัง

## สิ่งที่ปล่อยให้ผู้ทำ plan ตัดสินใจ

- จะแยก handler ต่อโมดูล หรือตรวจ permission ใน handler เดียว
- ชื่อ api_name ใหม่ใน route-config
- รูปแบบ unit test ของ service (ตามที่ repo ทำอยู่เดิม)
- จะย้าย `useGlPeriods` ออกจาก `hooks/` หรือไม่ (มีผู้เรียกคร่อมโมดูล จึงน่าจะต้องคงไว้)
