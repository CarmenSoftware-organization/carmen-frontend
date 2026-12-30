# ล็อกเรตสกุลเงินหลักในเอกสาร — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เอกสารที่ใช้สกุลเงินหลักของ BU ต้องมี `exchange_rate = 1` เสมอ ทั้งในฟอร์ม (FE), ตอนบันทึก (BE) และข้อมูลเก่า (script)

**Architecture:** BE normalize เรตเป็น 1 แบบเงียบ ๆ ที่ทางเข้า create/update ของ service เอกสารแต่ละตัว ก่อนคำนวณ `base_*` · FE ใช้ hook กลาง `useIsBaseCurrency` เพื่อตั้งเรตเป็น 1 และแสดงช่องแบบแก้ไม่ได้ · script `backfill.base-currency-rate.ts` ซ่อมแถวเก่า (dry-run เป็นค่าเริ่มต้น)

**Tech Stack:** NestJS + Prisma (`carmen-turborepo-backend`, `apps/micro-business`) · React 19 + react-hook-form + use-intl (`carmen-frontend`) · `pg` + bun สำหรับ script

**Spec:** `docs/superpowers/specs/2026-12-21-base-currency-rate-lock-design.md` (อ่านคู่กันเสมอ โดยเฉพาะหัวข้อ "กติกาที่ตัดสินเพิ่มหลัง review" ข้อ 1–8)

## Global Constraints

- **ไม่เขียนเทสต์** (ผู้ใช้สั่งใน CLAUDE.md): ห้ามสร้าง `*.spec.ts` / `*.test.ts` ใหม่ ข้ามขั้น "write failing test" ทั้งหมด แต่ยังต้องรัน type-check และ lint ทุกงาน และเทสต์เดิมที่ไฟล์ที่แก้ไปกระทบต้องยังผ่าน
- BE ห้ามตอบ 4xx เพราะเรต ≠ 1 ของสกุลเงินหลัก ให้เขียนทับเป็น 1 แบบเงียบ ๆ แทน
- ถ้า BU ไม่มี `default_currency_id` (null) ให้คงพฤติกรรมเดิมทุกอย่าง
- ขาสกุลเงินต่างประเทศคงพฤติกรรมเดิมทุกอย่าง
- ห้ามแตะ `exchange_rate_date`
- FE: ห้ามใช้ `disabled` หรือ `fieldDisabled` (ซึ่งรวม isPending อยู่ด้วย) เป็นตัวตัดสินว่าช่องเรตถูกล็อก ให้ใช้ flag `isBase` ที่ประกาศชัด ๆ
- FE: ข้อความ i18n ใหม่ต้องมีครบทั้ง `messages/en.json` และ `messages/th.json` และห้ามมีอักขระ `{` `}` ในข้อความ
- Commit message เขียนเป็นภาษาไทย · PR เขียนเป็นภาษาอังกฤษ
- BE ทำบน branch `fix/base-currency-rate-lock` ที่แตกจาก `main` ส่วน FE ทำบน branch `feature/base-currency-rate-lock` (สร้างไว้แล้ว และมี commit ของ spec อยู่)
- ห้าม commit `bun.lock` และ `package.json` ของ FE ที่ค้างอยู่ใน working tree (ไม่ใช่ของงานนี้)

**คำสั่งตรวจ**
- BE type-check: `cd apps/micro-business && bunx tsc --noEmit` → ต้องไม่มี error
- BE lint: `cd apps/micro-business && bunx eslint <ไฟล์ที่แก้>` → ต้องไม่มี error
- FE: `bun run typecheck` และ `bunx eslint <ไฟล์ที่แก้>` → ต้องไม่มี error

## Review Focus

1. **PATCH ที่ส่งมาแค่เรต ไม่ส่ง `currency_id`** ต้องเอา `currency_id` ของแถวใน DB มาตัดสิน ถ้าเป็นสกุลเงินหลักต้องได้เรต 1 ไม่ใช่เรตที่ส่งมา (Task 3–5)
2. **เปลี่ยนสกุลเงินในฟอร์มจากสกุลหลักไปเป็นสกุลต่างประเทศ** ช่องเรตต้องกลับมาแก้ได้ และต้องเติมเรตของสกุลใหม่ให้ ไม่ใช่ค้างที่ 1 (Task 8–10)
3. **เปิดใบเก่าที่บันทึกเรต ≠ 1 ไว้กับสกุลเงินหลัก** ฟอร์มต้องแสดง 1 และตอนบันทึกต้องส่ง 1 ไป (Task 8–10 ใช้ effect ตอนโหลด)
4. **JV ที่ระบบสร้างอัตโนมัติจาก GRN หรือ AP ผ่าน `createInternal`** ต้องโดน normalize ด้วย เพราะเป็นทางเข้าเดียวที่ทุกทางวิ่งผ่าน (Task 5)
5. **script โดน schema ที่ไม่มีบางตาราง หรือบางคอลัมน์** ต้องข้ามไปพร้อมรายงาน ไม่ใช่ล้มทั้งรอบ (Task 6)

---

## ส่วนที่ 1 — Backend (`carmen-turborepo-backend`)

### Task 1: Helper สำหรับสกุลเงินหลัก

**Files:**
- Modify: `apps/micro-business/src/master/currency/get-base-currency-id.ts`
- Create: `apps/micro-business/src/master/currency/normalize-base-currency-rate.ts`

**Interfaces:**
- Produces:
  - `getBaseCurrencyIdForTenant(prismaSystem: typeof PrismaClient_SYSTEM, tenantId: string): Promise<string | null>` รับได้ทั้ง UUID (ค้นด้วย `tb_business_unit.id`) และ bu_code (ค้นด้วย `code`) ใช้ regex UUID แบบเดียวกับ `tenant.service.ts` `getdb_connection`
  - `normalizeBaseCurrencyRate<T>(currencyId: string | null | undefined, rate: T, baseCurrencyId: string | null): T | 1` เป็นฟังก์ชัน pure คืน `1` เมื่อ `baseCurrencyId && currencyId === baseCurrencyId` ไม่งั้นคืน `rate` เดิม

- [ ] **Step 1:** เติม `getBaseCurrencyIdForTenant` ใน `get-base-currency-id.ts` (ของเดิม `getBaseCurrencyId` ไม่แตะ) ใส่ JSDoc สองภาษาแบบเดียวกับไฟล์เดิม
- [ ] **Step 2:** สร้าง `normalize-base-currency-rate.ts` พร้อม JSDoc สองภาษา
- [ ] **Step 3:** รัน type-check และ lint → ต้องผ่าน
- [ ] **Step 4:** Commit `feat(currency): helper ตัดสินเรตสกุลเงินหลักเป็น 1`

### Task 2: AP Invoice, AP Payment, AR Invoice

ตัวอย่างที่ทำไว้แล้วมี 2 จุด ให้ใช้แบบเดียวกัน
- `ar/ar-receipt/ar-receipt.service.ts:1045-1048`: `currency.id === base.value.id ? Result.ok(new Prisma.Decimal(1)) : await this.resolveRate(...)`
- `asset/asset-register/asset-register.service.ts:1516-1517`: ทำแบบเดียวกัน

**Files:**
- Modify: `apps/micro-business/src/ap/ap-invoice/ap-invoice.service.ts` (~1601 ใน context resolver ที่เรียก `resolveRate(data.exchange_rate, ...)`)
- Modify: `apps/micro-business/src/ap/ap-payment/ap-payment.service.ts` (~1148)
- Modify: `apps/micro-business/src/ar/ar-invoice/ar-invoice.service.ts` (~1012)

**Interfaces:**
- Consumes: `resolveBaseCurrency()` ที่มีอยู่แล้วในแต่ละ service (คืน `{ id, code }`)

- [ ] **Step 1:** ในแต่ละไฟล์ ถ้า `currency.id === baseRes.value.id` ให้เรตเป็น `new Prisma.Decimal(1)` และไม่ต้องเรียก `resolveRate`
- [ ] **Step 2:** ตามดูให้แน่ใจว่า `update()` ของทั้งสาม service วิ่งผ่าน resolver ตัวเดียวกันนี้ (ap-payment merge `existing` ไว้ที่ ~1292 ส่วน ar-invoice อยู่ที่ ~1252) ถ้าจุดไหนประกอบเรตเองโดยไม่ผ่าน resolver ให้ใส่เงื่อนไขเดียวกันที่จุดนั้นด้วย
- [ ] **Step 3:** `createFromGrn` ของ AP invoice (~764) ส่งเรตจาก GRN เข้ามาและวิ่งผ่าน resolver เดียวกัน ให้ยืนยันว่าเป็นอย่างนั้นจริง
- [ ] **Step 4:** ตรวจ AP Payment ตามกติกาข้อ 5 ของ spec: เมื่อใบจ่ายเป็นสกุลเงินหลัก และ invoice ที่จับคู่ก็เป็นสกุลเงินหลัก ต้องได้ `realized_fx_amount = 0` และ `base_applied_at_*` = `applied_amount` อ่านโค้ดที่คำนวณค่าเหล่านี้ (`paymentTotalsFor` และส่วนที่ใส่ `invoice_exchange_rate`) ถ้าเรตทั้งสองฝั่งเป็น 1 แล้วผลออกมาแบบนี้อยู่แล้วก็ไม่ต้องแก้ ถ้าไม่ใช่ ให้ normalize `invoice_exchange_rate` ด้วย `normalizeBaseCurrencyRate`
- [ ] **Step 5:** รัน type-check และ lint แล้วรันเทสต์เดิมของสามโฟลเดอร์นี้ (`bunx jest src/ap src/ar/ar-invoice`) → ต้องผ่าน
- [ ] **Step 6:** Commit `fix(ap-ar): เอกสารสกุลเงินหลักใช้เรต 1 เสมอ ไม่สนเรตที่ส่งมา`

### Task 3: PO และ PR

**Files:**
- Modify: `apps/micro-business/src/procurement/purchase-order/purchase-order.service.ts`: `create` (2115), `update` (2416), `save` (2909) และทุกจุดที่ `calcBasePrices(detail, <rate>)` อ่านเรตจาก payload
- Modify: `apps/micro-business/src/procurement/purchase-request/purchase-request.service.ts`: `create` (990), `update` (1431)

**Interfaces:**
- Consumes: `getBaseCurrencyId(this.prismaSystem, this.bu_code)` และ `normalizeBaseCurrencyRate` จาก Task 1

- [ ] **Step 1 (PO):** ที่ต้นแต่ละ public method ข้างบน ให้หา `baseCurrencyId` ครั้งเดียว แล้วเขียนทับเรตของ payload ก่อนจะมีโค้ดไหนอ่าน
  - `create`: ใช้ `data.currency_id`
  - `update` และ `save`: ใช้ `data.currency_id ?? <currency_id ของแถวใน DB>` (`save` ใช้ `header.exchange_rate ?? purchaseOrder.exchange_rate` ให้เขียนทับ `header.exchange_rate`)
  - ต้องได้ผลว่าทั้ง `exchange_rate` ที่บันทึกลงหัว และ `calcBasePrices` ทุกจุด เห็นเรต 1
- [ ] **Step 2 (PR):** ทำทีละบรรทัด (`currency_id` และ `exchange_rate` อยู่บน `tb_purchase_request_detail`) ใน `create` และ `update` ให้ normalize เรตของแต่ละ detail ก่อนคำนวณ `base_*` สำหรับบรรทัดที่ update โดยไม่ส่ง `currency_id` มา ให้ใช้ `currency_id` ของบรรทัดนั้นใน DB
- [ ] **Step 3:** ค้นหาจุดอื่นในสอง service ที่เขียน `exchange_rate` หรือ `base_*` จาก payload (`grep -n "exchange_rate" <file>`) เช่น submit, price compare หรือ `lookupPricelistForDetails` ถ้าจุดไหนอ่านเรตจาก pricelist หรือจาก payload ให้ normalize ด้วย
- [ ] **Step 4:** รัน type-check, lint และเทสต์เดิม (`bunx jest src/procurement/purchase-order src/procurement/purchase-request`) → ต้องผ่าน
- [ ] **Step 5:** Commit `fix(po-pr): สกุลเงินหลักบันทึกเรต 1 และคำนวณ base จากเรต 1`

### Task 4: GRN และ CN

**Files:**
- Modify: `apps/micro-business/src/inventory/good-received-note/good-received-note.service.ts`: `create` (1459), `update` (1831) และจุดอื่นที่ใช้ `calcBasePrices` / `calcGrnItemPrices` กับ `(data as any).exchange_rate`
- Modify: `apps/micro-business/src/procurement/credit-note/credit-note.service.ts`: `create` (367), `update` (415)

**Interfaces:**
- Consumes: GRN ใช้ `getBaseCurrencyIdForTenant(this.prismaSystem, tenant_id)` เพราะ service นี้รับ `tenant_id` เป็นพารามิเตอร์และไม่มี `this.bu_code` · CN ใช้ `getBaseCurrencyId(this.prismaSystem, this.bu_code)`

- [ ] **Step 1 (GRN):** normalize `data.exchange_rate` ที่ต้น `create` และ `update` (`update` ใช้ `currency_id` ของ payload หรือของแถวใน DB) ก่อนจะถึง `calcBasePrices`
- [ ] **Step 2 (CN):** `update` คำนวณ `rate = data.exchange_rate ?? storedRate` (~430) ให้ normalize ตรงนั้นด้วย currency ที่มีผลจริง (payload หรือ DB) ส่วน `create` normalize `data.exchange_rate` ก่อน `calcCreditNoteBaseAmounts` ที่ ~499 ต้องดูว่าการเทียบ `data.exchange_rate` กับ `storedRate` ยังทำงานถูกหลัง normalize
- [ ] **Step 3:** CN ที่สร้างจาก GRN (FE เติม `grn.exchange_rate` มาให้) ก็วิ่งผ่าน `create` เดียวกัน ไม่ต้องทำอะไรเพิ่ม
- [ ] **Step 4:** รัน type-check, lint และเทสต์เดิม (`bunx jest src/inventory/good-received-note src/procurement/credit-note`) → ต้องผ่าน
- [ ] **Step 5:** Commit `fix(grn-cn): สกุลเงินหลักบันทึกเรต 1`

### Task 5: GL JV และ JV Template

**Files:**
- Modify: `apps/micro-business/src/gl/gl-jv/gl-jv.service.ts`: `createInternal` (216; headerRate ~228, เรตต่อบรรทัด ~337), `update` (422; headerRate ~481, บรรทัด ~521)
- Modify: `apps/micro-business/src/gl/gl-jv-template/gl-jv-template.service.ts`: `create` (269; หัว ~310, บรรทัด ~333), `update` (372; บรรทัด ~446, หัว ~483)

**Interfaces:**
- Consumes: ทั้งสอง service ยังไม่มี `prismaSystem` ให้ inject แบบเดียวกับ `credit-note.service.ts`: `@Inject('PRISMA_SYSTEM') private readonly prismaSystem: typeof PrismaClient_SYSTEM` แล้วเรียก `getBaseCurrencyId(this.prismaSystem, this.bu_code)` (ทั้งคู่ extend `TenantScopedService` ซึ่งมี `bu_code`) อย่าลืมแก้ spec ของ provider ใน module หรือเทสต์เดิมที่ new service ตรง ๆ ให้ยังคอมไพล์ผ่าน
- กติกา: ตัดสินทีละบรรทัดด้วย `currency_id` ของบรรทัด ถ้าบรรทัดไม่มี `currency_id` ให้ใช้ของหัว (ถ้ามี) · เรตหัวตัดสินด้วย `currency_id` ของหัว

- [ ] **Step 1:** ในฟังก์ชันที่ระบุไว้ข้างบน ให้ normalize เรตของหัวและของแต่ละบรรทัดก่อนจะคำนวณ `base_debit` / `base_credit` (`gl-jv.logic.ts`) ถ้าผู้เรียกส่ง `base_debit` / `base_credit` มาเอง (กรณี subledger) ห้ามแตะสองค่านั้น ให้ normalize เฉพาะเรตที่จะบันทึก
- [ ] **Step 2:** JV template เมื่อมีค่า `exchange_rate` เป็น `null` ให้คงเป็น `null` ไว้ (หมายถึง "ยังไม่ตั้ง") ให้ normalize เฉพาะกรณีที่มีค่าและ currency เป็นสกุลเงินหลัก
- [ ] **Step 3:** รัน type-check, lint และเทสต์เดิม (`bunx jest src/gl/gl-jv src/gl/gl-jv-template`) → ต้องผ่าน
- [ ] **Step 4:** Commit `fix(gl-jv): บรรทัดและหัว JV สกุลเงินหลักใช้เรต 1`

### Task 6: Script ซ่อมข้อมูลเก่า

**Files:**
- Create: `packages/prisma-shared-schema-tenant/prisma/backfill.base-currency-rate.ts`
- Modify: `packages/prisma-shared-schema-tenant/package.json`: เพิ่ม `"db:backfill.base-currency-rate": "bun prisma/backfill.base-currency-rate.ts"`

ทำตาม pattern ของ `backfill.pr-auto-price-amounts.ts`: ใช้ `dotenvx` + `pg` `Client`, ต่อด้วย `DATABASE_URL` และตัดพารามิเตอร์ที่ Prisma ใช้ออก, args เป็น `<SCHEMA...>` หรือ `--all`, dry-run เป็นค่าเริ่มต้น, ใส่ `--apply` จึงเขียน, หนึ่ง schema ต่อหนึ่ง transaction, เขียนไฟล์ `--backup <file>` ก่อน (ค่าเริ่มต้น `./backfill-base-currency-rate.backup.json`)

**สกุลเงินหลักของแต่ละ schema:** อ่านจาก platform `tb_business_unit` (`default_currency_id`) จับคู่กับ schema ด้วย `db_connection` หรือ `code` ให้ดูวิธีจับคู่ schema ↔ BU จาก script ที่มี `--all` อยู่แล้ว ถ้า BU ไหนไม่มี `default_currency_id` ให้ข้าม schema นั้นและรายงาน

**ตารางและกติกา** (ทุกแถว รวมแถวที่ soft-delete และทุกสถานะ)

| ตาราง | เลือกแถว | ตั้งค่า |
|---|---|---|
| หัว: `tb_purchase_order`, `tb_good_received_note`, `tb_credit_note`, `tb_ap_invoice`, `tb_ap_payment`, `tb_ar_invoice`, `tb_ar_receipt`, `tb_gl_jv_template`, `tb_asset_register` | `currency_id = base AND exchange_rate <> 1` | `exchange_rate = 1` + คอลัมน์คู่ `base_X = X` ของตารางนั้น |
| บรรทัดของหัวข้างบน (`*_detail`, รวม `tb_good_received_note_detail` หรือตารางลูกที่เก็บราคา) | หัวที่ถูกเลือก (join ด้วย FK) | คอลัมน์คู่ `base_X = X` |
| บรรทัดที่มีเรตของตัวเอง: `tb_purchase_request_detail`, `tb_gl_jv_detail`, `tb_gl_jv_template_detail` | `currency_id = base AND exchange_rate <> 1` | `exchange_rate = 1` + คู่ `base_X = X` (JV: `base_debit = debit`, `base_credit = credit`) |
| `tb_ap_payment_detail` / `tb_ar_receipt_detail` | หัวเป็นสกุลเงินหลัก และ invoice ที่จับคู่เป็นสกุลเงินหลักด้วย | `invoice_exchange_rate = 1`, `base_applied_at_invoice_rate = applied_amount`, `base_applied_at_payment_rate` (หรือ `_receipt_rate`) `= applied_amount`, `realized_fx_amount = 0` · หัวใบ `realized_fx_amount = 0` |

- [ ] **Step 1:** สร้างคู่คอลัมน์จาก `information_schema.columns` ตอน runtime: สำหรับทุกคอลัมน์ `base_X` ที่มี `X` อยู่ในตารางเดียวกัน ให้จับคู่ ยกเว้น `base_qty`, `*_base_qty`, `base_unit_id`, `base_unit_name`, `base_currency_id`, `base_currency_code`, `base_currency_name` และ `base_applied_at_*` (ตัวหลังมีกติกาเฉพาะในตาราง) คอลัมน์ `base_*` ที่ไม่มีคู่ให้ใส่ในรายงานหัวข้อ "ไม่มีคู่ ข้าม" · ถ้าตารางไม่มีใน schema ให้ข้ามและรายงาน
- [ ] **Step 2:** ห้ามแตะ `exchange_rate_date`, `updated_at`, `updated_by_*`, `doc_version`
- [ ] **Step 3:** รายงาน dry-run แสดงจำนวนแถวแยก schema × ตาราง × สถานะ ต่อท้ายด้วยรายชื่อใบที่ commit หรือ post แล้ว (เลขที่ + ชนิด) ในหัวข้อ "ข้อมูลปลายน้ำยังผิด" (ดูคอลัมน์สถานะของแต่ละตารางจาก schema.prisma)
- [ ] **Step 4:** ใส่ JSDoc หัวไฟล์สองภาษาแบบเดียวกับ script ตัวอย่าง (เหตุผล, กติกาเลือกแถว, วิธีใช้)
- [ ] **Step 5:** type-check ไฟล์ด้วย `bunx tsc --noEmit -p packages/prisma-shared-schema-tenant` (หรือ `bun build --target=bun <file> --outdir /tmp/x` ถ้า tsconfig ไม่ครอบ prisma/) → ต้องไม่มี error **ห้ามรัน script กับ DB** ผู้ใช้จะรันเอง
- [ ] **Step 6:** Commit `feat(script): backfill เรตสกุลเงินหลักของเอกสารเก่าเป็น 1`

---

## ส่วนที่ 2 — Frontend (`carmen-frontend`)

ที่ไม่ต้องแก้ (ตรวจแล้ว): AP Payment (`ap-payment-header.tsx:165`), AR Receipt และ Asset Register (`sameAsBase`) ล็อกไว้แล้ว · ฟอร์ม JV ไม่มีช่องเรตให้แก้ (`accounting-document-detail.tsx` ตั้งค่าเป็น 1 เอง) · wizard PO จาก PR / price list และ GRN จาก PO ไม่มีช่องเรตให้แก้ BE เป็นตัวกัน

### Task 7: Hook `useIsBaseCurrency` และข้อความ i18n

**Files:**
- Create: `hooks/use-is-base-currency.ts`
- Modify: `messages/en.json`, `messages/th.json`

**Interfaces:**
- Produces:
  - `useIsBaseCurrency(): (currencyId: string | null | undefined) => boolean` อ่าน `useProfile().defaultCurrencyId` แล้วคืน `false` เมื่อยังไม่รู้ค่า (profile ยังโหลดไม่เสร็จ ซึ่งตามกติกาข้อ 8 ให้ช่องยังแก้ได้) ใช้ `useCallback` ให้ reference นิ่ง
  - คีย์ i18n `field.baseCurrencyRateLocked`: en `"Base currency — rate is always 1"` · th `"สกุลเงินหลัก อัตราเป็น 1 เสมอ"`

- [ ] **Step 1:** สร้าง hook พร้อม JSDoc
- [ ] **Step 2:** เพิ่มคีย์ในทั้งสองไฟล์ ให้อยู่ใต้ namespace `field` ตามลำดับเดิมของไฟล์
- [ ] **Step 3:** `bun run typecheck` และ lint → ต้องผ่าน
- [ ] **Step 4:** Commit `feat(currency): hook ตรวจสกุลเงินหลัก + ข้อความเรตล็อก`

### กติการ่วมของ Task 8–10 (ทุกฟอร์ม)

- `const isBase = isBaseCurrency(<currency_id ปัจจุบันของฟอร์มหรือบรรทัด>)` ต้องอ่านค่าผ่าน `useWatch` ไม่ใช่ `getValues`
- effect: `if (isBase && Number(<rate>) !== 1) setValue(<rate field>, 1, { shouldDirty: true })` effect นี้ครอบกรณีที่ผู้ใช้เปลี่ยนสกุลเงินและกรณีโหลดใบเก่ามา (Review Focus ข้อ 3) แต่ถ้าเป็นโหมดดู (view/readOnly) ห้าม setValue
- `onItemChange` ของ `LookupCurrency` ยังเติม `currency.exchange_rate` ตามเดิม ซึ่งครอบกรณีเปลี่ยนไปเป็นสกุลต่างประเทศ (Review Focus ข้อ 2) ส่วนกรณีสกุลเงินหลัก effect ด้านบนจะจัดการเอง
- การแสดงผลเมื่อ `isBase`: ให้ช่องเรตแก้ไม่ได้และแสดง `1` ตามจำนวนทศนิยมเดิมของฟอร์มนั้น ถ้า component มี prop `readOnly` ให้ใช้ prop นั้น ถ้าไม่มีให้ render `FieldPlainText` แทน (ตาม pattern `sameAsBase` ใน `ar-receipt-detail.route.tsx:660` และ `asset-register-detail.route.tsx:1206`) แล้วใส่ `title={t("field.baseCurrencyRateLocked")}` ไว้บนช่องหรือข้อความ
- ห้ามรวม `isBase` เข้าไปใน `fieldDisabled` หรือ `disabled` ที่ใช้กับช่องอื่น

### Task 8: หัวเอกสาร PO, GRN, CN

**Files:**
- Modify: `routes/procurement/purchase-order/po-general-fields.tsx` (`InputSuffixAmount` id `po-exchange-rate` ~281; `LookupCurrency.onItemChange` ~266)
- Modify: `routes/procurement/goods-receive-note/grn-form-header.tsx` (~160–180)
- Modify: `routes/procurement/credit-note/cn-general-fields.tsx` (~300 และการเติมเรตจาก GRN ~117)

**Interfaces:**
- Consumes: `useIsBaseCurrency` และ `field.baseCurrencyRateLocked` จาก Task 7

- [ ] **Step 1:** ใช้กติการ่วมกับทั้งสามไฟล์ ถ้า `InputSuffixAmount` ไม่มี `readOnly` ให้เพิ่ม prop `readOnly?: boolean` ใน component นั้น (ค้นหาไฟล์ด้วย `grep -rn "export function InputSuffixAmount" components`) แล้วส่งต่อลง `<input>` โดยไม่เปลี่ยนหน้าตาเดิม
- [ ] **Step 2:** โหมดข้อความของหัวใบ (`textMode` / `isView`) แสดงเรตที่บันทึกไว้ตามเดิม ไม่ต้องแก้
- [ ] **Step 3:** `bun run typecheck`, lint และ `bun test:run routes/procurement/purchase-order routes/procurement/goods-receive-note routes/procurement/credit-note` → ต้องผ่าน
- [ ] **Step 4:** Commit `fix(procurement): ช่องเรตของ PO/GRN/CN ล็อกเป็น 1 เมื่อเป็นสกุลเงินหลัก`

### Task 9: AP Invoice, AR Invoice, JV Template

**Files:**
- Modify: `routes/accounting/accounts-payable/invoice/ap-invoice-header.tsx` (~120–157 ฟอร์มนี้เก็บค่าเป็น string และเรียก `onChange({ exchange_rate })` ไม่ได้ใช้ RHF ให้ใช้ pattern ของ `ap-payment-header.tsx:165` คือแสดง `"1"` เมื่อเป็นสกุลเงินหลัก และเรียก `onChange({ exchange_rate: "1" })` ใน effect)
- Modify: `routes/accounting/accounts-receivable/ar-invoice-draft-form.tsx` (state `rate` ~86, การเลือกสกุลเงิน ~389, ช่อง ~395)
- Modify: `routes/accounting/jv-template/jv-template-header-fields.tsx` (~461 setValue, ~478 `nullableAmount("exchange_rate", 5)`)

**Interfaces:**
- Consumes: `useIsBaseCurrency` จาก Task 7 · ฟอร์ม accounting บางตัวเก็บ currency เป็น code ไม่ใช่ id ถ้าเป็นแบบนั้น ให้หา id จากรายการสกุลเงินที่ฟอร์มมีอยู่แล้ว หรือเทียบกับ `useProfile().defaultCurrencyCode` แบบเดียวกับ `sameAsBase` ใน AR Receipt (ยอมรับได้ทั้งสองทาง แต่ให้ใช้แบบเดียวกันทั้งไฟล์)

- [ ] **Step 1:** ใช้กติการ่วมกับทั้งสามไฟล์ (JV template: ถ้าเรตเป็น `null` คือยังไม่ตั้ง ให้คงไว้ ไม่ต้องบังคับเป็น 1 จนกว่าจะเลือกสกุลเงิน)
- [ ] **Step 2:** `bun run typecheck`, lint และ `bun test:run routes/accounting/accounts-payable routes/accounting/accounts-receivable routes/accounting/jv-template` → ต้องผ่าน
- [ ] **Step 3:** Commit `fix(accounting): ช่องเรตของ AP/AR invoice และ JV template ล็อกเป็น 1 เมื่อเป็นสกุลเงินหลัก`

### Task 10: เรตต่อบรรทัดของ PR

**Files:**
- Modify: `routes/procurement/purchase-request/pr-item-expand.tsx` (ช่องเรต ~379–400 ที่ `setValue(items.${index}.exchange_rate, n || 1)`)
- Modify: `routes/procurement/purchase-request/pr-item-cells/currency-cell.tsx` (~54 เติมเรตจาก currency)

**Interfaces:**
- Consumes: `useIsBaseCurrency` จาก Task 7 · currency ของบรรทัดคือ `items.${index}.currency_id`

- [ ] **Step 1:** ใช้กติการ่วมในระดับบรรทัด ใน `pr-item-expand.tsx` เมื่อ `isBase` ให้แสดงเรตเป็นข้อความ (มีการแสดง `exchangeRate.toFixed(EXCHANGE_RATE_DECIMALS)` อยู่แล้วที่ ~383) และซ่อน input ส่วน effect ที่ตั้งเรตเป็น 1 ให้วางในตำแหน่งที่ทำงานกับทุกบรรทัด แม้แถวนั้นยังไม่ได้กาง expand (เช่น วางใน `currency-cell.tsx` ซึ่ง render ทุกแถว)
- [ ] **Step 2:** อ่านกับดักตารางใน `routes/CLAUDE.md` (React Compiler และ `"use no memo"`) ก่อนแตะ cell ห้ามทำให้ columns หรือ data ของตารางเปลี่ยน reference
- [ ] **Step 3:** `bun run typecheck`, lint และ `bun test:run routes/procurement/purchase-request` → ต้องผ่าน
- [ ] **Step 4:** Commit `fix(pr): เรตต่อบรรทัดของ PR ล็อกเป็น 1 เมื่อเป็นสกุลเงินหลัก`

---

## หลังทำครบ (ผู้ใช้เป็นคนตัดสินทุกขั้น ห้าม push, deploy หรือรัน script เองโดยไม่ได้รับคำสั่ง)

1. เปิด PR ของ BE แล้วตามด้วย PR ของ FE (ใช้ merge commit ห้าม squash)
2. Deploy BE ขึ้น dev
3. ผู้ใช้รัน `bun run db:backfill.base-currency-rate -- --all` (dry-run) ดูรายงาน แล้วรันซ้ำโดยเติม `--apply`
4. `vercel --prod` ของ FE
5. ตรวจมือในเบราว์เซอร์ตาม Review Focus ข้อ 1–3 บน PO และ AP Invoice
