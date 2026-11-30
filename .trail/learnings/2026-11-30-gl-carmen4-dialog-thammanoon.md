---
title: "หน้าเพิ่มบรรทัดงบ GL ดึงยอดปีก่อนสองทาง: คอลัมน์ปีก่อนแสดงตลอดแบบ Carmen4 และ dialog ให้เลือกบรรทัดปีก่อนทีละบรรทัด"
author: Thammanoon
date: 2026-11-30
branch: feature/gl-budget-copy-from-prev-year
cost: { minutes: 3, tokens: 142122 }
id: l-e58543a2
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-11-30-gl-budget-pick-previous-year-line-design.md
  - ".superpowers/brainstorm/8123-1796054070/content/prev-year-picker.html"
---

## Decided
2026-11-30 ผู้ใช้อยากเห็นทุกบรรทัดของปีก่อนแล้วเลือกคัดลอกมาตั้งงบปีใหม่ เลือกแบบทีละบรรทัดเติมลงฟอร์ม (ปรับยอดก่อน Save เอง) ผ่าน dialog ตาราง หลังเทียบ Carmen4 (/#/budget/create ซึ่งวางคอลัมน์ปีก่อน·ปีนี้·ปีหน้า มี COPY TO >> และไม่มีตัวเลือกบรรทัด) จึงเลือกทำทั้งสองอย่าง: คอลัมน์ปีก่อนแสดงตลอด ("—" เมื่อตัวระบุไม่ตรง) + dialog เลือกบรรทัด

## Tried and ruled out
- คัดลอกหลายบรรทัดทีเดียว (checkbox + บันทึกทันที): ผู้ใช้ไม่เอา อยากดู/แก้ยอดก่อนบันทึก
- combobox ช่องเดียว: dimension หลายตัวถูกตัดท้าย มองภาพรวมทั้งปีไม่ได้
- คอลัมน์ปีถัดไปแบบ Carmen4: ไม่ทำในงานนี้ (บันทึกข้ามสองปีในฟอร์มเดียว)

## Watch out
- ปีก่อนอ่านจาก Annual (revision 0) เท่านั้น
- เลือกแถวแล้วเขียนทับยอด Annual ยกเว้นงวดล็อก, บรรทัดที่ปีนี้มีแล้วเลือกไม่ได้

In the code: docs/superpowers/specs/2026-11-30-gl-budget-pick-previous-year-line-design.md · routes/accounting/budget/ (budget-line-form.tsx, budget-line-worksheet.tsx, use-previous-year-groups.ts, budget-line-page.tsx)
