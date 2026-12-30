---
title: "งบประมาณ GL ทำแบบ Carmen4: Annual คือ revision 0 ตามด้วย Rev 1–4 แก้ได้ตลอดทุกบรรทัด และหน้าจอสร้างทีละบรรทัด ไม่ใช่ master–detail"
author: Thammanoon
date: 2026-11-30
branch: feature/gl-budget-annual-rev0
cost: { minutes: 73, tokens: 184861 }
id: l-a639dbc6
scope: repo
status: active
replaces: l-dfa0479c
src: agent
touches:
  - messages/en.json
  - messages/th.json
  - routes/accounting/budget/budget-line-form.tsx
  - routes/accounting/budget/budget-line-revisions.tsx
  - routes/accounting/budget/budget-list.tsx
  - routes/accounting/budget/budget-types.ts
  - routes/accounting/budget/use-revision-label.ts
  - routes/system-admin/running-code/running-code-cells.tsx
---

## Decided
2026-11-30 หลังทดสอบจริง ผู้ใช้ต้องการให้หน้างบเหมือน Carmen4 (`/#/budget`, `/#/budget/create`):
- หน้ารายการเป็นบรรทัดงบโดยตรง และสร้างหรือแก้ทีละบรรทัดในฟอร์มเต็มหน้า Department ของ Carmen4 คือ Cost center
- Annual = revision 0 ต่อด้วย Rev 1–4 รวมได้ไม่เกิน 5 ชุดต่อปี
- ทุก revision แก้ได้ตลอดในฟอร์มบรรทัด ยกเว้นงวดที่ปิดแล้ว Activate เหลือหน้าที่แค่เลือกว่าใช้ revision ไหนเป็นงบจริง
- backend ยังเก็บแต่ละ revision เป็นชุดงบแยก (tb_gl_budget ปี × revision) FE บันทึกลงหลายชุดและสร้างชุดที่ยังไม่มีให้เอง
- dimension เป็นส่วนหนึ่งของตัวระบุบรรทัด (dimension_key) ข้อนี้ไม่เปลี่ยน

## Tried and ruled out
- หน้าหัวเอกสารชุดงบ + ตารางกลุ่ม + sheet แก้ทีละกลุ่ม (master–detail): ผู้ใช้ปฏิเสธหลังลองใช้
- แก้ได้เฉพาะ revision ที่เป็น draft: ผู้ใช้เลือกให้แก้ได้ตลอดแบบ Carmen4
- revision เริ่มที่ 1 และจำกัด 4 ชุด: Carmen4 ใช้ Annual (0) + Rev 1–4

## Watch out
- `rev` ใน URL เป็น 0 ได้ อย่าใช้ `Number(x) || …` หรือ `if (rev)`
- gateway ไม่รับ perpage -1 (สูงสุด 100) และตัวกรองไม่มีชนิด `int` ต้องใช้ `number`
- ตัวเลือกบัญชีต้องส่ง uuid ใช้ LookupChartOfAccountById ไม่ใช่ LookupChartOfAccount ที่ส่ง code

In the code: FE routes/accounting/budget/ (budget-list.tsx, budget-line-form.tsx, budget-line-revisions.tsx); BE apps/micro-business/src/gl/gl-budget/; PRs BE #1136 #1137, FE #772 #773
