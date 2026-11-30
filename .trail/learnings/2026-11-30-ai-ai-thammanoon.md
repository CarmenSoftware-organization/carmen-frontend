---
title: "สแกนใบส่งของด้วย AI เติมแค่จำนวนรับ ราคาใช้เตือน และ AI ไม่แบ่งจำนวนลงคลัง"
author: Thammanoon
date: 2026-11-30
branch: feature/grn-ocr-delivery-note
cost: { minutes: 20, tokens: 243402 }
id: l-b701c7fe
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-12-01-grn-ocr-delivery-note-design.md
  - routes/procurement/goods-receive-note/from-po/from-po-content.tsx
  - docs/superpowers/plans/2026-12-01-grn-ocr-delivery-note.md
---

## Decided
- 2026-12-01 ผู้ใช้ตัดสิน: OCR ใบส่งของใน wizard สร้าง GRN จาก PO ให้ AI เติม "จำนวนรับ" อย่างเดียว ราคา/ส่วนลดที่อ่านได้ใช้เทียบกับ PO แล้วเตือน ไม่เขียนทับราคา (ราคามาจาก PO ที่อนุมัติแล้ว)
- ขั้นสแกนอยู่หลังเลือกผู้ขาย ส่ง PO ค้างรับทั้งหมดของผู้ขายให้ AI จับคู่ (ผู้ใช้ไม่ต้องรู้ว่ามาจาก PO ไหน) แบบ sync
- เฟสแรกยังไม่คิด AI credit ถึงระบบ reserve/commit/release จะ merge แล้ว (ผู้ใช้สั่งข้าม)
- AI service ยังไม่มีจริง ทำ mock ใน gateway ก่อน; ไฟล์ใบส่งของต้องแนบกับ GRN ที่สร้าง
- 2026-12-01 ไฟล์ใบส่งของที่สแกนถูกอัปโหลดตั้งแต่ใน wizard (ก่อน GRN มี id) ตอนสร้าง GRN ให้ gateway ผูกไฟล์นั้นเป็น comment ระบบของใบ โดยส่ง fileToken เดิมเข้า RPC addAttachment ไม่ต้องอัปโหลดใหม่ และ micro-business ไม่ต้องรู้จักฟิลด์ใหม่ (gateway ตัดออกก่อนส่ง RPC create)
- ชื่อฟิลด์ใช้ ocr_scan_file_token ไม่ใช่ file_id เพราะ micro-file อ้างไฟล์ด้วย token

## Tried and ruled out
- ร่างสัญญา /ai/po_check เดิม: JSON ไม่ valid, ไม่มี id ผูกกลับ, ให้ AI แบ่งจำนวนลงคลัง (ใบส่งของไม่มีข้อมูลคลัง), ส่งรูปเป็น base64 ใน JSON (ชนเพดาน body ของ gateway) — แทนด้วยสัญญาใหม่แบบ multipart + po_lines แบน ผูกด้วย po_detail_id

## Watch out
- แนบไฟล์กับ GRN ฝั่ง FE ทำเองไม่ได้: สแกนเกิดก่อน GRN มี id และข้ามหน้าผ่าน sessionStorage ที่เก็บ File ไม่ได้ จึงให้ backend ผูก file_id ตอนสร้าง GRN
- AI ต้องคืน qty ในหน่วยสั่งซื้อของบรรทัด PO และห้ามตัดให้เท่ายอดค้าง ระบบเป็นคนเตือนเกินยอด

In the code:
- spec docs/superpowers/specs/2026-12-01-grn-ocr-delivery-note-design.md (branch feature/grn-ocr-delivery-note)
- wizard routes/procurement/goods-receive-note/from-po/from-po-content.tsx, mapPoDetailToItems ใน grn-item-table.tsx
- สัญญาสำหรับทีม AI: Google Doc "AI Service — สัญญา API สแกนใบส่งของจับคู่ PO (GRN) v0.2"
- ต้องตรวจว่า token เป็นไฟล์ของ BU เดียวกันก่อนผูก (กันผูกไฟล์ข้าม BU) และการผูกล้มต้องไม่ทำให้การสร้าง GRN ล้ม
- uploadFile ของ comment service ถูกคัดลอกไว้หลายที่ ไม่มี helper กลาง

- gateway: application/good-received-note-comments/good-received-note-comments.service.ts (uploadFile ~437, addAttachments ~236), common/helpers/tag-attachments-by-reference.ts
- comment เก็บ attachments เป็น JSON {originalName, fileToken, contentType} ใน tb_good_received_note_comment
- plan docs/superpowers/plans/2026-12-01-grn-ocr-delivery-note.md Task 3
