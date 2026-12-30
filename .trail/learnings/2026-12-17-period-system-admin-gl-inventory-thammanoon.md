---
title: "หน้า Period ของ System Admin รวมงวดบัญชีกับงวดสต๊อกเป็นแท็บ แค่ระดับหน้าจอ และเข้าได้ด้วยสิทธิ์ GL หรือสิทธิ์ Inventory"
author: Thammanoon
date: 2026-12-17
branch: feature/accounting-period-inventory-tab
cost: { minutes: 22, tokens: 155259 }
id: l-a35e6638
scope: repo
status: active
replaces: l-6e6b024d
src: agent
touches:
  - messages/en.json
  - messages/th.json
  - components/ui/type-ladder.test.ts
  - constant/module-list.ts
  - routes/system-admin/landing-types.ts
  - routes/system-admin/landing-visuals.tsx
  - hooks/use-accounting-master.ts
  - routes/router.tsx
---

## Decided
2026-12-17 ผู้ใช้เลือก:
- รวม Inventory Period เข้าหน้างวดของ System Admin เป็นแท็บ Inventory เฉพาะระดับหน้าจอ งวดสต๊อกยังใช้ปฏิทินของตัวเองและปิดผ่าน Period End ของ Inventory Management FE อย่างเดียว
- แท็บ Inventory ใช้กระดานหลายปีแบบเดิม ไม่ใช้ปุ่มเลือกปีของ GL (งวดเปิด 12 งวดคร่อมสองปี)
- รายการเมนูของหน้านี้ผูกได้หลายชุดแบบ "ชุดใดชุดหนึ่ง" (GL หรือ Inventory) แต่ละชุดต้องผ่านทั้ง license และ permission
- เปลี่ยนชื่อหน้าจาก Accounting Period เป็น Period (ไทย "งวด") ทั้งชื่อที่แสดง URL และโฟลเดอร์ เพราะไม่ได้มีแค่งวดบัญชีแล้ว

## Tried and ruled out
- รวมระดับข้อมูล (Inventory เป็นโมดูลในปฏิทิน GL ที่ต้องปิดก่อน GL): วันตัดรอบ (start_day) ไม่ตรงกับเดือนของ GL ต้องย้ายข้อมูลและแก้ BE
- วางสถานะสต๊อกเป็นคอลัมน์ในตารางงวด GL: แถวของสองปฏิทินเทียบกันไม่ได้
- ใช้ปุ่มเลือกปีร่วมกับ GL: ต้องสลับปีไปมาเพื่อดูงวดที่เปิดอยู่
- ยอมให้คนที่มีแค่สิทธิ์ Inventory เข้าไม่ได้: BU ที่ไม่ได้ซื้อ GL จะดูงวดสต๊อกไม่ได้เลย license ไม่มี admin bypass
- คงเมนู Inventory Period ไว้คู่กัน: หน้าซ้ำสองที่
- เปลี่ยนแค่ชื่อที่แสดงแต่คง URL เดิม: ผู้ใช้สั่งให้เปลี่ยน URL และโฟลเดอร์ด้วย

## Watch out
- RouteGuard ตรวจสิทธิ์จาก path ของรายการเมนู ไม่ดู ?tab= — redirect ไป ?tab=inventory อย่างเดียวไม่ทำให้คนที่มีแค่สิทธิ์ Inventory เข้าได้
- ทุกจุดที่อ่านสิทธิ์ของรายการเมนูต้องผ่าน leafAccess ตัวเดียว ไม่งั้นเมนูกับหน้าตัดสินไม่ตรงกัน
- /system-admin/period เคยเป็น bookmark เก่าของหน้า Inventory Period ตอนนี้เป็นหน้าจริงและเปิดแท็บแรกที่ผู้ใช้มีสิทธิ์ ไม่ใช่แท็บ Inventory
- คีย์แปล systemAdmin.accountingPeriod และชื่อ leaf accountingPeriod ยังเป็นชื่อเดิมโดยตั้งใจ (เปลี่ยนแค่ข้อความ)

In the code:
- spec: docs/superpowers/specs/2026-12-17-accounting-period-inventory-tab-design.md
- หน้า: routes/system-admin/period/ (period-page.tsx, use-period-tabs.ts, use-inventory-period-view.tsx)
- สิทธิ์: ModuleDto.alsoAllow ใน constant/module-list.ts, leafAccess ใน hooks/use-license.ts ใช้ใน hooks/use-visible-modules.ts และ components/route-guard.tsx
- redirect ใน routes/router.tsx: accounting-period (คง ?tab=), inventory-period → ?tab=inventory, config gl-period
