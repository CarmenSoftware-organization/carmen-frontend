# เลือกคลังทุกแถวที่เห็น (หน้าแก้ผู้ใช้) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** checkbox ที่หัวคอลัมน์ติ๊กของตารางคลัง (โหมดแก้) ติ๊ก/เอาติ๊กออก ทุกแถวที่เห็นอยู่ในครั้งเดียว

**Architecture:** แก้ `header` ของ `assignColumn` ใน `LocationsView` ให้ render `Controller` ของ `location_ids` แล้วคิดสถานะ tri-state จาก `rows` (แถวที่ผ่านตัวกรองชนิด + ค้นแล้ว) — ไม่มีไฟล์ใหม่ ไม่แตะ `buildUserPatch`

**Tech Stack:** React 19 · react-hook-form `Controller` · TanStack Table · Radix `Checkbox` (รองรับ `"indeterminate"` แล้ว) · use-intl

**Spec:** `docs/superpowers/specs/2026-12-03-user-location-select-visible-design.md`

## Global Constraints

- แถวที่ถูกกรอง/ค้นซ่อน ต้องไม่ถูกแตะ
- มีเฉพาะโหมดแก้ (`assignColumn` ถูกใส่เฉพาะ `!isDisabled` อยู่แล้ว)
- ข้อความใหม่ผ่าน i18n ครบทั้ง `messages/en.json` และ `messages/th.json`
- ข้ามขั้นเขียนเทสต์ (ความชอบของผู้ใช้) — ยังรัน typecheck + lint

## Review Focus

1. ค้นแล้วติ๊กหัว → ล้างช่องค้น: แถวที่เคยซ่อนต้องยังไม่ถูกติ๊ก
2. ติ๊กไว้บางแถว (นอกตัวกรอง) แล้วกรองชนิดอื่น: หัวต้องสะท้อนเฉพาะแถวที่เห็น ไม่ใช่ทั้งฟอร์ม
3. กดหัวตอนครบ → เอาออกเฉพาะแถวที่เห็น คลังที่ติ๊กไว้นอกตัวกรองต้องอยู่ครบ
4. union ต้องไม่สร้าง id ซ้ำใน `location_ids` (count หัว section ต้องไม่เกินจริง)
5. ค้นจนไม่เหลือแถว → หัว disabled ไม่ใช่ checked (every() ของ array ว่างเป็น true)

---

### Task 1: checkbox หัวคอลัมน์เลือกแถวที่เห็น

**Files:**
- Modify: `routes/system-admin/user/user-assigned-locations.tsx` (`assignColumn` ใน `useMemo` columns ~บรรทัด 274–306 และ deps ~บรรทัด 382)
- Modify: `messages/en.json`, `messages/th.json` (namespace `systemAdmin.user` ข้าง `noLocationsMatchFilter`)

**Interfaces:**
- Consumes: `rows: LocationRow[]` (memo ใน `LocationsView`), `form.control`, field `location_ids: string[]`
- Produces: คีย์ i18n `systemAdmin.user.selectAllVisibleLocations`

- [ ] **Step 1: เพิ่มคีย์ i18n**
  - en: `"selectAllVisibleLocations": "Select all shown locations"`
  - th: `"selectAllVisibleLocations": "เลือกคลังทุกแถวที่แสดง"`

- [ ] **Step 2: แก้ `header` ของ `assignColumn`** จาก `""` เป็นฟังก์ชันที่ render `<Controller control={form.control} name="location_ids">` แล้วใน render:
  - `visibleIds = rows.map(r => r.id)`; `selected = new Set(field.value)`; `n = visibleIds.filter(id => selected.has(id)).length`
  - `checked = visibleIds.length > 0 && n === visibleIds.length ? true : n > 0 ? "indeterminate" : false`
  - `disabled={visibleIds.length === 0}`, `aria-label={tu("selectAllVisibleLocations")}`
  - `onCheckedChange`: ถ้า `checked === true` → `field.onChange(field.value.filter(id => !visibleSet.has(id)))` ไม่งั้น → `field.onChange([...new Set([...field.value, ...visibleIds])])`
  - เพิ่ม `rows` และ `tu` เข้า deps ของ `useMemo` columns (ไฟล์เป็น `"use no memo"` — deps ต้องครบเอง)

- [ ] **Step 3: ตรวจ static**
  Run: `bun run typecheck && bunx eslint routes/system-admin/user/user-assigned-locations.tsx`
  Expected: ไม่มี error

- [ ] **Step 4: ตรวจมือในเบราว์เซอร์** ที่ `/system-admin/user/:id` → Edit: ไล่ Review Focus 1–5 ครบ, กด Save แล้ว payload `{add, remove}` ตรงกับที่ติ๊ก

- [ ] **Step 5: Commit**
```bash
git add routes/system-admin/user/user-assigned-locations.tsx messages/en.json messages/th.json
git commit -m "feat(user): ติ๊กหัวคอลัมน์เลือกคลังทุกแถวที่เห็นในหน้าแก้ผู้ใช้"
```
