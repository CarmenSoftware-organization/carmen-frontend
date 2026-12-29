---
title: dialog ธรรมดาคืนโฟกัสให้ปุ่มที่เปิดเองแล้ว เหมือน alert dialog หน้าไม่ต้องเขียนเพิ่ม
author: Thammanoon
date: 2026-12-29
branch: fix/a11y-email-profile
cost: { minutes: 1, tokens: 0 }
id: l-554ca4a1
scope: repo
status: active
src: agent
touches:
  - components/ui/dialog.tsx
---

## Decided
2026-12-29 ตรวจ a11y หน้า Email Profiles: dialog เกือบทั้งแอปเปิดจาก state ไม่มี Trigger ให้ Radix คืนโฟกัส ปิดแล้วโฟกัสจึงตกไปต้นหน้า ย้ายตัวคืนโฟกัสของ alert dialog ออกมาเป็น hook กลาง แล้วให้ dialog ธรรมดาใช้ด้วย ถ้าผู้เรียกย้ายโฟกัสไปที่อื่นเองตอนปิดจะไม่ถูกแย่งคืน
## Tried and ruled out
- แก้เฉพาะหน้า Email Profiles: ปัญหาเดียวกันเกิดกับทุก dialog ที่เปิดจาก state
## Watch out
- ตารางที่สร้างปุ่มในแถวใหม่ตอน dialog เปิด (เช่น Running Code) ปุ่มเดิมหายไป โฟกัสจึงไปที่หัวข้อหน้าแทน ไม่ใช่ปุ่มในแถว
In the code: components/ui/use-restore-focus.ts `useRestoreFocus` · components/ui/dialog.tsx
