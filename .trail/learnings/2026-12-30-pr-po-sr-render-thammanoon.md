---
title: "ตารางรายการ PR, PO และ SR ต้องใช้คอลัมน์ตัวเดิมทุก render ไม่งั้นติ๊ก กดเรียง หรือปิดกล่องยืนยันแล้วโฟกัสหลุด"
author: Thammanoon
date: 2026-12-30
branch: fix/po-sr-list-a11y
cost: { minutes: 5, tokens: 76572 }
id: l-859f8152
scope: repo
status: active
replaces: l-58adfaa2
src: agent
touches:
  - components/share/view-mode-toggle.tsx
  - messages/en.json
  - messages/th.json
  - routes/procurement/purchase-request/pr-card.tsx
  - routes/procurement/purchase-request/pr-component.tsx
  - routes/procurement/purchase-request/use-pr-table.tsx
  - routes/procurement/purchase-request/use-purchase-request.ts
  - components/ui/data-grid/use-config-table.ts
---

## Decided
2026-12-30 หน้ารายการ PR, PO และ SR
- ทุกคอลัมน์คงที่ข้าม render และรับ handler ผ่าน meta ของตาราง เพราะคอลัมน์ใหม่ทำให้ปุ่มถูก mount ใหม่: ติ๊กหรือกดเรียงแล้วโฟกัสตกไป body กด Cancel ในกล่องยืนยันแล้วโฟกัสเด้งไปหัวหน้าเพจ
- คงแถวเดิมไว้ระหว่างโหลดหน้าใหม่ เฉพาะโหมดแบ่งหน้าและ BU เดียวกัน
- แถบ "เลือกไว้ n ใบ" ของ PR อยู่ใต้ตาราง (ติดก้นจอเมื่อรายการยาว) เพราะเดิมดันทุกแถวลง 44px ตอนติ๊กใบแรก เกินความสูงหนึ่งแถว
In the code: `use-pr-table.tsx`, `use-po-table.tsx`, `use-sr-table.tsx` (useMemo + meta) · `lib/keep-same-bu.ts` (`keepSameBu`) · `components/ui/data-grid/use-config-table.ts` (จำคอลัมน์ปุ่มแถว, `rowLabel`)
## Tried and ruled out
- สั่ง focus เองหลังล้างการเลือกอย่างเดียว: โฟกัสไปถึงแล้วตกไป body ทันที เพราะ flexRender ถือฟังก์ชัน header/cell เป็น component
- คงแถวเดิมใน infinite scroll ด้วย: `useGridPagination` ใช้ isLoading กันโหลดหน้าซ้อน ถ้ามีข้อมูลเดิมค้าง ค่านี้จะเป็น false แล้วอาจโหลดหน้าถัดไปรัว ๆ
## Watch out
- component ช่องติ๊กต้องมี "use no memo" เพราะ table/row เป็นตัวเดิมแต่ค่าข้างในเปลี่ยน
- ห้ามอ้าง handler จาก props ตรง ๆ ใน useMemo ของคอลัมน์
- ตารางที่ใช้ useConfigTable: ปุ่มแถวคงที่ได้เฉพาะเมื่อส่ง onDelete/activity/rowLabel ตัวเดิมทุก render (ประกาศนอก component) หน้า config อื่นยังส่งแบบสร้างใหม่ ยังไม่ได้แก้
