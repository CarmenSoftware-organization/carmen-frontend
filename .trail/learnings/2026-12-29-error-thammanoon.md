---
title: "สลับโหมดดูกับโหมดแก้แล้วโฟกัสต้องอยู่ที่แถบปุ่ม และช่องของหน้าตั้งค่าต้องแสดง error ให้เห็นเอง"
author: Thammanoon
date: 2026-12-29
branch: fix/a11y-company-profile
cost: { minutes: 12, tokens: 173140 }
id: l-7a0ba4c4
scope: repo
status: active
src: agent
touches:
  - ".agents/skills/carmen-blue-ui-design/landing.md"
  - components/share/landing/landing-viz.tsx
  - messages/en.json
  - messages/th.json
  - routes/system-admin/landing-types.ts
  - routes/system-admin/landing-visuals.tsx
  - components/share/form-toolbar.tsx
  - components/ui/alert-dialog.tsx
  - routes/system-admin/company-profile/company-profile-ui.tsx
---

## Decided
2026-12-29 ตรวจ a11y หน้า Company Profile: กด Edit / Cancel / Discard แล้วโฟกัสเคยตกไปต้นหน้า จึงให้แถบปุ่มกลางย้ายโฟกัสไปปุ่มที่มาแทน เฉพาะตอนที่โฟกัสหลุดจริง หน้าที่โฟกัสช่องกรอกเองไม่ถูกแย่ง ถ้าออกผ่าน dialog ยืนยัน ตัว dialog เป็นคนส่งโฟกัสต่อ
## Tried and ruled out
- อ่าน error จาก form ที่ส่งผ่าน prop: กด Save แล้วโฟกัสเด้งไปที่ช่อง แต่ไม่มีกรอบแดงหรือข้อความ เพราะ React Compiler ใช้ผลเดิมซ้ำ
## Watch out
- ช่องตัวเลขที่ไม่ตั้ง step เป็น any เบราว์เซอร์จะกัน submit ด้วยกล่องของตัวเอง ข้อความของแอปไม่ขึ้น
- ตอนทดสอบในเบราว์เซอร์ที่มี extension โฟกัสอาจหลุดจาก dialog เพราะ element แปลกปลอมใน top layer ไม่ใช่บั๊กของแอป ลบ element นั้นแล้ววัดใหม่
In the code: components/share/form-toolbar.tsx `modeButtonRef` · components/ui/alert-dialog.tsx `data-focus-fallback` · routes/system-admin/company-profile/company-profile-ui.tsx `useFieldError`
