# Accounting Period — Inventory tab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ย้ายหน้า Inventory Period ไปเป็นแท็บ Inventory ของหน้า Accounting Period และให้หน้านั้นเข้าได้ด้วยสิทธิ์ GL **หรือ** สิทธิ์ Inventory

**Architecture:** เพิ่มฟิลด์ `alsoAllow` ใน `ModuleDto` และ helper ตรวจสิทธิ์ตัวเดียว (`leafAccess`) ที่ `annotate`/`markAll` (ต้นทางของ sidebar, launcher, landing) กับ `RouteGuard` ใช้ร่วมกัน · หน้า Accounting Period ได้แท็บ `inventory` ที่ใช้กระดานเดิม แถบบนเปลี่ยนตามแท็บ

**Tech Stack:** React 19 + React Router 7 · TanStack Query · use-intl · Vitest

**Spec:** `docs/superpowers/specs/2026-12-17-accounting-period-inventory-tab-design.md`

## Global Constraints

- FE เท่านั้น ห้ามแก้ BE หรือ endpoint
- leaf ที่ไม่ตั้ง `alsoAllow` ต้องทำงานเหมือนเดิมทุกอย่าง
- admin ข้าม permission ได้ ข้าม license และ hidden ไม่ได้
- แต่ละชุดใน `alsoAllow` ต้องผ่าน **ทั้ง** license และ permission
- คีย์ license ของ Inventory: `"system_admin.inventory_period"` · permission: `PERMISSIONS.system_admin.inventory_period.view`
- คีย์แปลใหม่: `systemAdmin.accountingPeriod.tabInventory` — en `"Inventory Period"`, th `"งวดสินค้าคงคลัง"` (ห้ามมี `{}` หรือ `<คำ>` ในข้อความ)
- ตาม CLAUDE.md ของผู้ใช้: **ข้ามขั้นเขียนเทสต์ใหม่** แต่เทสต์ที่มีอยู่ต้องผ่าน และต้องรัน `bun run typecheck` + `bunx eslint <files>` ทุก task · commit message เป็นภาษาไทย

## Review Focus

1. ผู้ใช้ที่มีแค่สิทธิ์ Inventory (ไม่มี GL) — เมนูไม่ล็อก/ไม่ denied, RouteGuard ไม่บล็อก, หน้าเปิดที่แท็บ Inventory และ **ไม่ยิง** `GET gl-periods` (ไม่งั้นได้ 403/toast)
2. BU ที่ไม่มี license GL แต่มี license Inventory — หน้าไม่ล็อก (admin ก็ต้องเข้าได้ผ่าน license Inventory)
3. feature GL ถูก `hidden` แต่ Inventory ไม่ — หน้าต้องไม่หาย (hidden เมื่อทุกชุดถูกซ่อนเท่านั้น)
4. `?tab=inventory` ที่ผู้ใช้ไม่มีสิทธิ์ Inventory → ตกไปแท็บแรกที่มองเห็น ไม่ใช่หน้าว่าง
5. ผู้ใช้มีสิทธิ์ทั้งสอง สลับแท็บไปมา — แถบบน (ปุ่มปี / Generate Year / ⋯) เปลี่ยนถูก และ dialog เติมรอบยังเปิดได้จาก empty state

---

### Task 1: กติกา "ชุดใดชุดหนึ่ง" ของสิทธิ์เมนู

**Files:**
- Modify: `constant/module-list.ts` (interface `ModuleDto` ~บรรทัด 93–115, leaf `accountingPeriod` ~914)
- Modify: `hooks/use-license.ts` (ใกล้ `isModuleLocked` บรรทัด 50)
- Modify: `hooks/use-visible-modules.ts` (`annotate`, `markAll`)
- Modify: `components/route-guard.tsx` (บรรทัด ~58–94)

**Interfaces:**
- Produces:
  - `ModuleDto.alsoAllow?: { permission: Permission; licenseFeature: string }[]`
  - `export function leafAccess(mod: ModuleDto, deps: { can: (p: Permission) => boolean; isLicensed: (k: string) => boolean; isHidden: (k: string) => boolean; isExpired: (k: string) => boolean }): { hidden: boolean; locked: boolean; denied: boolean; expired: boolean }` ใน `hooks/use-license.ts`

- [ ] **Step 1: เพิ่ม `alsoAllow` ใน `ModuleDto`** พร้อม JSDoc ภาษาไทยอธิบายว่าเป็นชุดสำรอง (license + permission คู่กัน) ใช้เมื่อหน้าเดียวรวมเนื้อหาของหลาย feature
- [ ] **Step 2: เขียน `leafAccess`** — สร้างรายการชุด = ชุดหลัก (`licenseFeatureOf(mod)`, `mod.permission`, `mod.viewableWhenExpired`) + ทุกชุดใน `alsoAllow`
  - `hidden` = ทุกชุดที่มี feature ถูก `isHidden` (ชุดไม่มี feature = ไม่ hidden)
  - ชุดหนึ่ง `locked` ตามกติกาเดียวกับ `isModuleLocked` · ชุดหนึ่ง `denied` = มี permission และ `!can(permission)`
  - ผลรวม: ถ้ามีชุดที่ไม่ locked และไม่ denied → `{locked:false, denied:false}` · ไม่งั้นถ้ามีชุดที่ไม่ locked → `denied:true, locked:false` · ไม่งั้น `locked:true` · `expired` = ชุดหลักล็อกเพราะหมดอายุ (ใช้เลือกข้อความใน RouteGuard)
  - leaf ไม่มี `alsoAllow` ต้องให้ผลตรงกับโค้ดเดิมทุกกรณี
- [ ] **Step 3: ใช้ `leafAccess` ใน `annotate` (ส่ง `can`) และ `markAll` (ส่ง `can: () => true`)** แทน `isHidden(feature)` / `!!mod.permission && !can(...)` / `isModuleLocked(...)` ของ leaf
- [ ] **Step 4: ใช้ `leafAccess` ใน `RouteGuard`** — `can` ที่ส่งเข้าไปคือ `(p) => isAdmin || can(p)` · ลำดับ hidden → locked → POS → denied เหมือนเดิม
- [ ] **Step 5: ตั้ง `alsoAllow` ให้ leaf `accountingPeriod`** ด้วยค่าใน Global Constraints
- [ ] **Step 6: ตรวจ**
  Run: `bun run typecheck && bun test:run hooks/ components/route-guard.test.tsx constant/`
  Expected: ผ่านทั้งหมด (ไม่มีเทสต์ใหม่ เทสต์เดิมพิสูจน์ว่า leaf ไม่มี `alsoAllow` ไม่เปลี่ยน)
- [ ] **Step 7: Commit** — `git commit -m "feat(menu): ให้รายการเมนูผูกสิทธิ์สำรองได้ (alsoAllow) และใช้กับ Accounting Period"`

### Task 2: แท็บ Inventory ในหน้า Accounting Period

**Files:**
- Move (`git mv`): `routes/system-admin/inventory-period/{inventory-period-board.tsx,inventory-period-phase.ts,use-inventory-period.ts}` → `routes/system-admin/accounting-period/`
- Create: `routes/system-admin/accounting-period/use-inventory-period-view.tsx` (แทน `inventory-period-component.tsx` ซึ่งลบทิ้ง)
- Modify: `routes/system-admin/accounting-period/use-accounting-period-tabs.ts`, `accounting-period-page.tsx`
- Modify: `hooks/use-accounting-master.ts:112` (`useGlPeriods`)
- Modify: `messages/en.json`, `messages/th.json` (บล็อก `systemAdmin.accountingPeriod` ~บรรทัด 5056)

**Interfaces:**
- Consumes: leaf `accountingPeriod` จาก Task 1 (ไม่เรียกตรง)
- Produces:
  - `AccountingPeriodTab = "gl" | AccountingPeriodModule | "inventory"`
  - `useAccountingPeriodTabs(): { tabs; active; setActive; licensedPeriodModules }` — `active` ตกไป `tabs[0]` เมื่อ `?tab=` ไม่อยู่ใน `tabs`; `setActive(tabs[0])` ลบ `?tab=`
  - `useInventoryPeriodView(enabled: boolean): { actions: ReactNode; body: ReactNode }`
  - `useGlPeriods(options?: { enabled?: boolean })`

- [ ] **Step 1: ย้ายไฟล์ด้วย `git mv`** และแก้ import ที่ relative
- [ ] **Step 2: `useInventoryPeriodView`** — ยกเนื้อหาจาก `InventoryPeriodComponent` มาแบ่งเป็น `actions` (ปุ่ม ⋯: เติมรอบ / ส่งออก / พิมพ์) และ `body` (error → `ErrorState`, loading → skeleton, ว่าง → `EmptyComponent` พร้อมปุ่มเติมรอบ, ไม่ว่าง → `InventoryPeriodBoard`, ต่อท้ายด้วย `ConfirmDialog`) · `useInventoryPeriodAll(undefined, { enabled })` · ลบ `inventory-period-component.tsx` กับ `inventory-period.route.tsx`
- [ ] **Step 3: แท็บ** — `gl` อยู่ใน `tabs` เมื่อ `isLicensed("accounting.config.gl") && can(PERMISSIONS.accounting.config.gl.view)` · AP/AR/Asset ตามเดิม · `inventory` ท้ายสุดเมื่อ `isLicensed("system_admin.inventory_period") && can(PERMISSIONS.system_admin.inventory_period.view)` · คงพฤติกรรม `licensedPeriodModules` เดิม
- [ ] **Step 4: หน้า** — `useGlPeriods({ enabled: tabs.some(t => t !== "inventory") })` · `useInventoryPeriodView(active === "inventory")` · เมื่อ `active === "inventory"`: `toolbar` ไม่แสดง, `actions` = `inventory.actions`, เนื้อหาแท็บ = `inventory.body` (ไม่มี `ClosePeriodPanel`) · แท็บอื่นเหมือนเดิม · เพิ่ม `inventory: "tabInventory"` ใน `TAB_LABEL_KEY`
- [ ] **Step 5: คีย์แปล** `tabInventory` ทั้ง en/th ตาม Global Constraints
- [ ] **Step 6: ตรวจ**
  Run: `bun run typecheck && bunx eslint routes/system-admin/accounting-period hooks/use-accounting-master.ts && bun test:run routes/system-admin lib/__tests__`
  Expected: ผ่าน, ไม่มี error ข้ามโมดูล
- [ ] **Step 7: Commit** — `git commit -m "feat(accounting-period): เพิ่มแท็บ Inventory ใช้กระดานงวดสต๊อกเดิม"`

### Task 3: เส้นทางเดิม เมนู และ landing

**Files:**
- Modify: `routes/router.tsx:758-772`
- Modify: `constant/module-list.ts` (ลบ leaf `inventoryPeriod` ~บรรทัด 921–927)
- Modify: `routes/system-admin/landing-types.ts:~100` (ลบการ์ด `inventoryPeriod`)
- Modify: เทสต์/คีย์แปลที่อ้าง `inventoryPeriod` ของเมนูหรือ landing ที่พังจากการลบ (หาด้วย `grep -rn "inventoryPeriod" constant routes/system-admin components messages`)

- [ ] **Step 1: router** — `inventory-period` และ `period` → `<Navigate to="/system-admin/accounting-period?tab=inventory" replace />` · ลบ lazy import ของ route เดิม
- [ ] **Step 2: ลบ leaf และการ์ด landing** — ไม่ลบคีย์แปล `systemAdmin.inventoryPeriod.*` (แท็บยังใช้) ลบเฉพาะคีย์ชื่อเมนู/การ์ดที่ไม่มีผู้ใช้แล้ว
- [ ] **Step 3: ตรวจ**
  Run: `bun run typecheck && bunx eslint routes/router.tsx constant/module-list.ts routes/system-admin/landing-types.ts && bun test:run`
  Expected: ผ่านทั้งชุด (ถ้าเทสต์เดิมแดงเพราะนับจำนวนการ์ด/leaf ให้แก้ตัวเลขในเทสต์นั้น ไม่เขียนเทสต์ใหม่)
- [ ] **Step 4: Commit** — `git commit -m "refactor(system-admin): redirect หน้า Inventory Period เดิมไปแท็บใหม่ และเอาเมนู/การ์ดออก"`
- [ ] **Step 5: ตรวจด้วยมือ (เสนอให้ผู้ใช้)** บน `localhost:3000` ตามหัวข้อ "ตรวจด้วยมือ" ใน spec และ Review Focus 1, 4, 5
