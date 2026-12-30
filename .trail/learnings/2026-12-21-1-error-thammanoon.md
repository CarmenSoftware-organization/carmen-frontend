---
title: "เอกสารที่ใช้สกุลเงินหลักต้องมีเรต 1 เสมอ หลังบ้านเขียนทับเงียบ ๆ ไม่ตอบ error และซ่อมข้อมูลเก่าแค่ตัวเอกสาร"
author: Thammanoon
date: 2026-12-21
branch: feature/base-currency-rate-lock
cost: { minutes: 17, tokens: 94459 }
id: l-44503f4c
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/plans/2026-12-21-base-currency-rate-lock.md
  - docs/superpowers/specs/2026-12-21-base-currency-rate-lock-design.md
---

## Decided
- 2026-12-21 ผู้ใช้เลือกทำทั้งสองฝั่ง: BE เขียนทับ exchange_rate = 1 แบบเงียบ ๆ เมื่อ currency ของเอกสารหรือของบรรทัดเป็นสกุลเงินหลักของ BU (ไม่ตอบ 4xx เพื่อไม่ให้แอปมือถือ, API ขาเข้า และ draft เก่าบันทึกไม่ผ่าน) ส่วน FE ล็อกช่องเรตให้แก้ไม่ได้
- ข้อมูลเก่า: ผู้ใช้สั่งซ่อมทุกใบทุกสถานะ เพราะยังอยู่ช่วง develop แต่ซ่อมแค่หัวและบรรทัดของเอกสาร (exchange_rate = 1 และ base_X = X) ไม่ไล่ซ่อมต้นทุนสต๊อก, JV อัตโนมัติ และ GL
- update ที่ไม่ได้ส่ง currency_id มา ให้ใช้ currency_id ของแถวใน DB ตัดสิน

## Tried and ruled out
- ทำแค่ FE: มือถือและ API ขาเข้ายังส่งเรตผิดเข้ามาได้
- ทำแค่ BE: ผู้ใช้พิมพ์เรตได้แต่ค่าหายเงียบ ๆ ชวนงง
- ซ่อมปลายน้ำด้วย: ต้นทุน AVG ต้องคำนวณใหม่ทั้งสาย เสี่ยงเกินไป

## Watch out
- แก้แค่คอลัมน์ exchange_rate ไม่พอ ต้องแก้ base_* ที่คู่กันด้วย ไม่งั้นข้อมูลในใบจะขัดกันเอง
- AR Receipt, Asset Register (BE+FE) และ AP Payment (FE) ทำไว้แล้วตั้งแต่ก่อนงานนี้ ใช้เป็นตัวอย่างได้ (sameAsBase)

In the code:
- spec docs/superpowers/specs/2026-12-21-base-currency-rate-lock-design.md, plan docs/superpowers/plans/2026-12-21-base-currency-rate-lock.md
- BE helper getBaseCurrencyId (apps/micro-business/src/master/currency/get-base-currency-id.ts); GRN service รับ tenant_id ไม่มี this.bu_code
