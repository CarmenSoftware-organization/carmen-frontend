---
title: "เทียบหน้าจอทรัพย์สินกับ FRD: เปิด mockup HTML ผ่าน local server แล้วเรียกฟังก์ชันในหน้าเพื่อเปิดแต่ละ state"
author: Thammanoon
date: 2026-12-17
branch: docs/asset-ui-gap-review
cost: { minutes: 16, tokens: 349944 }
id: l-89973007
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/plans/2026-12-17-asset-ui-gap-review.md
  - docs/superpowers/specs/2026-12-17-asset-ui-gap-review-design.md
---

## Decided
2026-12-17 ตรวจ UI ทรัพย์สินเทียบหน้าจอตัวอย่าง FRD ใน Drive ผลอยู่ใน Claude Doc https://claude.ai/artifact/DqjCsbfZQ7KFj1LYkBp282 (ป้าย ตรงกัน / ต่างโดยตั้งใจ / ยังขาด อ้างหัวข้อใน gap analysis เดิม)

## Watch out
- mockup HTML ของ FRD ซ่อน state ไว้ใน JS: ต้องเรียกฟังก์ชันของหน้าเองจึงจะเห็นแท็บ/dialog (เช่น openAssetDetail, switchDetailTab('depre'|'location'|'count'), openTransferModal, openDisposalScreenModal, selectCreateMode('multiple'), openBatchDisposalModal, openGroupDetail) ไม่งั้นถ่ายได้แค่หน้าแรก
- บัญชีที่ login อยู่ใน Chrome ตอนนั้น (Admin Torres) เห็นแค่ BU ของ ZEBRA ไม่มี T02 — ZB1 มีใบ Register/Disposal/Group ทดสอบอยู่ แต่ไม่มีบรรทัด Pre-Register และไม่มีใบ Disposal ที่ post แล้ว
- ใบ Disposal มีช่อง Quantity แต่ขึ้นเฉพาะทรัพย์สินแบบ lot — อย่าสรุปจากภาพใบ unit ว่าไม่มี

In the code:
- Drive file id ของ mockup: pre-register 14YE6Rovs91EgoshFiBaAq3n5-_NOxa6J, register 1fu9sCZ2q-1IDaV_UmdxMrWtZKuXuWybx, disposal 1PdRTRd8bRmM7oAbMkvpvesptvoc_0VH9, group 1RIdi0wmXZKhJhKGECN77mQWGcMbM5epg
- เปิดผ่าน `python3 -I -m http.server` (file:// ใช้ไม่ได้กับ Chrome extension)
- spec: docs/superpowers/specs/2026-12-17-asset-ui-gap-review-design.md
