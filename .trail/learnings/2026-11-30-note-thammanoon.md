---
title: "คนของแต่ละโมดูลบัญชีปิดงวดเองจากเมนูของโมดูล และห้ามปิดข้ามงวดรวมถึงข้ามปี"
author: Thammanoon
date: 2026-11-30
branch: feature/module-close-period
cost: { minutes: 39, tokens: 287378 }
id: l-89f02eb9
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-12-01-module-close-period-design.md
  - constant/module-list.ts
  - routes/router.tsx
  - components/accounting-period/close-period-history.tsx
  - components/accounting-period/close-period-panel.tsx
  - lib/accounting-period/period-sequence.ts
  - messages/en.json
  - messages/th.json
  - routes/accounting/documents/accounting-document-model.test.ts
  - routes/system-admin/accounting-period/accounting-period-page.tsx
---

## Decided
2026-12-01 ผู้ใช้สั่ง: ผู้ใช้ GL, AP, AR และ Asset ปิดงวดเองได้จากเมนู Close Period ของโมดูลตัวเอง ไม่ต้องเข้า System Admin และต้องปิดงวดถัดจากงวดที่ปิดล่าสุดเสมอ
ผู้ใช้ยืนยันให้บล็อกการข้ามปีด้วย: โมดูลย่อยปิดงวด 1 ของปีใหม่ได้เมื่องวด 12 ของปีก่อนปิดแล้ว ส่วน GL ต้องรองวด 13 ของปีก่อน ถ้าปีก่อนไม่มีในระบบไม่บล็อก ต้องแก้ backend ด้วย
เลือกแบบ A: เพิ่มเมนูต่อโมดูลและยังเก็บหน้า System Admin Accounting Period ไว้ (สร้างปี + ภาพรวม) ทั้งสองที่ใช้ panel เดียวกัน
หน้าแสดงการ์ด "งวดถัดไปที่ต้องปิด" ใบเดียว ตามด้วยประวัติ ปุ่ม Reopen มีเฉพาะงวดที่ปิดล่าสุด
2026-12-01 ตอนเพิ่มเมนู Close Period ใต้ GL/AP/AR/Asset เทสต์ทั้งชุดแดงหนึ่งตัวหลังแก้ไปแล้วหนึ่งไฟล์ เพราะรายการชื่อเมนูของ AP ถูกเขียนตายตัวไว้ในเทสต์สองที่

## Tried and ruled out
- การ์ดบน dashboard ของโมดูล: dashboard ทั้ง 4 ใช้ route เดียวกัน และวางตารางประวัติไม่ได้
- ย้ายออกจาก System Admin ทั้งหมด: ต้องย้ายปุ่มสร้างปี และจะไม่มีภาพรวม 4 โมดูลอีก

## Watch out
- ก่อนงานนี้ backend ตรวจลำดับเฉพาะงวด 2 ขึ้นไปของปีเดียวกัน จึงปิดงวด 1 ปีใหม่ได้ทั้งที่ปีก่อนยังเปิดอยู่
- แถวโมดูลที่ยังเปิดค้างใต้งวด GL ที่ปิดแล้ว (โมดูลที่ซื้อ license หลังปิด GL) ปิดไม่ได้อีก ให้ถือว่าผ่านในการตรวจลำดับ ไม่งั้น BU ติดตาย
- GET รายการงวดผูก license accounting.config.gl BU ที่มี AP แต่ไม่มี GL config จะโหลดหน้า AP ไม่ได้

In the code:
- spec: docs/superpowers/specs/2026-12-01-module-close-period-design.md
- BE: apps/micro-business/src/gl/gl-period/gl-period.service.ts (close, closeModule, reopen, reopenModule)
- FE: routes/system-admin/accounting-period/, constant/module-list.ts, routes/router.tsx
- แก้แค่เทสต์ navigation แล้วผ่าน `bun test:run constant/` แต่เทสต์อีกไฟล์อยู่นอก constant/ จึงไม่ถูกรันในขั้นตรวจของ task — ต้องรันทั้งชุดก่อนสรุป
- AR ก็ถูกนับในเทสต์ navigation ด้วย

- constant/accounting-navigation.test.ts (AP + AR leaf lists)
- routes/accounting/documents/accounting-document-model.test.ts (AP leaf list)
- constant/module-list.ts accountingModuleSections
