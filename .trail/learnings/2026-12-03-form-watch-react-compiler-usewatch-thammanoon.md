---
title: "ค่าที่อ่านด้วย form.watch ในคอมโพเนนต์ที่ React Compiler จัดการ ไม่อัปเดตตามที่ผู้ใช้กรอก ต้องใช้ useWatch"
author: Thammanoon
date: 2026-12-03
branch: feature/user-location-select-visible
cost: { minutes: 11, tokens: 304898 }
id: l-429974d0
scope: repo
status: active
src: agent
touches:
  - messages/en.json
  - messages/th.json
  - routes/system-admin/user/user-assigned-locations.tsx
  - docs/superpowers/plans/2026-12-03-user-location-select-visible.md
  - docs/superpowers/specs/2026-12-03-user-location-select-visible-design.md
---

## Decided
2026-12-03: ตัวเลขจำนวนคลังที่หัว section คลังในหน้าแก้ผู้ใช้ค้างที่ค่าตอนเปิดหน้า ติ๊กกี่แถวก็ไม่ขยับ สาเหตุคือ React Compiler memo ผลของ `form.watch(...)` ไว้ (คอมโพเนนต์นั้นไม่มี "use no memo") แก้ด้วย `useWatch({ control, name })` แล้วตัวเลขขยับทันที ตรวจในเบราว์เซอร์แล้ว

## Watch out
- `form.watch` ที่ใช้ใน render ของคอมโพเนนต์ที่คอมไพเลอร์จัดการ เสี่ยงค้างแบบเดียวกัน ใช้ `useWatch` แทน
- ตอนตรวจด้วย browser automation: ปุ่ม Edit กับ Save บนหัวหน้า detail อยู่ตำแหน่งเดียวกัน คลิกด้วยพิกัดซ้ำในโหมดแก้ = กด Save โดยไม่ตั้งใจ (เคยทำให้ผู้ใช้บน DB dev ที่ใช้ร่วมกันถูกบันทึกผิด ต้องคืนค่าเอง) ให้หาปุ่มจากข้อความแทน

In the code: routes/system-admin/user/user-assigned-locations.tsx — `assignedCount = useWatch({ control: form.control, name: "location_ids" }).length`
