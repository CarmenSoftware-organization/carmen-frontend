# GL Budget list lazy load Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ตารางบรรทัดงบเรนเดอร์ทีละ 50 แถว แล้วแสดงเพิ่มเมื่อเลื่อนลงไปถึงท้ายตาราง

**Architecture:** slice `rows` ที่รวมกลุ่มและเรียงครบแล้วก่อนส่งเข้า `useReactTable` ส่วน `ListLoadMore` เพิ่มจำนวนที่แสดง และรีเซ็ตเมื่อ `selectedId` เปลี่ยน

**Tech Stack:** React 19, TanStack Table, use-intl

**Spec:** `docs/superpowers/specs/2026-11-30-gl-budget-lazy-load-design.md`

## Global Constraints
- ทำฝั่ง FE อย่างเดียว ไม่แตะ backend หรือ DataGrid กลาง
- ไม่เขียน test (ตามความต้องการของผู้ใช้) ให้รัน typecheck + lint แทน

## Review Focus
- ลบบรรทัดจนเหลือน้อยกว่าจำนวนที่แสดงอยู่: slice ต้องไม่พัง และ `hasMore` ต้องเป็น false
- เปลี่ยน revision หรือปี: ต้องกลับไปแสดง 50 แถวแรก
- `count` ที่ส่วนหัวกับ `recordCount` ต้องเป็นจำนวนทั้งหมด (`rows.length`) ไม่ใช่จำนวนที่ slice แล้ว
- ไม่มีแถวเลย: ไม่แสดง `ListLoadMore` และ empty state ยังแสดงเหมือนเดิม

---

### Task 1: แสดงบรรทัดงบทีละช่วง

**Files:**
- Modify: `routes/accounting/budget/budget-list.tsx` (`BudgetListBody`)
- Modify: `messages/th.json`, `messages/en.json` (`accounting.glBudget.loadedOf`)

- [ ] **Step 1:** เพิ่ม `const PAGE_SIZE = 50` กับ state `visible` ที่รีเซ็ตเป็น `PAGE_SIZE` เมื่อ `selectedId` เปลี่ยน (ใช้รูปแบบ "ปรับ state ระหว่าง render" ด้วย prevId ไม่ใช้ effect) แล้วส่ง `visibleRows = rows.slice(0, visible)` ให้ `useReactTable` (ต้อง useMemo เพราะไฟล์นี้ "use no memo")
- [ ] **Step 2:** วาง `<ListLoadMore>` ใต้ `<DataGridTable />` เมื่อ `rows.length > 0` ส่ง `loaded=visibleRows.length`, `hasMore=visible < rows.length`, `isLoadingMore=false`, `onLoadMore` เพิ่มทีละ `PAGE_SIZE` และ `label=t("loadedOf", { loaded, total: rows.length })`
- [ ] **Step 3:** เพิ่มคีย์ `loadedOf` ลงใน `accounting.glBudget`: th = `"แสดง {loaded} จาก {total}"` และ en = `"Showing {loaded} of {total}"`
- [ ] **Step 4:** รัน `bun run typecheck` และ `bunx eslint routes/accounting/budget/budget-list.tsx` ต้องผ่านโดยไม่มี error
- [ ] **Step 5:** commit
