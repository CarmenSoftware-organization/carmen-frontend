---
title: "ปิดงวดบัญชี: AP, AR และ Asset ใช้ปฏิทินงวดเดียวกับ GL แต่ปิดแยกกันต่อโมดูล ต้องปิดโมดูลย่อยก่อน GL และบล็อกแค่ post/void"
author: Thammanoon
date: 2026-11-30
branch: main
cost: { minutes: 8, tokens: 57258 }
id: l-64ab350e
scope: repo
status: active
replaces: l-811c6444
src: agent
touches:
  - docs/superpowers/specs/2026-11-30-accounting-period-design.md
  - routes/config/gl-period/gl-period-page.tsx
  - constant/module-list.ts
  - routes/router.tsx
---

## Decided
2026-11-30 ผู้ใช้สั่งย้ายหน้า GL Period ไปอยู่ใน System Admin ชื่อ Accounting Period มีแท็บ GL / AP / AR / Asset ทำครบทั้ง backend และ frontend
- ใช้ปฏิทินงวดชุดเดียวของ GL แต่ละโมดูลเก็บสถานะ open/closed ในตารางลูก (งวด × โมดูล) เฉพาะงวด 1–12
- ลำดับแบบ Carmen4: GL ปิดงวดได้เมื่อโมดูลที่ BU มี license ปิดครบแล้ว เอกสาร AP/AR จะ post/void ได้ต่อเมื่อทั้งงวดของโมดูลตัวเองและงวด GL เปิดอยู่
- reopen GL ไม่เปิดงวดของโมดูลตาม ต้องไป reopen โมดูลเอง
- งวดของโมดูลที่ปิดแล้วบล็อกเฉพาะ post และ void ส่วนการสร้าง แก้ และอนุมัติเอกสารยังทำได้
- โมดูลที่ BU ไม่มี license ไม่ต้องรอตอนปิด GL

## Tried and ruled out
- ทำ FE อย่างเดียวโดยแท็บ AP/AR/Asset เป็นหน้ารอ หรือแค่ย้ายหน้าแล้วเปลี่ยนชื่อ: ผู้ใช้ต้องการให้ใช้งานได้จริง
- ให้แต่ละโมดูลมีปฏิทินงวดของตัวเอง: ผู้ใช้เลือกใช้ปฏิทินเดียว
- ให้แต่ละโมดูลปิดได้อิสระ: เอกสาร AP จะลง JV ในงวด GL ที่ปิดแล้วได้
- เพิ่มคอลัมน์สถานะลงในตารางงวด GL โดยตรง: ผู้ใช้เลือกตารางลูก เพราะเพิ่มโมดูลภายหลังได้โดยไม่ต้องแก้ schema
- เก็บสถานะใน JSON: ทำ index ไม่ได้ และตรวจชนิดข้อมูลไม่ได้
- ให้ reopen GL เปิดโมดูลตามไปด้วย: เปิดกว้างเกินความจำเป็น
- บล็อกทุกการแก้ไขเอกสารในงวดที่ปิด: ผู้ใช้ให้บล็อกแค่ post และ void ตามพฤติกรรมของ GL ในปัจจุบัน
- บังคับให้ปิดทุกโมดูลเสมอ: BU ที่ไม่มี Asset จะต้องกดปิดงวดเปล่าทุกเดือน

## Watch out
- posting ของ AP/AR ทั้ง 4 ไฟล์มี helper ตรวจงวดเป็นของตัวเอง ต้องแทนทุกไฟล์ทั้งจุด post และ void
- micro-business ไม่รู้ว่า BU มี license อะไร gateway ต้องส่งรายชื่อโมดูลที่มี license ไปตอนปิด GL
- ตอนนี้ทุก role มีสิทธิ์ของ accounting.config.ap/ar/asset เป็นค่าว่าง และมีแค่ action view ต้องเพิ่ม close/reopen แล้วรัน seed

In the code:
- spec: docs/superpowers/specs/2026-11-30-accounting-period-design.md
- FE: routes/config/gl-period/gl-period-page.tsx → routes/system-admin/accounting-period/, constant/module-list.ts, routes/router.tsx
- BE: tb_gl_period + tb_gl_period_module ใหม่, apps/micro-business/src/gl/gl-period/gl-period.service.ts, apps/micro-business/src/{ap,ar}/*/*.posting.ts, packages/prisma-shared-schema-backstage/prisma/seed.permission.data.ts
