---
title: "ผู้รับของเซ็นบนมือถือของ store keeper ตอนจ่าย SR ได้หลายคน โดยเปิดบังคับทีละขั้นใน workflow"
author: Thammanoon
date: 2026-12-28
branch: feature/sr-receiver-signature
cost: { minutes: 6, tokens: 73376 }
id: l-ddd517be
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-12-28-sr-receiver-signature-design.md
  - types/goods-receive-note.ts
---

## Decided
2026-12-28 ผู้ใช้เลือก (design อนุมัติแล้ว ยังไม่มีโค้ด):
- store keeper ยื่นมือถือให้ผู้รับเซ็นและใส่ชื่อในหน้าจ่ายของเดิม ไม่ใช่ส่งแจ้งเตือนให้ผู้รับไปเซ็นเอง จึงไม่มีสถานะรอเซ็น และสต๊อกยังตัดพร้อมปิดใบ
- บังคับด้วยสวิตช์ต่อขั้นใน workflow โดย backend เป็นคนตรวจ เริ่มต้นเป็นปิด
- ทำบนเว็บก่อน แล้วขยายไป Flutter ส่วนแอป Expo ไม่พัฒนาต่อแล้ว
- เซ็นได้มากกว่า 1 คนทั้ง SR และ GRN โดย GRN เป็นงานถัดไป

In the code: docs/superpowers/specs/2026-12-28-sr-receiver-signature-design.md

## Tried and ruled out
- บังคับทุก BU ทันที: Flutter ใช้ API จ่ายของตัวเดียวกันและยังไม่มีช่องเซ็น จะจ่ายของไม่ได้
- บังคับแค่หน้าเว็บ: จ่ายผ่าน Flutter จะข้ามลายเซ็นได้
- SR เซ็นคนเดียวและหลายคนเฉพาะ GRN: ผู้ใช้เลือกให้ทั้งสองเอกสารใช้แบบเดียวกัน

## Watch out
- ลายเซ็นใน GRN มีแค่โครงฝั่ง backend ยังไม่มีหน้าจอไหนเขียนหรือแสดง และ type ฝั่งเว็บใช้ชื่อไม่ตรงกับ API
- ถ้าขั้นจ่ายของไม่ใช่ขั้นสุดท้าย ระบบเช็กและตัดสต๊อกที่ขั้นสุดท้าย ผู้รับอาจเซ็นไปแล้วแต่ใบมาติดของไม่พอทีหลัง
- เส้นทางอนุมัติ SR ของ my-pending ไม่รับ body จึงใช้จ่ายของไม่ได้

In the code: GRN คืน `signature_url` แต่ `types/goods-receive-note.ts` ประกาศ `signature_image_url`
