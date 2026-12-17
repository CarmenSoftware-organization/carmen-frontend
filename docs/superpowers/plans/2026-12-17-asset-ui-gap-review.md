# Asset UI gap review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Claude Doc ที่วางภาพหน้าจอตัวอย่าง FRD คู่กับหน้าจริงของโมดูลทรัพย์สิน พร้อมตารางความต่างติดป้าย

**Architecture:** งานตรวจ ไม่แตะโค้ดแอป · ถ่ายภาพ mockup HTML (เปิดผ่าน local http server) และหน้าจริง (`localhost:3000` → backend dev) ด้วย Chrome แล้วเทียบทีละโมดูล รวมผลเป็น Claude Doc

**Tech Stack:** Google Drive MCP (download) · `python3 -m http.server` · claude-in-chrome · Claude Docs MCP (upload รูป + batch)

**Spec:** `docs/superpowers/specs/2026-12-17-asset-ui-gap-review-design.md`

## Global Constraints

- ป้ายมี 3 ค่าเท่านั้น: `ตรงกัน` / `ต่างโดยตั้งใจ` / `ยังขาด`
- `ต่างโดยตั้งใจ` ต้องอ้างแถวในฉบับแชร์ https://claude.ai/artifact/KafcX931kFzY7yePgP27cZ (ต้นฉบับข้อตกลง) หรือใน `docs/superpowers/specs/2026-12-14-asset-frd-gap-analysis.md`
- viewport 1920×1080 ธีมสว่าง · BU T02
- ห้ามสร้าง/โพสต์/void เอกสารบัญชีบน dev โดยไม่ถามผู้ใช้ — state ที่ไม่มีข้อมูลให้ระบุว่า "ไม่มีข้อมูลบน T02"
- ไฟล์ชั่วคราวทั้งหมดอยู่ใต้ `/private/tmp/claude-501/s/329258879017/scratchpad/asset-ui-gap/` (mockup ในโฟลเดอร์ `frd/` แยกจากสคริปต์)
- ข้อความในเอกสารเป็นภาษาไทย

## Review Focus

- mockup มีหลาย state ซ่อนอยู่ใน HTML ตัวเดียว (แท็บ/modal ที่ต้องคลิก) — ต้องไล่ทุก state ไม่ใช่แค่ภาพแรก
- ความต่างที่ตกลงแล้ว (workflow, เลขเอกสาร, สถานะ PENDING/REGISTERED) ถูกติดป้าย `ยังขาด` ผิด
- หน้าเราที่ซ่อนปุ่มตามสิทธิ์ — ถ่ายด้วยบัญชีที่มีสิทธิ์ครบ ไม่งั้นนับปุ่มหายเป็น gap ผิด
- Radix menu/pagination คลิกด้วย ref ไม่ติด (ดู memory radix-menu-browser-automation) — ใช้ javascript_tool ถ้าคลิกไม่ทำงาน
- ภาพไม่ขึ้นใน Claude Doc ถ้าไม่ upload ตาม `topic.uploads` ก่อนอ้างอิง

---

### Task 1: ถ่ายภาพ mockup FRD ทุก state

**Files:**
- Create: `.../scratchpad/asset-ui-gap/frd/*.html` (ดาวน์โหลด)
- Create: `.../scratchpad/asset-ui-gap/shots/frd-<module>-<state>.png`

Drive file ids: pre-register `14YE6Rovs91EgoshFiBaAq3n5-_NOxa6J` · register `1fu9sCZ2q-1IDaV_UmdxMrWtZKuXuWybx` · disposal `1PdRTRd8bRmM7oAbMkvpvesptvoc_0VH9` · group `1RIdi0wmXZKhJhKGECN77mQWGcMbM5epg`

- [ ] ดาวน์โหลด 4 ไฟล์ด้วย `download_file_content` ลง `frd/`
- [ ] grep ใน HTML หา state ที่สลับได้ (tab, modal, `onclick`) แล้วจดรายการ state ต่อไฟล์
- [ ] รัน `python3 -I -m http.server 8765 --directory <frd dir>` แบบ background
- [ ] เปิดแต่ละไฟล์ใน Chrome ที่ 1920×1080 ถ่ายทุก state ในรายการ (zoom ส่วนที่อ่านไม่ออก)
- Done เมื่อ: ทุก state ในรายการมีภาพ

### Task 2: ถ่ายภาพหน้าจริง

**Files:** Create `.../shots/ours-<module>-<state>.png`

- [ ] เช็กว่ามี dev server อยู่แล้วหรือไม่ (`lsof -i :3000`); ถ้าไม่มี `bun run dev:dev` แบบ background
- [ ] login บัญชีที่มีสิทธิ์ asset เต็ม บน T02 (ถ้าไม่มีบัญชีให้ถามผู้ใช้)
- [ ] ถ่าย state ที่คู่กับรายการจาก Task 1: `/accounting/asset/pre-register`, register list + detail (ทุกแท็บ, Copy/Transfer/QR dialog), disposal list + detail (+ Journal preview), group list + detail
- Done เมื่อ: ทุก state ของ FRD มีภาพคู่ หรือมีบันทึก "ไม่มีข้อมูลบน T02" / "ไม่มีหน้านี้"

### Task 3: ตารางความต่างต่อโมดูล

**Files:** Create `.../asset-ui-gap/findings-<module>.md` (4 ไฟล์)

แถว: `ส่วนของหน้า | FRD | ของเรา | ป้าย | อ้างอิง`

- [ ] ต่อโมดูล: เทียบภาพคู่ + อ่าน HTML mockup กับไฟล์ route ใน `routes/accounting/asset/` เพื่อจับช่อง/คอลัมน์/ปุ่ม/แท็บ/KPI/ตัวกรองให้ครบ
- [ ] ติดป้ายทุกแถว; แถว `ต่างโดยตั้งใจ` ต้องมีอ้างอิง
- Done เมื่อ: 4 ไฟล์ ไม่มีแถวไร้ป้าย

### Task 4: Claude Doc

- [ ] อ่าน `guide(["topic.index","topic.uploads"])`
- [ ] สร้าง doc ชื่อ "Asset: เทียบ UI กับหน้าจอ FRD" — ส่วนนำ (ขอบเขต, ความหมายป้าย, ลิงก์ฉบับ gap analysis เดิม) → 4 หัวข้อโมดูล (ภาพคู่ + ตาราง) → "สิ่งที่ยังขาด" เรียงตามความสำคัญ
- [ ] เปิดอ่าน doc ที่ได้ ยืนยันว่ารูปขึ้นครบ
- Done เมื่อ: ได้ลิงก์ doc

### Task 5: ปิดงาน

- [ ] เติมลิงก์ doc ในบรรทัดท้าย spec
- [ ] หยุด http server ที่เปิดเอง (และ dev server ถ้าเปิดเอง)
- [ ] commit spec + plan: `docs(asset): แผนเทียบ UI ทรัพย์สินกับหน้าจอ FRD` (ถามผู้ใช้เรื่อง branch ก่อน เพราะอยู่บน main)
