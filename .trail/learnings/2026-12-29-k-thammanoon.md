---
title: "ค้นหาเมนูได้จากเมนูซ้ายและแผงรายการแอป ส่วน ⌘K เปิดหน้าต่างค้นหาอย่างเดียว"
author: Thammanoon
date: 2026-12-29
branch: feature/menu-search
cost: { minutes: 8, tokens: 153279 }
id: l-34239137
scope: repo
status: active
src: agent
touches:
  - lib/menu-search.ts
  - components/keyboard-shortcuts-dialog.tsx
  - messages/en.json
---

## Decided
2026-12-29 ผู้ใช้เลือกให้มีช่องค้นหาเมนูทั้งบนเมนูซ้ายและในแผงรายการแอป ค้นข้ามทุกโมดูล กดแล้วไปหน้านั้นทันที และให้ ⌘K เปิดเฉพาะหน้าต่างค้นหา เพราะเดิมปุ่มลัดผูกไว้สองที่ กดครั้งเดียวสั่งเปิดทั้งคู่ หน้าต่างค้นหามีเอกสารล่าสุดและคำสั่งสร้างเอกสารที่แผงแอปไม่มี

ผลลัพธ์บอกเส้นทางเมนูเต็ม เพราะเมนูใต้ Workflows ชื่อซ้ำกับหน้าเอกสาร (Purchase Request)

## Tried and ruled out
ให้ ⌘K เปิดแผงรายการแอปแทน: ผู้ใช้ไม่เลือก เพราะจะเสียเอกสารล่าสุดและคำสั่งสร้างเอกสาร

## Watch out
- ข้อความในช่องค้นหาเมนูภาษาอังกฤษต้องไม่มีคำว่า search: ปุ่มลัด "/" หาช่องค้นหาของหน้าจากข้อความนี้ และช่องเมนูมาก่อนในหน้า จะแย่งโฟกัส
- ช่องค้นหาเมนูเป็น combobox ตัวแรกของทุกหน้าที่มีเมนูซ้าย เทสต์ e2e ที่เลือก combobox ตัวแรกของหน้าจะได้ช่องนี้แทน

In the code: components/menu-search.tsx, lib/menu-search.ts, components/keyboard-shortcuts-dialog.tsx, navbar.findMenu ใน messages/en.json; e2e: tests/302-pr-creator-journey.spec.ts บรรทัด 245
