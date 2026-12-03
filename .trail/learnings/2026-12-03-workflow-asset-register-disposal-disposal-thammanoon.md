---
title: Workflow ของ Asset Register และ Disposal ตั้งค่าได้ก่อนมีตัวเอกสาร และ Disposal เลือกยอดที่ใช้ตัดสินสายอนุมัติได้สามแบบ
author: Thammanoon
date: 2026-12-03
branch: feature/asset-workflow-types
cost: { minutes: 6, tokens: 85242 }
id: l-2afac05b
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/plans/2026-12-03-asset-workflow-types.md
  - docs/superpowers/specs/2026-12-03-asset-workflow-types-design.md
---

## Decided
- 2026-12-03 ผู้ใช้สั่งให้วางการตั้งค่า workflow ให้ครบทุกเอกสารบัญชีก่อน แล้วค่อยสร้างตัวเอกสาร: เพิ่มชนิด asset_register / asset_disposal ทั้งที่ backend ยังไม่มีตารางสินทรัพย์
- เพิ่มตามแบบเดียวกับ ar_receipt ทุกจุด ส่วนที่ต้องค้นตารางเอกสารให้คืน "ไม่มีใบ" ไปก่อน
- ผู้ใช้สั่งว่ายอดที่ใช้แยกสายอนุมัติของ Disposal ต้องเป็นตัวเลือกในเงื่อนไข มีสามแบบ: NBV, ราคาขาย และราคาทุนเดิม ส่วน Register ใช้ราคาทุนรวม (total_amount ตั้งป้ายใหม่ว่า Acquisition cost)

## Tried and ruled out
- รวม endpoint รายการ workflow ที่แยกต่อชนิดให้เป็นตัวเดียวที่รับชนิดเป็นพารามิเตอร์: ต้องแตะทั้ง 8 ชนิดเดิม และต้องแก้ allowlist/permission ทุก env ใหญ่เกินงานนี้ ควรแยกไปเป็นงานของมันเอง

## Watch out
- ตัวประเมิน routing ของ backend อ่าน requestData[field] โดยไม่ตรวจค่า ถ้าเอกสารไม่ได้ส่ง field ที่เงื่อนไขเลือกไว้ เงื่อนไขจะเป็นเท็จโดยไม่มี error (category ก็เป็นแบบนี้อยู่) ตอนทำเอกสารสินทรัพย์จริง ต้องส่ง net_book_value, proceeds_amount, cost_amount และ total_amount ให้ครบ
- เมนู workflow ทุกชนิดผูก license system_admin.workflow ห้ามผูก accounting.asset ไม่งั้น BU ที่ไม่ได้ซื้อ asset จะโดนล็อก

In the code:
- spec docs/superpowers/specs/2026-12-03-asset-workflow-types-design.md · plan docs/superpowers/plans/2026-12-03-asset-workflow-types.md
- BE stub entries ติดป้าย TODO(asset-doc) ใน apps/micro-business/src/master/workflows/workflows.service.ts
- api_name ใหม่ workflow.findAllAssetRegister / workflow.findAllAssetDisposal ต้อง allowlist ก่อนขึ้น FE
