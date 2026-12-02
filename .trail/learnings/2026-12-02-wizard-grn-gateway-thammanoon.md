---
title: "ทดสอบสแกนใบส่งของใน wizard GRN บนเครื่องได้ด้วยการดักคำขอในแท็บ เพราะ gateway ในเครื่องปิดสแกนไว้"
author: Thammanoon
date: 2026-12-02
branch: feature/grn-wizard-po-first
cost: { minutes: 37, tokens: 439761 }
id: l-1e832e62
scope: repo
status: active
src: agent
touches:
  - messages/en.json
  - messages/th.json
  - routes/procurement/goods-receive-note/from-po/apply-ocr-result.ts
  - routes/procurement/goods-receive-note/from-po/from-po-content.tsx
  - routes/procurement/goods-receive-note/from-po/review-model.ts
  - routes/procurement/goods-receive-note/from-po/step-review-items.tsx
  - routes/procurement/goods-receive-note/from-po/step-select-po.tsx
  - routes/procurement/goods-receive-note/from-po/add-po-line-dialog.tsx
  - routes/procurement/goods-receive-note/grn-po-select-list.tsx
  - routes/procurement/goods-receive-note/from-po/scan-delivery-note-dialog.tsx
---

## Decided
- 2026-12-02 ตรวจ wizard GRN จาก PO ในเบราว์เซอร์: gateway :4000 ในเครื่องไม่ได้ตั้ง OCR_MODE จึงตอบ GRN_OCR_NOT_CONFIGURED ทุกครั้ง แทนที่จะไปแก้ env ของ gateway ที่ใช้ร่วมกัน ให้ดัก window.fetch เฉพาะคำขอ ocr-match ในแท็บ แล้วตอบผลปลอมกลับ (ใช้ header เดิมไปอ่าน PO จริงเพื่อเอา po_detail_id) วิธีนี้ทดสอบการเทยอดฝั่ง FE และดู po_ids ที่ส่งได้ครบ
- ย่อหน้าต่าง Chrome ไม่ได้ (window maximize อยู่) จึงเปิดหน้าเดียวกันใน iframe same-origin กว้าง 390/1366px แทน media query ทำงานจริงและ login ติดเพราะ refresh token อยู่ใน localStorage

## Watch out
- ข้อมูล T02: PO20260400008 สินค้า Oishi หัวบรรทัดค้าง 5 (order_qty − received_qty) แต่ remain_qty ของคลังค้าง 2 และฟอร์ม GRN ขึ้น Order 2 ยืนยันว่าหน่วย/ความหมายของ remain_qty ยังไม่ชัด ต้องถามเจ้าของ backend
- ปุ่ม add PO ขึ้นเฉพาะเมื่อมี PO อื่นที่ใช้ได้และมีสินค้า+หน่วยเดียวกัน ข้อมูล T02 ตอนนี้ไม่มีเคสนี้ จึงยังไม่เคยลองกดจริง
- หลัง error "ยังไม่เปิดใช้การสแกน" dialog จะล็อก ต้องปิดแล้วเปิดใหม่

In the code:
- routes/procurement/goods-receive-note/from-po/use-grn-ocr-match.ts (FormData vendor_id, po_ids, file)
- routes/procurement/goods-receive-note/from-po/step-review-items.tsx (หัวบรรทัดใช้ order_qty − received_qty) vs review-model.ts lineRemain (ผลรวม remain_qty ของคลัง)
