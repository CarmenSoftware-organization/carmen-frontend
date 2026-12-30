# ล็อกอัตราแลกเปลี่ยนของสกุลเงินหลักในเอกสารให้เป็น 1

วันที่ 2026-12-21 · รีโป: `carmen-turborepo-backend` (BE) + `carmen-frontend` (FE)

## เจตนาและเหตุผล

ฟอร์มเอกสารหลายชนิดยอมให้ผู้ใช้แก้ช่อง Exchange Rate แม้สกุลเงินของเอกสารจะเป็น
สกุลเงินหลักของ BU (`tb_business_unit.default_currency_id` ฝั่ง platform) ผลคือยอดที่
แปลงเป็นเงินหลัก (`base_*`) ผิด ข้อมูลผิดพลาดลามไปถึงต้นทุนและบัญชี
สกุลเงินหลักต้องมีเรต 1 เสมอ — ผู้ใช้ไม่ควรมีทางเปลี่ยนได้เลย

งานก่อนหน้า (merge แล้ว): BE #1138 ล็อกสกุลเงินหลักในหน้า master currency /
exchange-rate, FE #779 หน้า `/config/currency` เปิดดูอย่างเดียว — **งานนี้คือฝั่งเอกสาร**

## เป้าหมาย

1. ฟอร์มเอกสาร (FE) — เมื่อสกุลเงินของเอกสาร (หรือของบรรทัด) เป็นสกุลเงินหลัก
   ช่องเรตถูกตั้งเป็น 1 และแสดงเป็นข้อความ แก้ไม่ได้
2. BE — create/update ของเอกสารทุกชนิดด้านล่าง ถ้า `currency_id` = สกุลเงินหลัก
   ให้ **เขียนทับ** `exchange_rate = 1` แบบเงียบ (ไม่ตอบ error) แล้วคำนวณ `base_*` จากเรต 1
3. Script ซ่อมข้อมูลเก่าทุกใบ ทุกสถานะ (ผู้ใช้ตัดสิน: ยังเป็น stage develop)

## ไม่ใช่เป้าหมาย

- ไม่ซ่อมข้อมูลปลายน้ำ: inventory transaction / cost layer ที่ GRN ลงไว้, JV ที่ GRN/AP
  สร้างอัตโนมัติ, GL posting — ผู้ใช้ตัดสินให้ซ่อมแค่ตัวเอกสาร (หัว + บรรทัด)
- ไม่แตะเอกสารสกุลเงินต่างประเทศ — เรตยังแก้ได้ตามเดิม
- ไม่แก้หน้า master currency / exchange-rate (ทำแล้วใน #1138/#779)

## ข้อห้าม (anti-goals)

- BE ห้ามตอบ 4xx เมื่อส่งเรต ≠ 1 มากับสกุลเงินหลัก — แอปมือถือ / API ขาเข้า / draft เก่า
  จะบันทึกไม่ผ่าน ให้เขียนทับเงียบ ๆ แทน
- FE ห้ามตัดสินว่าช่องเป็นข้อความด้วย `disabled` (รวม isPending) — ใช้ flag ชัด ๆ
  (learning ของทีม: หัวเอกสาร PO/GRN)

## ขอบเขตเอกสาร

| เอกสาร | ตาราง (เรตอยู่ที่) | FE ฟอร์ม |
|---|---|---|
| PR | `tb_purchase_request_detail` (ต่อบรรทัด) | `pr-item-cells/currency-cell.tsx`, `pr-pricelist-dialog.tsx` |
| PO | `tb_purchase_order` → base_* ใน `_detail` | `po-general-fields.tsx` (+ wizard from-PR / from-price-list) |
| GRN | `tb_good_received_note` → base_* หัว + บรรทัด | `grn-form-header.tsx` (+ wizard from-PO) |
| CN | `tb_credit_note` → base_* ใน `_detail` | `cn-general-fields.tsx` |
| AP Invoice | `tb_ap_invoice` + `_detail` | `ap-invoice-header.tsx` |
| AP Payment | `tb_ap_payment` + `_detail` | `ap-payment-header.tsx` (FE ล็อกแล้ว — เหลือ BE) |
| AR Invoice | `tb_ar_invoice` + `_detail` | `ar-invoice-draft-form.tsx` |
| AR Receipt | `tb_ar_receipt` + `_detail` | ฟอร์ม receipt ใต้ `routes/accounting/accounts-receivable/` |
| JV | `tb_gl_jv_detail` (ต่อบรรทัด) | ฟอร์ม JV ใต้ `routes/accounting/` |
| JV Template | `tb_gl_jv_template` + `_detail` | `jv-template-header-fields.tsx` |
| Asset Register | `tb_asset_register` | `asset-register-*` ใต้ `routes/accounting/asset/` |

ตารางนี้มาจาก grep `exchange_rate` ใน service/ฟอร์ม — builder ยืนยันแต่ละตัวก่อนลงมือ
ถ้าเจอฟอร์ม/ service ใดที่ไม่มีช่องให้แก้เรตจริง ข้ามได้

## แนวทางที่พิจารณา

- **A. FE อย่างเดียว** — เร็ว แต่มือถือ / API key ขาเข้า / draft เก่ายังส่งเรตผิดเข้ามาได้
- **B. BE อย่างเดียว** — ข้อมูลถูกเสมอ แต่ผู้ใช้ยังพิมพ์ได้แล้วค่าหายเงียบ ๆ ชวนงง
- **C. ทั้งสองฝั่ง** ← **ผู้ใช้เลือก** — BE เป็นตัวรับประกันความถูกต้อง, FE กันไม่ให้กรอกผิดตั้งแต่แรก

ข้อมูลเก่า: ผู้ใช้เลือก "ซ่อมทุกใบ" (แทน "ซ่อมเฉพาะใบที่ยังแก้ได้ตอนบันทึก" หรือ "รายงานก่อน")
และเลือก "ซ่อมแค่ตัวเอกสาร" (แทนไล่ซ่อมต้นทุนสต๊อก/JV/GL ซึ่งต้อง recompute AVG ทั้งสาย)

## การออกแบบ

### BE

- Helper กลาง เช่น `normalizeBaseCurrencyRate(currencyId, rate, baseCurrencyId)` → คืน 1
  ถ้า `currencyId === baseCurrencyId` ไม่งั้นคืน `rate` เดิม ใช้ `getBaseCurrencyId()`
  ที่มีอยู่ (`apps/micro-business/src/master/currency/get-base-currency-id.ts`)
- เรียกใน create และ update ของทุก service ในตาราง **ก่อน** คำนวณ `base_*`
  เพื่อให้ยอดเงินหลักคำนวณจากเรต 1 เสมอ
- ระดับบรรทัด (PR, JV) ใช้ `currency_id` ของบรรทัด; ระดับหัวใช้ของหัว
- ถ้า update ส่งมาแค่เรต ไม่ส่ง `currency_id` ให้ใช้ `currency_id` ของแถวที่อยู่ใน DB
- AP Payment / AR Receipt: เมื่อทั้งใบจ่าย/รับ และใบแจ้งหนี้เป็นสกุลเงินหลัก
  `invoice_exchange_rate` = 1 และ `realized_fx_amount` = 0 — builder ตรวจตรรกะเดิมว่าออกมาแบบนี้
  เองหรือต้อง normalize เพิ่ม
- ถ้า BU ไม่มี `default_currency_id` (null) — ไม่ทำอะไร คงพฤติกรรมเดิม

### FE

- Hook กลาง `useIsBaseCurrency()` ใน `hooks/` (ใช้ข้ามโมดูล procurement + accounting)
  คืนฟังก์ชัน `(currencyId) => boolean` จาก `useProfile().defaultCurrencyId`
- ทุกฟอร์มในตาราง: เมื่อเลือก/โหลดสกุลเงินหลัก → `setValue(exchange_rate, 1)` และแสดงช่องเรต
  เป็นข้อความ (pattern เดียวกับช่องล็อกในหัว PO/GRN) — ไม่ใช่ input ที่ disabled
- เปลี่ยนจากสกุลเงินหลักไปสกุลอื่น → ช่องกลับมาแก้ได้ และเติมเรตจาก currency ตามเดิม
- ข้อความอธิบายสั้น ๆ (tooltip หรือ hint) ว่าทำไมแก้ไม่ได้ — ใช้คีย์ i18n ใหม่ทั้ง en/th
  (ห้ามมี `{}` ในข้อความ)

### Script ซ่อมข้อมูล

- ไฟล์ใหม่ `packages/prisma-shared-schema-tenant/prisma/backfill.base-currency-rate.ts`
  (แนวเดียวกับ `backfill.pr-auto-price-amounts.ts`)
- วนทุก tenant schema → อ่าน `default_currency_id` ของ BU จาก platform → ทุกตารางในขอบเขต:
  แถวที่ `currency_id` = สกุลเงินหลัก และ `exchange_rate <> 1`
  - ตั้ง `exchange_rate = 1`
  - คัดลอกยอดสกุลเงินเอกสารลงคอลัมน์ `base_*` คู่กัน (เรต 1 → base = ค่าเดิม) เช่น
    `base_price = price`, `base_net_amount = net_amount`, `base_debit = debit`
  - ห้ามแตะ `base_qty`, `base_unit_*` (เป็นหน่วยนับ ไม่ใช่เงิน)
- ทุกสถานะเอกสาร รวม commit/post/void
- มีโหมด `--dry-run` (ค่าเริ่มต้น) พิมพ์จำนวนต่อ schema × ตาราง × สถานะ; `--apply` ถึงจะเขียน
- ทำใน transaction ต่อ schema
- ท้ายรายงาน: รายชื่อใบที่ commit/post แล้ว (เลขที่ + ชนิด) — ใบเหล่านี้มีข้อมูลปลายน้ำที่ยังผิด
  ผู้ใช้จะตัดสินเองว่าจะ void แล้วสร้างใหม่หรือไม่
- รัน dev เท่านั้นในรอบนี้ — ผู้ใช้รันเอง (dev DB เป็นของกลาง)

## กติกาที่ตัดสินเพิ่มหลัง review (ผู้เขียนตัดสินเอง — ผู้ใช้ตรวจได้)

1. **คู่คอลัมน์ใน script** — คัดลอก `base_X = X` เฉพาะเมื่อตารางเดียวกันมีทั้ง `base_X` และ `X`
   (เช่น `base_net_amount`↔`net_amount`, `base_debit`↔`debit`) คอลัมน์ `base_*` ที่ไม่มีคู่ → ข้าม
   และพิมพ์ชื่อออกมาในรายงาน dry-run ให้ตรวจ; ห้ามแตะ `base_qty`, `*_base_qty`, `base_unit_*`,
   `base_currency_*`
2. **`exchange_rate_date`** — ไม่แตะ ทั้งใน BE และ script
3. **กติกา update ของ BE** — currency ที่ใช้ตัดสิน = `currency_id` ที่ส่งมา ถ้าไม่ส่งใช้ของแถวใน DB;
   ถ้าเป็นสกุลเงินหลัก → เรต 1 เสมอ ไม่ว่าจะส่งเรตมาเป็นอะไร (รวม null/0) · ถ้าเปลี่ยนเป็นสกุลต่างประเทศ
   → พฤติกรรมเดิมทุกอย่าง (งานนี้ไม่แตะขาต่างประเทศ)
4. **PR / JV** — ตัดสินต่อบรรทัด JV ที่บรรทัดปนหลายสกุลก็ตัดสินทีละบรรทัด
5. **AP Payment / AR Receipt บรรทัด** — ถ้าใบจ่าย/รับเป็นสกุลเงินหลัก และใบแจ้งหนี้ที่จับคู่ก็เป็นสกุลเงินหลัก:
   `invoice_exchange_rate = 1`, `base_applied_at_*_rate = applied_amount`, `realized_fx_amount = 0`
   (หัวใบ: `realized_fx_amount = 0`) — ทั้งใน BE และ script
6. **แถวที่ soft-delete** — script ซ่อมด้วย (ทุกแถว) เพื่อไม่ให้ข้อมูลขัดกันเหลือค้าง
7. **Audit ของ script** — ไม่แตะ `updated_at`/`updated_by_*`/`doc_version` ถือเป็นการซ่อมข้อมูล
   ไม่ใช่การแก้ของผู้ใช้; ผู้ที่เปิดใบค้างไว้แล้วบันทึกก็ไม่ชน และ BE จะ normalize ให้อยู่ดี
8. **FE ตอน profile ยังโหลดไม่เสร็จ** (`defaultCurrencyId` undefined) — ช่องแก้ได้ตามเดิม
   (BE กันอยู่) ล็อกเมื่อรู้ค่าแล้ว · `defaultCurrencyId` เป็นของ BU ที่เลือกอยู่ (มาจาก profile ของ BU ปัจจุบัน)

## ลำดับ deploy

BE (helper + services) → รัน script บน dev (dry-run ให้ผู้ใช้ดูก่อน แล้ว apply) → FE
ไม่มี api_name ใหม่ จึงไม่ต้องเติม allowlist · ไม่มี migration ของ schema

## เหลือให้ builder ตัดสิน

- รูปแบบข้อความ hint / ตำแหน่ง tooltip ให้ตรง design system
- จะแยก PR ต่อโมดูล (procurement / accounting) หรือรวมใบเดียวต่อรีโป
- ชื่อคอลัมน์คู่ foreign ↔ base ที่แน่นอนของแต่ละตาราง (ดูจาก schema.prisma)
