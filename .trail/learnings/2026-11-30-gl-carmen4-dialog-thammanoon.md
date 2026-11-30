---
title: "หน้าเพิ่มบรรทัดงบ GL ดึงยอดปีก่อนสองทาง: คอลัมน์ปีก่อนแสดงตลอดแบบ Carmen4 และ dialog ให้เลือกบรรทัดปีก่อนทีละบรรทัด"
author: Thammanoon
date: 2026-11-30
branch: feature/gl-budget-copy-from-prev-year
cost: { minutes: 4, tokens: 144633 }
id: l-e58543a2
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-11-30-gl-budget-pick-previous-year-line-design.md
  - ".superpowers/brainstorm/8123-1796054070/content/prev-year-picker.html"
  - routes/accounting/budget/budget-list.tsx
---

## Decided
2026-11-30 ผู้ใช้อยากเห็นทุกบรรทัดของปีก่อนแล้วเลือกคัดลอกมาตั้งงบปีใหม่ เลือกแบบทีละบรรทัดเติมลงฟอร์ม (ปรับยอดก่อน Save เอง) ผ่าน dialog ตาราง หลังเทียบ Carmen4 (/#/budget/create ซึ่งวางคอลัมน์ปีก่อน·ปีนี้·ปีหน้า มี COPY TO >> และไม่มีตัวเลือกบรรทัด) จึงเลือกทำทั้งสองอย่าง: คอลัมน์ปีก่อนแสดงตลอด ("—" เมื่อตัวระบุไม่ตรง) + dialog เลือกบรรทัด
2026-11-30 ผู้ใช้ต้องการคัดลอกงบทั้งปีไปปีถัดไป (ทาง 1 จาก 3) จึงคืนปุ่มที่หน้ารายการเป็น "Copy to {ปีถัดไป}" ปุ่มเดียว ต้นทาง = Annual (revision 0) ของปีที่เปิดอยู่ กดได้เฉพาะเมื่อปีถัดไปยังไม่มีชุดงบเลย ถ้ามีแล้วปุ่มเทาพร้อม title บอกเหตุผล

## Tried and ruled out
- คัดลอกหลายบรรทัดทีเดียว (checkbox + บันทึกทันที): ผู้ใช้ไม่เอา อยากดู/แก้ยอดก่อนบันทึก
- combobox ช่องเดียว: dimension หลายตัวถูกตัดท้าย มองภาพรวมทั้งปีไม่ได้
- คอลัมน์ปีถัดไปแบบ Carmen4: ไม่ทำในงานนี้ (บันทึกข้ามสองปีในฟอร์มเดียว)
- คอลัมน์ปีถัดไปในฟอร์มบรรทัดแบบ Carmen4: ฟอร์มเดียวต้องบันทึกข้ามสองปี ซับซ้อนเกินคุ้ม
- เปิดปุ่มให้กดได้ตลอด: backend copy next_year ตั้งเลข revision = max+1 ของปีปลายทาง ถ้าปีนั้นมี Annual แล้ว ชุดที่คัดลอกจะกลายเป็น Rev 1 และบรรทัดซ้ำกับเดิม ไม่ได้รวมเข้า Annual

## Watch out
- ปีก่อนอ่านจาก Annual (revision 0) เท่านั้น
- เลือกแถวแล้วเขียนทับยอด Annual ยกเว้นงวดล็อก, บรรทัดที่ปีนี้มีแล้วเลือกไม่ได้

In the code: docs/superpowers/specs/2026-11-30-gl-budget-pick-previous-year-line-design.md · routes/accounting/budget/ (budget-line-form.tsx, budget-line-worksheet.tsx, use-previous-year-groups.ts, budget-line-page.tsx)
- backend ปฏิเสธทั้งชุดถ้าปีปลายทางมีงวดปิดที่ยอดเปลี่ยน
- อย่าเขียนไฟล์แปล messages/*.json ใหม่ด้วย json.dump — ไฟล์มี object บรรทัดเดียวหลายจุด จะถูกจัดรูปใหม่จน diff เลอะ ให้แทรก key ด้วยการแก้ข้อความแทน

In the code: routes/accounting/budget/budget-list.tsx (copy/nextYearSets/annual/confirmCopyYear) · use-budget.ts useCopyBudget · BE apps/micro-business/src/gl/gl-budget/gl-budget.service.ts copy() · i18n accounting.glBudget.copyToYear*
