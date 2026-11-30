---
title: "งวดบัญชีของ AP, AR และ Asset ใช้ปฏิทินงวดชุดเดียวกับ GL แต่ปิดงวดแยกกันต่อโมดูล และย้ายหน้าไป System Admin ชื่อ Accounting Period"
author: Thammanoon
date: 2026-11-30
branch: main
cost: { minutes: 2, tokens: 87064 }
id: l-811c6444
scope: repo
status: active
src: agent
touches:
  - routes/config/gl-period/gl-period-page.tsx
  - constant/module-list.ts
  - routes/router.tsx
---

## Decided
2026-11-30 ผู้ใช้สั่งย้ายหน้า GL Period ไปอยู่ใต้ System Admin เปลี่ยนชื่อเป็น Accounting Period มี 4 ส่วน GL / AP / AR / Asset และเลือกทำครบทั้ง backend และ frontend
ข้อมูลงวดใช้ปฏิทินเดียว (ปีบัญชี + งวด 1–13 จากตารางงวด GL) แต่ละโมดูลมีสถานะปิดงวดของตัวเอง ปิดได้อิสระ (แบบ Carmen4)
ลำดับการปิดระหว่างโมดูลกับ GL ยังรอผู้ใช้ตัดสิน (ข้อเสนอ: sub-ledger ปิดก่อน GL)

## Tried and ruled out
- ทำแค่ FE แล้วให้แท็บ AP/AR/Asset เป็นตัวรอ: ผู้ใช้ไม่เลือก ต้องการของใช้ได้จริง
- ย้ายและเปลี่ยนชื่ออย่างเดียว: ผู้ใช้ไม่เลือก
- ให้แต่ละโมดูลมีปฏิทินงวดของตัวเองทั้งชุด: ผู้ใช้เลือกปฏิทินเดียวแทน

## Watch out
- ตอนนี้ AP Invoice/Payment และ AR Invoice/Receipt ตรวจสถานะงวด GL ตอน post/void ถ้าเพิ่มสถานะ AP/AR ต้องแก้จุดตรวจทั้ง 4 ที่
- โมดูล Asset ยังไม่มีเอกสาร สถานะ Asset จึงยังไม่มีอะไรให้บล็อก

In the code:
- FE: routes/config/gl-period/gl-period-page.tsx, constant/module-list.ts (glPeriod), routes/router.tsx
- BE: packages/prisma-shared-schema-tenant/prisma/schema.prisma (tb_gl_period, enum_gl_period_status), apps/micro-business/src/gl/gl-period/gl-period.service.ts, apps/micro-business/src/{ap,ar}/*/*.posting.ts
