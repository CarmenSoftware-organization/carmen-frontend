---
title: "ทดสอบสแกนใบส่งของใน wizard GRN บนเครื่องด้วยการดักคำขอในแท็บ และการรับของตาม PO รับได้ทุกคลังไม่ดูสิทธิ์ผู้ใช้"
author: Thammanoon
date: 2026-12-02
branch: main
cost: { minutes: 6, tokens: 39863 }
id: l-8db0c5f5
scope: repo
status: active
replaces: l-1e832e62
src: agent
touches:
  - routes/procurement/goods-receive-note/from-po/use-grn-ocr-match.ts
  - routes/procurement/goods-receive-note/from-po/review-model.ts
---

## Decided
- 2026-12-02 ตรวจ wizard GRN จาก PO ในเบราว์เซอร์: gateway :4000 ในเครื่องไม่ได้ตั้ง OCR_MODE จึงตอบ GRN_OCR_NOT_CONFIGURED ทุกครั้ง แทนที่จะไปแก้ env ของ gateway ที่ใช้ร่วมกัน ให้ดัก window.fetch เฉพาะคำขอ ocr-match ในแท็บ แล้วตอบผลปลอมกลับ (ใช้ header เดิมไปอ่าน PO จริงเพื่อเอา po_detail_id) วิธีนี้ทดสอบการเทยอดฝั่ง FE และดู po_ids ที่ส่งได้ครบ
- ย่อหน้าต่าง Chrome ไม่ได้ (window maximize อยู่) จึงเปิดหน้าเดียวกันใน iframe same-origin กว้าง 390/1366px แทน media query ทำงานจริงและ login ติดเพราะ refresh token อยู่ใน localStorage
- remain_qty = ยอดคงเหลือค้างรับต่อคลัง (สั่ง − รับแล้ว ของแถวผูก PO↔PR) ผู้ใช้ยืนยัน 2026-12-02 หัวบรรทัดใน wizard ใช้ผลรวม remain_qty ของคลังที่ can_use
- การรับของตาม PO เป็นข้อยกเว้นของสิทธิ์รายคลัง (ผู้ใช้ตัดสิน 2026-12-02): คนรับต้องรับของที่ผู้ขายมาส่งได้ครบทุกคลังใน PO ไม่งั้นรับไม่หมด backend จึงตั้ง can_use ของคลังจาก "มีบันทึกคลังและคลังยังไม่ถูกลบ" ไม่ดู tb_location_user แล้ว (BE branch feature/grn-po-receive-all-locations) FE ไม่ต้องแก้เพราะทำตาม can_use ทุกจุด

## Tried and ruled out
- สงสัยว่าหน่วยหรือความหมายของ remain_qty ผิด: PO20260400008 Oishi สั่ง 5 แต่ wizard ขึ้นค้าง 2 สาเหตุจริงคือบรรทัดนี้แยกไปสองคลัง 3 + 2 และคลังที่ได้ 3 มี can_use=false เพราะผู้ใช้ไม่มีสิทธิ์ในคลังนั้น (กติกาเดิมก่อนเปลี่ยน) ข้อมูลไม่ได้ผิด
- จำกัดการรับของตาม PO เฉพาะคลังที่ผู้ใช้ถูก assign (commit c0b6d549f, 10 ก.ย.): ทำให้ของที่ผู้ขายส่งมาครั้งเดียวรับไม่ครบ ผู้ใช้สั่งยกเลิก

## Watch out
- ยอดค้างระดับบรรทัด (order_qty − received_qty) ยังรวมคลังที่ถูกลบหรือไม่มีบันทึกคลัง อย่าเอามาโชว์คู่กับยอดรายคลังใน wizard
- ข้อยกเว้นนี้ใช้กับรายการ PO สำหรับรับสินค้าเท่านั้น โมดูลอื่น (price list, SR, physical count) ยังดูสิทธิ์รายคลังตามเดิม
- ปุ่ม add PO ขึ้นเฉพาะเมื่อมี PO อื่นที่ใช้ได้และมีสินค้า+หน่วยเดียวกัน ข้อมูล T02 ตอนนี้ไม่มีเคสนี้ จึงยังไม่เคยลองกดจริง
- หลัง error "ยังไม่เปิดใช้การสแกน" dialog จะล็อก ต้องปิดแล้วเปิดใหม่

In the code:
- routes/procurement/goods-receive-note/from-po/use-grn-ocr-match.ts (FormData vendor_id, po_ids, file)
- routes/procurement/goods-receive-note/from-po/review-model.ts lineRemain (ผลรวม remain_qty ของคลังที่ can_use)
- carmen-turborepo-backend micro-business purchase-order.logic.ts buildPoForGrnLocations (remain = pr_detail_qty − received_qty) และ purchase-order.service.ts findAllForGrnByVendorId (location.can_use = มีคลังและยังไม่ถูกลบ ผ่าน findLiveLocationIds)
