---
title: FRD ทรัพย์สินใน Drive เป็นแนวคิดตั้งต้น ให้ปรับเข้าโครงที่มีอยู่ ไม่ใช่สร้างตามตาราง FRD
author: Thammanoon
date: 2026-12-14
branch: feature/asset-frd-gap-analysis
cost: { minutes: 1, tokens: 19207 }
id: l-595489df
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md
---

## Decided
2026-12-14 ผู้ใช้ยืนยันว่า FRD ทรัพย์สิน 4 ฉบับ (Pre-Register, Register, Disposal, Group) เป็นแนวคิดตั้งต้น ปรับให้เข้ากับระบบที่สร้างแล้วได้ ใช้ FRD เป็นรายการฟีเจอร์และฟิลด์ ไม่ใช่โครงตาราง
"ทรัพย์สิน 1 ชิ้น" ใน FRD หมายถึงแถว tb_asset (ชิ้นที่แตกออกจากใบ Register ตอน post) ไม่ใช่ tb_asset_register ดังนั้น Group, Disposal และ Transfer ต้องผูกกับ tb_asset

## Watch out
FRD ต่างจากของจริงหลายจุด: ไม่มี workflow, คิดค่าเสื่อมรายวัน, อายุเป็นปี, ซาก 1 บาท, ตาราง MySQL แบบแบน, ใช้เลข DSP เป็นเลข JV
ยังไม่ได้ตัดสินว่าจะคิดค่าเสื่อมรายวันหรือรายงวด ถ้าเลือกรายวันต้องรื้อ Depreciation Run
"POSTED" ใน Pre-Register ของ FRD แปลว่า "ลงทะเบียนแล้ว" ไม่ใช่ลง GL ต้องตั้งชื่อใหม่ไม่ให้ชนกัน

In the code: docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md (ตารางเทียบแยกตามโมดูล + คำถามค้าง); Drive folder 1__ux4JgeYZ-SZ6JTn_OLBFAZLA9bFLLU
