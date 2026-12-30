---
title: "wizard สร้าง GRN จาก PO: เลือก PO ก่อนสแกน และ FE แบ่งยอดข้าม PO เองตาม delivery date"
author: Thammanoon
date: 2026-12-02
branch: main
cost: { minutes: 4, tokens: 34813 }
id: l-c28da4de
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-12-02-grn-from-po-wizard-redesign-design.md
---

## Decided
2026-12-02 ผู้ใช้ตัดสิน: wizard GRN จาก PO เปลี่ยนเป็น ผู้ขาย → เลือก PO (แสดงแค่หัว PO) → หน้ารายการที่จัดกลุ่มตามสินค้า (สรุป → บรรทัด PO → คลัง) โดยปุ่ม AI scan อยู่ในหน้ารายการ ไม่บังคับใช้
สแกนส่งไปเฉพาะ PO ที่เลือก ทำครบทั้ง 3 ชั้น (FE, gateway, AI) แต่ลงมือ FE ก่อน
เมื่อสินค้าเดียวกันมาจากหลาย PO ให้ FE รวมยอดที่ AI อ่านได้ต่อสินค้า แล้วเทใหม่ลง PO ที่ delivery date เก่าสุดก่อน (วันเท่ากันดู order_date แล้ว po_no) ยอดที่เกินทุกบรรทัดลงบรรทัดสุดท้าย ไม่ต้องรอให้ AI ทำกติกานี้

## Tried and ruled out
- เชื่อผลแบ่งราย po_detail ของ AI อย่างเดียว: ยังไม่มีใครรับปากว่าฝั่ง AI จะทำกติกา delivery date ถ้าไม่ทำ ผลจะผิดแบบไม่มีใครรู้
- สแกนก่อนแล้วอ่านเลข PO จากเอกสาร: ใบส่งของบางประเภท (ของสด/ตลาด) ไม่มีเลข PO
- หน้ารายการจัดกลุ่มตาม PO: ผู้ใช้ต้องบวกยอดข้ามใบเองเพื่อเทียบกับเอกสาร

## Watch out
FE จะเทใหม่ทับการจับคู่ราย PO ของ AI แม้ใบส่งของจะระบุเลข PO ต่อบรรทัดมาเอง ส่วนป้าย match/ราคายังอ่านจากผล AI รายบรรทัดเหมือนเดิม

In the code: docs/superpowers/specs/2026-12-02-grn-from-po-wizard-redesign-design.md · routes/procurement/goods-receive-note/from-po/ · gateway ocr-match.service.ts (เพิ่ม po_ids, delivery_date/po_date ใน OcrPoLine)
