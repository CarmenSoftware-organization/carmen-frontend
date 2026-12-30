---
title: "หน้าบรรทัดงบ GL แสดงยอดทุก revision ในตารางเดียว ไม่แยกแท็บ Annual กับ Revisions"
author: Thammanoon
date: 2026-11-30
branch: fix/gl-budget-line-worksheet
cost: { minutes: 5, tokens: 229531 }
id: l-a78d546c
scope: repo
status: active
src: agent
touches:
  - routes/accounting/budget/budget-line-worksheet.tsx
---

## Decided
2026-11-30 ผู้ใช้เลือกให้หน้าแก้บรรทัดงบเป็นตาราง worksheet เดียว แถวคืองวด 1–12 คอลัมน์คือ ปีก่อน (อ้างอิง) · Annual · Rev 1–4 และแก้ได้ทุกคอลัมน์
- หัวคอลัมน์ทุกคอลัมน์สูงเท่ากัน มีชื่อ, สถานะ (ยังไม่มีชุดแสดง "—") และไอคอนคัดลอกจากคอลัมน์ซ้าย
- ปุ่มคัดลอกของ Annual คือคัดลอกจากปีก่อน (คอลัมน์ทางซ้ายของมัน) ไม่มีปุ่ม "คัดลอกจากปีก่อน" แยก
- คอลัมน์ปีก่อนแสดงเฉพาะเมื่อปีก่อนมีบรรทัดนี้ วันสิ้นงวดเป็นบรรทัดเล็กใต้เลขงวด ไม่มีคอลัมน์ของตัวเอง
- หัวฟอร์มไม่แสดง revision หรือสถานะของชุดที่เปิดมา เพราะฟอร์มแก้ทุก revision พร้อมกัน

## Tried and ruled out
- สองแท็บ (Annual แก้ได้ + Revisions ที่ Annual อ่านอย่างเดียว): Annual แก้ได้คนละที่ สับสน ตารางยืดเต็มจอ มีคอลัมน์ว่าง (วันสิ้นงวด/ปีก่อนเป็น — ทั้งหมด) และหัว Rev 3/4 สูงไม่เท่าคอลัมน์อื่น
- คงแท็บไว้แล้วแค่เก็บงาน: ผู้ใช้ไม่เลือก

## Watch out
- ที่ 1440×900 ทั้ง 12 งวดและแถว Total ต้องอยู่ในจอเดียว ช่องยอดจึงใช้ขนาด xs และ dimension อยู่แถวเดียวกับ cost center/บัญชีบนจอ xl
- ตารางตั้งความกว้างขั้นต่ำ 48rem จอแคบเลื่อนแนวนอน ยังไม่มีการ์ดสำหรับมือถือ

In the code: routes/accounting/budget/budget-line-worksheet.tsx (เดิม budget-line-revisions.tsx), budget-line-form.tsx, amount-cell.tsx; i18n accounting.glBudget.reference
