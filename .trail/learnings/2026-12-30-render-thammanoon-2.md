---
title: "คอลัมน์ของตารางรายการต้องคงที่ข้าม render ไม่งั้นติ๊ก กดเรียง หรือปิดกล่องยืนยันแล้วโฟกัสหลุด และแถบเลือกรายการต้องไม่ดันตาราง"
author: Thammanoon
date: 2026-12-30
branch: fix/pr-list-a11y
cost: { minutes: 1, tokens: 3896 }
id: l-58adfaa2
scope: repo
status: active
replaces: l-5fbf1d07
src: agent
touches:
  - routes/procurement/purchase-request/use-pr-table.tsx
---

## Decided
2026-12-30 หน้ารายการใบขอซื้อ
- แถบ "เลือกไว้ n ใบ" อยู่ใต้ตาราง (ติดก้นจอเมื่อรายการยาว) เพราะเดิมดันทุกแถวลง 44px ตอนติ๊กใบแรก เกินความสูงหนึ่งแถว
- ทุกคอลัมน์คงที่ข้าม render และรับ handler ผ่าน meta ของตาราง เพราะคอลัมน์ใหม่ทำให้ปุ่มถูก mount ใหม่: ติ๊กหรือกดเรียงแล้วโฟกัสตกไป body กด Cancel ในกล่องยืนยันแล้วโฟกัสเด้งไปหัวหน้าเพจ
- คงแถวเดิมไว้ระหว่างโหลดหน้าใหม่ เฉพาะโหมดแบ่งหน้าและ BU เดียวกัน
In the code: `routes/procurement/purchase-request/use-pr-table.tsx` (useMemo, `PrTableMeta`, `PrSelectHeader`, `PrSelectCell`), `use-purchase-request.ts` (`keepPrevious`)
## Tried and ruled out
- สั่ง focus เองหลังล้างการเลือกอย่างเดียว: โฟกัสไปถึงแล้วตกไป body ทันที เพราะ flexRender ถือฟังก์ชัน header/cell เป็น component
- คงแถวเดิมใน infinite scroll ด้วย: `useGridPagination` ใช้ isLoading กันโหลดหน้าซ้อน ถ้ามีข้อมูลเดิมค้าง ค่านี้จะเป็น false แล้วอาจโหลดหน้าถัดไปรัว ๆ
## Watch out
- component ช่องติ๊กต้องมี "use no memo" เพราะ table/row เป็นตัวเดิมแต่ค่าข้างในเปลี่ยน
- ห้ามอ้าง handler จาก props ตรง ๆ ใน useMemo ของคอลัมน์
- หน้า PO และ SR ใช้โครงใกล้กัน อาจเป็นแบบเดียวกัน ยังไม่ได้ตรวจ
