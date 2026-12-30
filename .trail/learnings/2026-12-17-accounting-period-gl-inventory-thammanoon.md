---
title: "งวดสต๊อกเป็นแท็บในหน้า Accounting Period แค่ระดับหน้าจอ และหน้านี้เข้าได้ด้วยสิทธิ์ GL หรือสิทธิ์ Inventory"
author: Thammanoon
date: 2026-12-17
branch: feature/accounting-period-inventory-tab
cost: { minutes: 3, tokens: 24638 }
id: l-6e6b024d
scope: repo
status: active
replaces: l-466b8e7a
src: agent
touches:
  - docs/superpowers/specs/2026-12-17-accounting-period-inventory-tab-design.md
  - constant/module-list.ts
  - components/route-guard.tsx
  - hooks/use-visible-modules.ts
  - components/sidebar/side-main.tsx
  - components/navbar/module-app.tsx
  - components/share/landing/landing-card.tsx
  - hooks/use-license.ts
  - routes/system-admin/accounting-period/use-accounting-period-tabs.ts
  - routes/system-admin/landing-types.ts
---

## Decided
2026-12-17 ผู้ใช้เลือก:
- รวม Inventory Period เข้าหน้า Accounting Period เฉพาะระดับหน้าจอ ให้เป็นแท็บ Inventory งวดสต๊อกยังใช้ปฏิทินของตัวเองและปิดผ่าน Period End ของ Inventory Management เหมือนเดิม งานนี้เป็น FE อย่างเดียว
- แท็บ Inventory ใช้กระดานหลายปีแบบเดิม ไม่ใช้ปุ่มเลือกปีของ GL เพราะงวดที่เปิดอยู่ 12 งวดมักคร่อมสองปี
- รายการเมนูของหน้านี้ผูกได้หลายชุดแบบ "ชุดใดชุดหนึ่ง" (GL หรือ Inventory) และแต่ละชุดต้องผ่านทั้ง license และ permission ผู้ใช้หรือ BU ที่มีแค่ Inventory จึงยังเข้าหน้านี้ได้

## Tried and ruled out
- รวมระดับข้อมูล คือให้ Inventory เป็นโมดูลในปฏิทิน GL ที่ต้องปิดก่อน GL: วันตัดรอบ (start_day) ไม่ตรงกับเดือนของ GL ต้องย้ายข้อมูลและแก้ BE
- วางสถานะสต๊อกเป็นคอลัมน์ในตารางงวด GL: แถวของสองปฏิทินเทียบกันไม่ได้
- ใช้ปุ่มเลือกปีร่วมกับ GL: ต้องสลับปีไปมาเพื่อดูงวดที่เปิดอยู่
- ยอมให้คนที่มีแค่สิทธิ์ Inventory เข้าไม่ได้: BU ที่ไม่ได้ซื้อ GL จะดูงวดสต๊อกไม่ได้เลย และ license ไม่มี admin bypass
- คงเมนู Inventory Period ไว้คู่กัน: ได้หน้าซ้ำสองที่

## Watch out
- RouteGuard ตรวจสิทธิ์จาก path ของรายการเมนู ไม่ได้ดู ?tab= การ redirect URL เดิมไปที่ ?tab=inventory จึงไม่ช่วยให้คนที่มีแค่สิทธิ์ Inventory เข้าหน้าได้
- ทุกจุดที่อ่านสิทธิ์ของรายการเมนูต้องใช้กติกา "ชุดใดชุดหนึ่ง" เดียวกัน ไม่งั้นเมนูกับหน้าจะตัดสินไม่ตรงกัน
- ปุ่มปีบัญชีกับปุ่ม Generate Year บนแถบบนเป็นของ GL ใช้กับงวดสต๊อกไม่ได้

In the code:
- spec: docs/superpowers/specs/2026-12-17-accounting-period-inventory-tab-design.md
- ModuleDto ฟิลด์ใหม่ alsoAllow ใน constant/module-list.ts; จุดที่อ่านสิทธิ์: components/route-guard.tsx, hooks/use-visible-modules.ts, components/sidebar/side-main.tsx, components/navbar/module-app.tsx, components/share/landing/landing-card.tsx, hooks/use-license.ts (isModuleLocked/licenseFeatureOf)
- routes/system-admin/accounting-period/use-accounting-period-tabs.ts, routes/system-admin/inventory-period/ (ย้ายเข้ามา), routes/system-admin/landing-types.ts, routes/router.tsx
