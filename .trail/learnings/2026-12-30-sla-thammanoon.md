---
title: "ในคิวรออนุมัติ สีแดงสงวนไว้ให้ใบที่เกิน SLA จำนวนวันที่รอเน้นด้วยตัวหนาแทนสี"
author: Thammanoon
date: 2026-12-30
branch: feature/my-approval-calm-urgency
cost: { minutes: 3, tokens: 92822 }
id: l-bd779015
scope: repo
status: active
src: agent
touches:
  - routes/procurement/my-approval/approve-queue-list.tsx
  - components/share/sla-status.tsx
---

## Decided
2026-12-30 ปรับหน้า My Approval ตามคำขอปรับดีไซน์ (Claude เลือกทิศทางเอง ผู้ใช้ยังไม่ได้ยืนยันรายข้อ): จำนวนวันที่รอไม่มีสีแล้ว เกิน 7 วันเป็นตัวหนา สีแดง/ส้มในช่องนี้เป็นของ SLA อย่างเดียว ป้ายชนิดเอกสารและปุ่มกรองตีกลับเปลี่ยนเป็นพื้นเทา

## Tried and ruled out
- เกณฑ์เดิม "เกิน 7 วัน = แดง": คิวเรียงใบที่รอนานสุดขึ้นก่อน จึงแดงทั้งหน้า ใบที่เกิน SLA จริงกลืนหาย

## Watch out
- จำนวนวันนับจากวันที่เอกสาร ไม่ใช่วันที่ใบมาถึงผู้อนุมัติ ส่วน SLA นับจากการดำเนินการล่าสุด สองค่าจึงต่างกันมากได้
- แถวตีกลับในการ์ดมือถือโผล่เฉพาะใบที่ถูกตีกลับ (การ์ดเรียงคอลัมน์เดียว) ต่างจากการ์ดแบบกริดของ PR/PO/SR ที่ต้องมีแถวนี้เสมอ

In the code: routes/procurement/my-approval/approve-queue-list.tsx (WaitingDays, DOC_TYPE_CONFIG) · components/share/sla-status.tsx
