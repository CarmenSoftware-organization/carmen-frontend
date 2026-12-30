---
title: "เลิกใช้สถานะ active ของชุดงบ GL ฝั่ง FE: ยอดปีก่อนและชุดที่หน้ารายการเปิดก่อนอ่านจาก Annual เสมอ (คนละเรื่องกับการจัดตาราง worksheet)"
author: Thammanoon
date: 2026-11-30
branch: feature/gl-budget-list-filter
cost: { minutes: 1, tokens: 2103 }
id: l-14bf8dce
scope: repo
status: active
src: agent
touches:
  - routes/accounting/budget/use-previous-year-groups.ts
---

## Decided
2026-11-30 ผู้ใช้สั่งเอา Revision select, ป้าย Draft, ปุ่ม Copy to next revision / Copy to next year / Activate / Delete ออกจากหน้ารายการงบ แล้วถามว่า active เอาไว้ทำอะไร — ตรวจแล้ว backend ไม่มีรายงานหรือการคุมงบตัวไหนอ่าน active (มีแค่ endpoint activate กับกฎลบได้เฉพาะ draft) ผู้ใช้จึงให้ลบออกจาก FE และเลือกให้ "ปีก่อน" กับ "ชุดที่เปิดเป็นค่าตั้งต้น" อ่านจาก Annual (revision 0) เสมอ ไม่ใช่ revision ล่าสุด

## Watch out
- backend ยังมี enum draft/active/superseded, endpoint POST /gl-budgets/:id/activate และ unique index active ต่อปี — FE แค่เลิกเรียก ไม่ได้ลบฝั่ง backend
- ปีที่ไม่มี revision 0 คอลัมน์ปีก่อนจะเป็น "—" และหน้ารายการเปิด revision ต่ำสุดที่มีแทน
- ยังเลือกชุดอื่นผ่าน `?rev=` ใน URL ได้ แต่ไม่มีตัวเลือกบนจอแล้ว

In the code: routes/accounting/budget/use-previous-year-groups.ts (หา revision === 0), budget-list.tsx (selected = rev param → rev 0 → budgets[0]), ลบ useActivateBudget / repository.activate / budgetChipStatus / PERMISSIONS.accounting.gl_budget.activate / i18n activate*
