---
title: "เอกสารเทียบ FRD ทรัพย์สิน: ฉบับแชร์ใน Claude Doc เป็นต้นฉบับ ไฟล์ใน repo ตามทีหลัง"
author: Thammanoon
date: 2026-12-16
branch: feature/asset-frd-gap-analysis
cost: { minutes: 27, tokens: 231931 }
id: l-15b77766
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md
  - routes/accounting/asset/asset-register-model.ts
  - routes/accounting/asset/asset-register-detail.route.tsx
---

## Decided
2026-12-16 dropdown "ข้อเสนอ" ในฉบับแชร์ (Claude Doc) ถูกแก้หลังเขียน md หลายแถวเปลี่ยนเป็น "ตาม FRD" ผู้ใช้สั่งให้แก้ md ใน repo ให้ตรงกับ Doc ไม่ใช่ย้อน Doc กลับ จึงถือว่า Doc เป็นต้นฉบับ md เป็นสำเนา
2026-12-16 ผู้ใช้เลือกให้หมวดทรัพย์สินกำหนดวิธีติดตาม (`tracking_mode`)
- unit: post ใบ Register แล้วแตกเป็นทรัพย์สินทีละชิ้นแบบที่ทำอยู่ ใช้กับของที่มี serial/QR/ผู้ถือครอง เช่น คอมพิวเตอร์ รถ แอร์
- lot: post แล้วได้ทรัพย์สิน 1 แถวที่มี quantity + remain_qty ค่าเสื่อมคิดทั้งล็อต จำหน่ายบางส่วนตัดทุนและค่าเสื่อมสะสมตามสัดส่วน ใช้กับของจำนวนมากที่แยกตัวไม่ได้ เช่น ช้อน จาน แก้ว ผ้า
เหตุผล: ช้อน 1000 คันแตกเป็น 1000 แถว DB รับได้ แต่ list/หน้า Run เต็มไปด้วยแถวหน้าตาเดียวกัน จำหน่าย 37 คันต้องติ๊กทีละแถว ติด QR หรือนับทีละคันไม่ได้ และ void ใบไม่ได้ทันทีที่มีชิ้นเดียวขยับ
2026-12-16 ผู้ใช้ตัดสินวิธีคิดค่าเสื่อม (ตอบข้อค้างใน FRD ทรัพย์สิน)
- คิดอัตรารายวัน แต่ลงบัญชีรวมเป็นรายเดือน: ค่าเสื่อมของงวด = อัตรารายวัน × จำนวนวันของงวด เดือนแรกนับจากวันเริ่มคิด — Depreciation Run ยังลงรายงวด GL เหมือนเดิม
- ขายกลางเดือน: ค่าเสื่อมสะสม ณ วันขาย = ค่าเสื่อมสะสมต้นเดือน + อัตรารายวัน × จำนวนวันตั้งแต่ต้นเดือนถึงวันขาย (ผู้ใช้พูดว่า "NBV ต้นเดือน + ค่าเสื่อม" แต่หมายถึงค่าเสื่อมสะสม; NBV ณ วันขาย = NBV ต้นเดือน − ส่วนนั้น)
2026-12-16 ผู้ใช้สั่งเปลี่ยนอายุทรัพย์สินจากเดือนเป็นปี (ตาม FRD) จำนวนเต็มเท่านั้น ทั้งที่หมวดและใบ Register อัตราค่าเสื่อมรายวัน = (ทุน − ซาก) ÷ (ปี × 365) ต่อจากการตัดสินค่าเสื่อมรายวันรวมรายเดือน ตอนนี้บันทึกเป็นการตัดสินใจในเอกสารเท่านั้น ยังไม่แก้โค้ด
2026-12-16 ผู้ใช้ตัดสินวันที่ของทรัพย์สิน
- Input Date = วันบันทึกเข้าระบบ (`doc_date` ของใบ Register)
- Acquire Date = วันได้มา และเป็นวันเริ่มคิดค่าเสื่อมรายวัน รวม `depreciation_start_date` เข้าไป ไม่มีวันเริ่มคิดแยกอีกช่อง
- เงื่อนไข Acquire ≤ Input (ตาม FRD ไม่กลับด้าน): บันทึกทีหลังได้ ค่าเสื่อมคิดย้อนจาก Acquire Date
- Invoice Date เก็บเป็นข้อมูลอ้างอิง ไม่มีผลกับการคำนวณ
2026-12-16 ผู้ใช้กำหนดสูตรค่าเสื่อมรายวัน แทนสูตร (ทุน − ซาก) ÷ (ปี × 365) ที่บันทึกไว้ก่อนหน้าใน session เดียวกัน
- อัตรารายวัน = (NBV สิ้นเดือนก่อนหน้า − ซาก) ÷ วันคงเหลือของอายุ คิดใหม่ทุกเดือน
- ค่าเสื่อมของงวด = อัตรารายวัน × จำนวนวันของงวด; เดือนแรกนับจาก Acquire Date และใช้ NBV = ทุน
- ผลพลอยได้: เดือนสุดท้ายลงตัวครบทุน − ซากเอง ไม่ต้องมีกฎ "เดือนสุดท้ายรับยอดที่เหลือ"
2026-12-16 ผู้ใช้สั่ง "ปรับ asset life เป็นเดือนได้" กลับคำตัดสินก่อนหน้าใน session เดียวกันที่ให้เก็บอายุเป็นปีจำนวนเต็มตาม FRD
- อายุเก็บเป็นเดือนแบบที่โค้ดทำอยู่ (`useful_life_months`) ไม่บังคับลงตัวปี UI กรอก/แสดงเป็นปี + เดือนได้
- วันครบอายุ = Acquire Date + จำนวนเดือน ใช้เป็นปลายทางของ "วันคงเหลือ" ในสูตรค่าเสื่อมรายวัน
- ไม่ต้อง migrate ข้อมูลเดิม และอายุอย่าง 30 เดือนใช้ได้ตรง ๆ
2026-12-16 ผู้ใช้สั่ง "ให้ใช้ได้แค่ ปี ไม่ต้องใช้เดือนแล้ว" — คำตัดสินสุดท้ายของเรื่องอายุใน session นี้ (ก่อนหน้านี้กลับไปกลับมา: ปีจำนวนเต็ม → เดือนได้ → ปีอย่างเดียว) ถ้าเจอส่วนก่อนหน้าใน learning นี้ที่บอกว่าเก็บเป็นเดือน ให้ถือส่วนนี้แทน
- อายุเก็บเป็นปีจำนวนเต็มอย่างเดียว ทั้งที่หมวดและใบ Register แทน `useful_life_months`
- วันครบอายุ = Acquire Date + จำนวนปี ใช้เป็นปลายทางของ "วันคงเหลือ" ในสูตรค่าเสื่อมรายวัน
2026-12-16 ผู้ใช้ตัดสิน: ทรัพย์สินที่อายุเป็นเดือนไม่ลงตัวปี (เช่น 30 เดือน) ในข้อมูลเดิมหรือยอดยกมาจาก Carmen4 ถือว่าเป็น error ต้องปรับให้อยู่ในรูปปีเท่านั้น ระบบไม่ปัดหรือแปลงให้เอง ค่าที่หาร 12 ลงตัวแปลงเป็นปีได้ตรง ๆ
2026-12-16 ผู้ใช้ตัดสิน: รหัสบัญชี 3 ขา (Asset Cost, Accumulated Depreciation, Depreciation Expense) สืบทอดจาก Asset Category แบบ read-only แก้ที่ทรัพย์สินไม่ได้ ส่วน Cost Center และ Dimension ตั้งแยกอิสระในแต่ละขา เช่น Asset Cost กับ Accum. Depre ลง CC GEN ส่วน Depreciation Expense ลง CC ของแผนกเจ้าของ (601 Engineering, 503 IT)
2026-12-16 ผู้ใช้กำหนด Asset Transfer: ปุ่ม Transfer แยกเฉพาะ (ไม่ใช่แก้ฟิลด์ในฟอร์มตรง ๆ) บันทึกประวัติการเปลี่ยน Department, Location และ Holder (ผู้ถือครอง) พร้อมเหตุผลการโอนย้าย และอัปเดต Last Transfer Date บนแถบสรุปส่วนหัวทันที จุดประสงค์คือค้นหาและตรวจนับได้ว่าพนักงานคนใดถือครองชิ้นใด

## Watch out
- Doc ไม่บอกว่าใครแก้ dropdown และไม่มีคอมเมนต์ ยังไม่ชัดว่า "ตาม FRD" เป็นการตัดสินใจจริงหรือร่าง ถ้าเป็นการตัดสินใจ learning เดิม "ให้ปรับ FRD เข้าโครงที่มีอยู่" ต้องถูกแทน
- 4 แถวมีหมายเหตุขัดกับข้อเสนอ (หน่วยของทรัพย์สิน, Disposal ขอบเขตใบ, Group ผูกกับอะไร, Copy หลายรหัส) เพราะแก้แค่ dropdown ให้แก้ที่ Doc ก่อนแล้วค่อยตาม md
- ก่อนแก้ md ให้อ่าน Doc ใหม่ (ดู rev) แล้วเทียบทีละแถว

In the code:
- md: docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md (ตรงกับ Doc rev 23)
- Doc: https://claude.ai/artifact/KafcX931kFzY7yePgP27cZ
- ยังไม่ได้ทำโค้ด: ตอนนี้ระบบแตกรายชิ้นเสมอ (`quantity` สูงสุด 9999) และ `tb_asset` ไม่มี quantity
- คำถามค้าง: ล็อตโอนย้ายบางส่วนได้ไหม (ต้องแยกแถว), ปัดเศษตอนจำหน่ายบางส่วน, ของมูลค่าต่ำควรเป็น Operating Equipment (base stock) แทนทรัพย์สินถาวรหรือไม่ — นโยบายบัญชี ถามลูกค้า/ฝ่ายบัญชี

- backend: apps/micro-business/src/asset/asset-register/asset-register.posting.ts `createUnits`, asset.running-code.ts `buildAssetNos`, asset-register.logic.ts `MAX_REGISTER_QUANTITY`
- schema: packages/prisma-shared-schema-tenant/prisma/schema.prisma `tb_asset_category`, `tb_asset`
- doc: docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md แถว "หน่วยของทรัพย์สิน" · Claude Doc rev 25
- ยังไม่ได้แก้โค้ด: `monthAmount` คิด (ทุน − ซาก) / อายุเดือน เต็มเดือน และ `chargeMonths` นับเต็มเดือนจากเดือนของวันเริ่ม
- ข้อค้าง: แปลงอายุเดือนเป็นวันแบบไหน + ปีอธิกสุรทิน, วันขายนับด้วยไหม, ใช้กับ declining balance ไหม, ค่าเสื่อมส่วนกลางเดือนลงใน JV ใบ Disposal หรือ Run ของเดือนนั้น

- backend apps/micro-business/src/asset/asset-depreciation/asset-depreciation.logic.ts `monthAmount`, `chargeMonths`, `chargeForRun`
- doc docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md แถว "วิธีคิดค่าเสื่อม" · Claude Doc rev 32
- ข้อมูลเดิมเก็บ `useful_life_months` (หมวด ใบ Register และ `tb_asset`) ต้อง migrate; ค่าที่ไม่ลงตัวปี (เช่น 30 เดือน) และยอดยกมาจาก Carmen4 ยังไม่ตัดสินวิธีแปลง
- ยังค้าง: วันที่ 29 ก.พ. คิดค่าเสื่อมไหม, ใบ Register แก้อายุทับหมวดได้ไหม

- schema `useful_life_months` ใน tb_asset_category / tb_asset_register / tb_asset
- FE routes/accounting/asset/asset-register-model.ts `lifeParts` (แสดงปี+เดือนอยู่แล้ว), routes/config/asset-category/
- doc แถว "อายุใช้งาน" · Claude Doc rev 37
- ยังไม่แก้โค้ด: ตอนนี้ `tb_asset.acquisition_date` คัดลอกจาก `doc_date` และ `depreciation_start_date` เป็นช่องแยก (null = ใช้วันได้มา) — ต้องย้ายความหมายและ migrate ใบที่มีอยู่
- การคิดย้อนหลัง (Acquire อยู่งวดก่อนหน้า) ใช้กลไก catch-up ของ `chargeForRun` ที่มีอยู่ได้ แต่ต้องคิดเป็นรายวัน

- backend asset-register.posting.ts `createUnits` (acquisition_date: register.doc_date), asset-depreciation.logic.ts `chargeMonths`
- doc แถว "วันที่" · Claude Doc rev 39
- "วันคงเหลือนับตามปฏิทินจริงถึง Acquire Date + ปี (รวม 29 ก.พ.)" เป็นการตีความของ Claude ยังไม่ได้ยืนยันกับผู้ใช้
- ปัดเศษอัตรารายวันหรือปัดที่ยอดรายเดือน ยังไม่ตัดสิน (โค้ดเดิมปัด 2 หลักต่อเดือนด้วย `round2`)
- ขายกลางเดือนใช้อัตรารายวันของเดือนนั้น (จาก NBV สิ้นเดือนก่อน) × จำนวนวันถึงวันขาย

- backend asset-depreciation.logic.ts `monthAmount` (ตอนนี้ (cost − salvage)/life ต่อเดือน)
- doc แถว "วิธีคิดค่าเสื่อม" · Claude Doc rev 41
- "ปรับเป็นเดือนได้" Claude ตีความว่าเก็บเป็นเดือน ไม่ใช่ "ปี + เดือนแยกสองช่อง" — UI ใช้ `lifeParts` แสดงปี+เดือนอยู่แล้ว
- ยังค้าง: ใบ Register แก้อายุทับหมวดได้ไหม

- FE routes/accounting/asset/asset-register-model.ts `lifeParts`; BE schema `useful_life_months`
- doc แถว "อายุใช้งาน" · Claude Doc rev 46
- ต้อง migrate ข้อมูลเดิมที่เก็บเป็นเดือน; ค่าที่ไม่ลงตัวปี (เช่น 30 เดือน) และยอดยกมาจาก Carmen4 ยังไม่ตัดสินวิธีแปลง

- schema `useful_life_months` ใน tb_asset_category / tb_asset_register / tb_asset; FE `lifeParts`
- doc แถว "อายุใช้งาน" · Claude Doc rev 50
- ตอน migrate `useful_life_months` → ปี ต้องมีทางให้ผู้ใช้เห็นรายการที่ไม่ลงตัวและแก้ได้ และต้องตัดสินว่าระหว่างที่ยังไม่แก้ Depreciation Run ข้ามหรือบล็อกชิ้นนั้น (ยังไม่ตัดสิน — ข้อเสนอของ Claude)
- ต้องนับก่อน migrate ว่าบน dev/UAT/prod มีค่าที่ไม่ลงตัวกี่แถว

- doc แถว "อายุใช้งาน" · Claude Doc rev 52
- ตอนนี้ใบ Register มี dimension ชุดเดียว (`tb_asset_register_dimension`, `tb_asset_dimension`) และ JV ค่าเสื่อมรวมยอดต่อหมวด (`buildDepreciationJvLines`) — ต้องแยกบรรทัด JV ตาม CC/dimension ของขา expense ด้วย ไม่งั้นแยก CC ไม่ได้
- ยังไม่ตัดสินว่า CC/dimension ต่อขาตั้งที่ใบ Register (ทุกชิ้นเหมือนกัน) หรือต่อชิ้น และโอนย้ายแผนกต้องเปลี่ยน CC ขา expense ตามไหม

- backend asset-depreciation.logic.ts `buildDepreciationJvLines`, asset-register.posting.ts `buildRegisterJvLines`; schema tb_asset_category (asset_account_id, accum_dep_account_id, dep_expense_account_id)
- doc แถว "บัญชี 3 ตัว" · Claude Doc rev 64
- ตอนนี้ยังไม่มีช่อง Holder และไม่มีตารางประวัติโอนย้าย
- ขัดกับคำตัดสินก่อนหน้า (CC/Dimension ต่อขาตั้งระดับใบ Register ทุกชิ้นเหมือนกัน) ถ้า Transfer ทำทีละชิ้น — ยังไม่ตัดสิน เป็นคำถามค้างใน Doc
- ยังค้าง: CC ขา expense เปลี่ยนตามแผนกใหม่ไหม, ต้องผ่าน workflow ไหม, Holder มาจากผู้ใช้ในระบบหรือพิมพ์เอง

- FE หน้าทรัพย์สิน routes/accounting/asset/asset-register-detail.route.tsx (`RegisterForm`) — ปุ่ม Transfer และแถบสรุปส่วนหัวจะอยู่ที่นี่
- doc docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md แถว "โอนย้าย (Transfer)" · Claude Doc rev 69

## Tried and ruled out
- เปลี่ยนทุกอย่างเป็นล็อตตาม FRD (ชิ้นมี serial = ล็อตจำนวน 1): ต้องรื้อ posting, depreciation run, void และข้อมูลที่มีอยู่ โดยไม่ได้อะไรเพิ่มจากการแยกตามหมวด
- คงแตกรายชิ้นอย่างเดียว: ใช้กับของจำนวนมากไม่ได้ในทางปฏิบัติ
- คงแบบปัจจุบัน (เต็มเดือนเท่ากันทุกเดือน ไม่ pro-rata): ขายกลางเดือนแล้วได้ NBV ไม่ตรงวันขาย
- ปีมีทศนิยม (เช่น 2.5 ปี): ผู้ใช้เลือกจำนวนเต็มตาม FRD
- คงเก็บเป็นเดือนแล้วให้ UI แสดงเป็นปี (ข้อเสนอเดิม): ผู้ใช้เปลี่ยนเป็นเก็บเป็นปีจริง
- คงวันเริ่มคิดค่าเสื่อมเป็นช่องที่สามแยกจาก Acquire Date: ผู้ใช้เลือกรวมเป็นช่องเดียว
- อัตราคงที่ (ทุน − ซาก) ÷ (ปี × 365): ผู้ใช้เปลี่ยนเป็นคิดใหม่จาก NBV ทุกเดือน
- ปีจำนวนเต็มตาม FRD: ยกเลิก เพราะผู้ใช้ต้องการระบุเป็นเดือนได้ (ถ้าอ่านเจอ learning ส่วนก่อนหน้าที่บอกปีจำนวนเต็ม ให้ถือส่วนนี้แทน)
- ปัดเป็นปีอัตโนมัติ (เช่น 30 → 2 หรือ 3 ปี): ไม่ทำ เพราะเปลี่ยนค่าเสื่อมโดยผู้ใช้ไม่รู้
- บัญชีเก็บที่ทรัพย์สินแก้ได้ตาม FRD: ไม่เอา บัญชีมาจากหมวดเท่านั้น
- dimension ชุดเดียวต่อใบแบบปัจจุบัน: ไม่พอ เพราะค่าเสื่อมต้องลงแผนกเจ้าของขณะที่ทุนลง GEN
