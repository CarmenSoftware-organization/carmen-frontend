---
title: "ช่องติ๊กในตารางราคา (Inc VAT และ override ส่วนลด/ภาษี) อยู่บรรทัดเดียวกับช่องกรอก ไม่ซ้อนใต้"
author: Thammanoon
date: 2026-11-30
branch: fix/price-row-single-line-alignment
cost: { minutes: 6, tokens: 66721 }
id: l-4ab874fc
scope: repo
status: active
replaces: l-f9dfe1df
src: agent
touches:
  - components/share/inc-vat.tsx
  - routes/accounting/accounts-payable/invoice/ap-invoice-lines.tsx
---

## Decided
2026-12-01 ผู้ใช้สั่งให้ช่องติ๊ก Inc VAT อยู่บรรทัดเดียวกับช่องราคา แล้วให้ทำแบบเดียวกันกับช่องติ๊ก override ของ Discount และ Tax ในตาราง GRN และ PO (แทนกติกาเดิมของ 2026-11-10 ที่ให้ช่องติ๊ก Inc VAT อยู่ใต้ช่องราคา)
- โหมดแก้ไข: ช่องติ๊กวาง **ซ้าย** ของช่องกรอกที่มันคุม ในบรรทัดเดียวกัน ตรงกับโหมดอ่านที่ป้าย Inc VAT อยู่หน้าตัวเลข
- Tax: โปรไฟล์ภาษี (กว้างคงที่ w-28) · ช่องติ๊ก override · ช่องยอดภาษี ในบรรทัดเดียว
- Discount: ตัด "x%" ที่เคยโชว์ซ้ำใต้ช่องออก เพราะช่อง % ใน input ยังแสดงค่าอยู่แม้เปิด override
- คอลัมน์ขยายเฉพาะโหมดแก้ไข: Unit Price GRN/PO 190, Tax GRN/PO 300 · โหมดอ่านกว้างเท่าเดิม
- โหมดอ่านไม่เปลี่ยน: ชิป Inc VAT พื้น muted วางหน้าตัวเลข
- PR ไม่เปลี่ยน: ช่องติ๊กอยู่บนแถวป้าย Unit Price อยู่แล้ว ไม่ทำให้แถวสูง

## Tried and ruled out
- ช่องติ๊กซ้อนใต้ช่องกรอก (กติกาเดิม): แถวสูงกว่า cell อื่น ตัวเลข Received/Subtotal/Net ไม่ตรงแนวกับช่องกรอก
- ป้ายข้อความเปล่าต่อท้ายตัวเลข: ทำให้ตัวเลขไม่ตรงคอลัมน์

## Watch out
หน้าใหม่ที่ต้องแสดง Inc VAT ให้ใช้ component กลาง อย่าเขียน span/Checkbox เอง
ชื่อโปรไฟล์ภาษียาว ๆ จะถูกตัดใน w-28 (ตอนยังไม่เลือกเห็นแค่ "Select T…")

In the code: components/share/inc-vat.tsx (IncVatToggle), routes/procurement/{goods-receive-note/grn-item-cells/price-cell.tsx,discount-tax-cell.tsx}, routes/procurement/purchase-order/po-item-cells/{price-cell.tsx,row-pricing-cells.tsx}, routes/accounting/accounts-payable/invoice/ap-invoice-lines.tsx
