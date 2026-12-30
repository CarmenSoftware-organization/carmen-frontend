---
title: "การ์ดรายการสินค้าบนมือถือ/tablet แสดง Location ก่อน Product ตามที่ผู้ใช้สั่ง"
author: Thammanoon
date: 2026-12-17
branch: main
cost: { minutes: 5, tokens: 113435 }
id: l-9ecfaf98
scope: repo
status: active
src: agent
touches:
  - routes/procurement/shared/item-cards.tsx
---

## Decided
2026-12-17 ผู้ใช้สั่งให้การ์ดรายการสินค้า (โหมดการ์ดเมื่อกล่องแคบกว่าตารางเต็ม) แสดง Location เหนือ Product ในหัวการ์ด ไม่ใช่เป็นช่องหนึ่งในกริดด้านล่างเหมือนเดิม

## Watch out
คอมโพเนนต์การ์ดใช้ร่วมกันระหว่าง PR กับ PR Template และใช้ทั้งมือถือและ tablet ลำดับใหม่จึงมีผลทุกจุดนั้น ไม่ใช่แค่มือถือ ตารางเต็มบนเดสก์ท็อปไม่เปลี่ยน
Location ไม่อยู่ในกริดแล้ว อย่าเพิ่มกลับเข้า labelKeys แล้วคาดว่าจะขึ้นในกริด

In the code: routes/procurement/shared/item-cards.tsx — `location_id` อยู่ใน HEAD_COLUMNS และวาดเหนือ `product_id` พร้อมป้ายจาก labelKeys.location_id · PR #833
