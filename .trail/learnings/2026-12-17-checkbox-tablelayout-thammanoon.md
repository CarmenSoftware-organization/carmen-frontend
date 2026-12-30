---
title: "ตารางที่ใส่คอลัมน์ติ๊กเลือกเอง ต้องเปิด checkbox ใน tableLayout ไม่งั้นช่องติ๊กหายเงียบ ๆ"
author: Thammanoon
date: 2026-12-17
branch: fix/asset-disposal-lines-error
cost: { minutes: 10, tokens: 114555 }
id: l-6732c741
scope: repo
status: active
src: agent
touches:
  - messages/en.json
  - messages/th.json
  - routes/accounting/asset/asset-disposal-detail.route.tsx
  - routes/accounting/asset/asset-disposal-journal-preview.tsx
  - routes/accounting/asset/use-asset-disposal.ts
  - components/ui/data-grid/data-grid-table.tsx
  - routes/accounting/asset/asset-group-grid.tsx
  - routes/accounting/asset/asset-group-members.tsx
---

## Decided
2026-12-17 dialog Add members ของ Asset Group ไม่มีช่องติ๊กเลยตั้งแต่สร้าง ปุ่ม Add จึงกดไม่ได้ และเพิ่มชิ้นเข้ากลุ่มไม่ได้ แก้โดยเปิด checkbox ใน tableLayout ของ grid ที่ห่อตารางนั้น (PR #835)

## Watch out
- DataGrid ซ่อนคอลัมน์ที่ id เป็น "select" เสมอถ้า tableLayout.checkbox ไม่ได้เปิด ไม่มี warning ไม่มี error คอลัมน์อื่นแสดงปกติ ดูเผิน ๆ เหมือนตารางถูก
- ใน DialogContent ให้ใช้ sm:max-w-* เพราะ primitive ตั้ง sm:max-w-lg ไว้ ถ้าใส่ max-w-* เฉย ๆ จะแพ้ และ dialog กว้างแค่ 512px

In the code: components/ui/data-grid/data-grid-table.tsx (showCheckbox), routes/accounting/asset/asset-group-grid.tsx, routes/accounting/asset/asset-group-members.tsx
