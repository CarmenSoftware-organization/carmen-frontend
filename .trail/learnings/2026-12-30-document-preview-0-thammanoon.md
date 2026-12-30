---
title: "กดไฟล์ในหน้า Document แล้วเปิดดูในกล่องตรงนั้น ไม่สลับไปมุมมอง preview และโควตา 0 แปลว่ายังไม่ได้ตั้ง"
author: Thammanoon
date: 2026-12-30
branch: feature/document-open-in-place
cost: { minutes: 1, tokens: 2049 }
id: l-620f2ac8
scope: repo
status: active
src: agent
touches:
  - routes/system-admin/document/document-summary-sheet.tsx
  - routes/system-admin/document/document-storage-bar.tsx
  - routes/system-admin/document/document-reference.tsx
---

## Decided
2026-12-30 หน้า Document: กดชื่อไฟล์ในตาราง กด icon หรือกดการ์ดบนมือถือ เปิดไฟล์ในกล่องบนหน้าเดิม (`routes/system-admin/document/document-preview-dialog.tsx`) ปิดแล้วกลับมาที่แถวเดิม ส่วนมุมมอง preview เก็บไว้ไล่ดูหลายไฟล์ต่อกัน เดิมตารางกับมือถือเปิดไฟล์ไม่ได้เลย และ icon สลับทั้งหน้าไปมุมมอง preview ทำให้เสียตำแหน่งเดิม

กดโมดูลในแผงแจกแจงพื้นที่ (`routes/system-admin/document/document-summary-sheet.tsx`) = กรองรายการเหลือไฟล์ของโมดูลนั้น

## Watch out
- โควตาพื้นที่เป็น 0 แปลว่ายังไม่ได้ตั้ง backend ไม่เตือนและไม่บล็อก ห้ามแสดงเป็น "จาก 0 B" (`routes/system-admin/document/document-storage-bar.tsx`)
- ไฟล์ชนิด report-render-temp คือ PDF ที่เก็บไว้ตอนพิมพ์รายงาน ไม่ได้แนบกับเอกสารใด จึงห้ามขึ้นว่า "เอกสารถูกลบแล้ว" (`routes/system-admin/document/document-reference.tsx`)
- รูปต้องวางบนพื้นขาว ลายเซ็นเป็น PNG โปร่งใสหมึกดำ มองไม่เห็นใน dark theme
- ปุ่มแรกที่กดได้ในกล่องตอนไฟล์ยังโหลดคือปุ่มลบ จึงตั้งโฟกัสแรกไว้ที่ตัวกล่อง
