---
title: "ปุ่มเปิดการ์ดในหน้ารายการอยู่ที่ชื่อการ์ด และตารางที่มีเมนูแถวต้องจำคอลัมน์ไว้ ไม่งั้นโฟกัสหลังปิดกล่องลบหลุด"
author: Thammanoon
date: 2026-12-29
branch: fix/a11y-user
cost: { minutes: 10, tokens: 321236 }
id: l-fc1bcbb6
scope: repo
status: active
src: agent
touches:
  - messages/en.json
  - messages/th.json
  - routes/system-admin/email-profile/email-profile-component.tsx
  - routes/system-admin/email-profile/email-profile-dialog.tsx
  - routes/system-admin/email-profile/email-profile-schema.ts
  - ".agents/skills/carmen-blue-ui-design/SKILL.md"
  - ".agents/skills/carmen-blue-ui-design/tables.md"
  - routes/system-admin/email-template/email-template-component.permission.test.tsx
  - routes/system-admin/email-template/email-template-component.tsx
  - routes/system-admin/email-template/email-template-dialog.tsx
---

## Decided
2026-12-29 ตรวจ a11y หน้า Users: ตัวการ์ดของหน้ารายการไม่เป็นปุ่มอีกต่อไป ปุ่มจริงอยู่ที่ชื่อการ์ด ส่วนเมาส์ยังกดได้ทั้งใบ เพราะมีปุ่มลบอยู่ข้างในและตัวการ์ดเคยดัก Enter ของปุ่มลบไปเปิดหน้ารายละเอียด
2026-12-29 ปรับหน้ารายละเอียดผู้ใช้: การ์ดแผนกเต็มความกว้างที่มีคำเดียวถูกยุบเป็นช่องหนึ่งในข้อมูลผู้ใช้ ซ้ายเป็นข้อมูลกับบทบาท ขวาเป็นตารางคลังที่สูงตามจอ โหมดแก้บอกจำนวนที่จะเพิ่ม/เอาออกข้างหัวหมวด เพราะรายการยาวจนแถวที่ติ๊กพลาดหลุดจอ

## Watch out
ตารางที่สร้างชุดคอลัมน์ใหม่ทุก render ทำให้ทุกเซลล์ถูกสร้างใหม่ ปุ่ม ⋯ เดิมจึงหายไป ปิดกล่องลบแล้วโฟกัสตกไปที่หัวหน้าแทนแถวเดิม ต้องจำคอลัมน์และตัวเปิดหน้ารายละเอียดที่ส่งเข้าไปให้คงที่ทั้งคู่ ขาดตัวเดียวก็ไม่ได้ผล
In the code: `components/share/list-card.tsx`, `routes/system-admin/user/use-user-table.tsx` (useMemo, deps เป็นค่าเดี่ยว), `user-component.tsx` (openUser = useCallback). ตั้งชื่อปุ่ม ⋯ รายแถวด้วย `rowLabel` ของ `actionColumn`
ปุ่ม "เฉพาะที่กำหนดแล้ว" จำชุดที่ติ๊กไว้ ณ ตอนกด ไม่ใช่ค่าสด ไม่งั้นเอาติ๊กออกแล้วแถวหายทันที ติ๊กกลับไม่ได้
โหมดดูตัดสินจากค่าโหมดเท่านั้น ห้ามรวมสถานะกำลังบันทึก ไม่งั้นกดบันทึกแล้วหน้ากลายเป็นโหมดดูชั่วขณะ
In the code: `routes/system-admin/user/user-assigned-form.tsx`, `routes/system-admin/user/user-assigned-locations.tsx`, `routes/system-admin/user/user-assigned-roles.tsx`; โครงอยู่ที่ `USER_LAYOUT` ใน `user-assigned-layout.ts` (คอลัมน์ซ้าย 22rem ให้ตารางที่จอ 1366 เหลือพอทุกคอลัมน์)
