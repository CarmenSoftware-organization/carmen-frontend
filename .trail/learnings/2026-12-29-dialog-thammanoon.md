---
title: "ชื่อแท็บเปลี่ยนตามหน้าเฉพาะหลังล็อกอิน ของที่ถูกบล็อกจางเฉพาะภาพ และ dialog ปุ่มเดียวต้องจัดโฟกัสเอง"
author: Thammanoon
date: 2026-12-29
branch: fix/a11y-landing-and-shell
cost: { minutes: 13, tokens: 228613 }
id: l-e0b9d3f9
scope: repo
status: active
src: agent
touches:
  - components/command-palette.tsx
  - components/navbar/path-breadcrumb.tsx
  - components/navbar/use-document-title.ts
  - components/navbar/use-path-crumbs.ts
  - components/sidebar/side-main.tsx
  - components/ui/command.tsx
  - messages/en.json
  - messages/th.json
  - routes/app-root.tsx
  - routes/root-layout.tsx
---

## Decided
2026-12-29 ผู้ใช้ให้ตรวจ a11y หน้า landing ของ System Admin แล้วตกลงให้แก้ต่อถึงโครงแอป
- ชื่อแท็บมาจากชื่อชุดเดียวกับ breadcrumb และตั้งเฉพาะหน้าหลังล็อกอิน เพราะ URL ของหน้า public บางหน้า (คำเชิญ, price list) มี token ซึ่งจะไปโผล่บนแท็บ
- การ์ดและเมนูที่ล็อก/ไม่มีสิทธิ์จางเฉพาะภาพหรือไอคอน ข้อความต้องอ่านออก เพราะยังกดได้เพื่อดูเหตุผล

## Tried and ruled out
- จางทั้งการ์ดด้วย opacity 50%: ข้อความเหลือ contrast ราว 2.3:1
- แก้ dialog แค่ให้โฟกัสเข้าตอนเปิด: ตอนปิดโฟกัสตกไปที่ body เพราะ dialog เปิดจาก state ไม่มี Trigger ให้คืน ต้องจำตัวเดิมแล้วคืนเอง เทสต์ทั้งชุดผ่านแต่จับไม่ได้ เจอตอนลองในเบราว์เซอร์

## Watch out
- Radix AlertDialog โฟกัสให้เฉพาะปุ่ม Cancel dialog ที่มีปุ่มเดียวจึงพึ่งตัวจัดการที่ primitive อย่าถอดออก
- หน้าเอกสารยังได้ชื่อแท็บเดียวกับหน้ารายการ (ไม่มีเลขที่เอกสาร)
- สถานะถูกบล็อกตรวจด้วยการบังคับในโค้ดชั่วคราว ยังไม่ได้ลองด้วยบัญชี non-admin

In the code:
- components/navbar/use-path-crumbs.ts, use-document-title.ts (เรียกที่ routes/root-layout.tsx ไม่ใช่ app-root.tsx)
- components/ui/alert-dialog.tsx `handleOpenAutoFocus` / `handleCloseAutoFocus`
- components/share/landing/landing-card.tsx `STRETCHED` · components/sidebar/side-main.tsx `navAction`
