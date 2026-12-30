# PO Send Permission Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> **ข้ามขั้นตอนเขียน/รันเทสต์** (ความต้องการของผู้ใช้): implement → type-check/lint → commit · ห้ามสร้างไฟล์ `*.test.ts` ใหม่

**Goal:** เฉพาะ role ที่มีสิทธิ์ `procurement.purchase_order.send` เท่านั้นที่ส่งอีเมล PO หรือกด Mark as sent (Approved → Sent/Printed) ได้

**Architecture:** backend เพิ่ม action `send` ใน permission catalog แล้วใส่ `@Permission` ที่ endpoint `send-email` + `mark-sent` (ด่านจริง) · FE ซ่อนปุ่มด้วย `useCan()` และเพิ่มปุ่ม Mark as sent ที่เรียก endpoint `mark-sent` ที่ backend มีอยู่แล้ว

**Tech Stack:** NestJS gateway + Prisma seed (carmen-turborepo-backend) · React 19 + TanStack Query + use-intl (carmen-frontend)

**Spec:** `docs/superpowers/specs/2026-12-14-po-send-permission-design.md`

## Global Constraints

- permission key: `procurement.purchase_order.send` (resource `procurement.purchase_order`, action `send`)
- ปุ่ม Mark as sent: เฉพาะ `po_status === "approved"` · วาง inline ในแถบเครื่องมือ ห้ามยุบเข้าเมนู ⋯
- Print ไม่เปลี่ยนสถานะ และไม่ต้องใช้สิทธิ์ `send`
- commit message ภาษาไทย · branch `feature/po-send-permission` ทั้งสองรีโป (backend: แตกจาก `main` ล่าสุด)
- admin ของ BU bypass ทุกสิทธิ์อยู่แล้ว (`useCan` / PermissionGuard) — ไม่ต้องทำอะไรเพิ่ม

## Review Focus

1. ผู้ใช้ไม่มีสิทธิ์เรียก `POST .../send-email` หรือ `.../mark-sent` ตรง ๆ → ต้องได้ 403 (ตรวจด้วย curl ใน Task 1 step 5)
2. `bun run db:check.endpoint-permission` ต้องไม่รายงาน `procurement.purchase_order:send` เป็น missing/orphan (Task 1 step 4)
3. กด Mark as sent แล้ว backend ตอบ 422 (มีคนเปลี่ยนสถานะไปก่อน) → ต้องเห็น error toast และหน้ารีเฟรชสถานะ ไม่ค้างว่าสำเร็จ (Task 3)
4. ผู้ใช้มีสิทธิ์แต่ใบเป็น partial/closed → ยังเห็น Send email แต่ไม่เห็น Mark as sent (Task 2/3)
5. หลัง mark sent สำเร็จ หัวเอกสาร, list และ activity sheet ต้องแสดงสถานะใหม่โดยไม่ต้อง refresh (invalidate keys ใน Task 3)

---

### Task 1: Backend — permission `send` + guard ที่สอง endpoint

**รีโป:** `../carmen-turborepo-backend` (สร้าง branch `feature/po-send-permission` จาก `main`)

**Files:**
- Modify: `packages/prisma-shared-schema-backstage/prisma/seed.permission.data.ts` (บล็อก `// procurement purchase order` ~บรรทัด 80)
- Modify: `packages/prisma-shared-schema-backstage/prisma/permission.route-map.ts` (`SUB_PATH_ACTION_OVERRIDES` ~บรรทัด 347)
- Modify: `apps/backend-gateway/src/application/purchase-orders/purchase-orders.controller.ts` (`markSent` ~1800, `sendEmailToVendor` ~2474)

**Interfaces:**
- Produces: permission string `procurement.purchase_order.send` ใน `permissions[]` ของ profile BU (FE ใช้ใน Task 2–3) · 403 จากสอง endpoint เมื่อไม่มีสิทธิ์

- [ ] **Step 1:** เพิ่ม seed `{ resource: 'procurement.purchase_order', action: 'send', description: 'Send purchase order to vendor (email / mark as sent)' }` ต่อจาก `create`
- [ ] **Step 2:** ใน `SUB_PATH_ACTION_OVERRIDES` เพิ่ม `'app:purchase-orders:send-email': 'send'` และ `'app:purchase-orders:mark-sent': 'send'` พร้อมคอมเมนต์ไทยสั้น ๆ (POST สองตัวนี้คือการส่งใบให้ผู้ขาย ไม่ใช่ create)
- [ ] **Step 3:** ใส่ `@Permission({ 'procurement.purchase_order': ['send'] })` ใต้ `@UseGuards(new AppIdGuard(...))` ของ `markSent` และ `sendEmailToVendor` · เพิ่ม `@ApiResponse({ status: 403, description: 'Missing procurement.purchase_order.send permission' })` ทั้งสองตัว
- [ ] **Step 4: Static checks**
  Run (ใน `packages/prisma-shared-schema-backstage`): `bun run check-types && bun run db:check.endpoint-permission`
  Expected: type ผ่าน · ไม่มี `procurement.purchase_order:send` ใน missing/orphan
  Run (ใน `apps/backend-gateway`): `bunx tsc --noEmit -p tsconfig.json`
  Expected: ไม่มี error
- [ ] **Step 5: Manual check (ถ้ามี gateway local :4000)** — seed permission ลง DB local (`bun run db:seed.permission`) แล้ว curl `POST /api/<bu>/purchase-orders/<id>/mark-sent` ด้วย token ผู้ใช้ non-admin ที่ไม่มีสิทธิ์ → 403 · ถ้า DB เป็น dev ร่วม (ดู memory: `:4000` = dev DB) **ถามผู้ใช้ก่อน seed**
- [ ] **Step 6: Commit**
  ```bash
  git add packages/prisma-shared-schema-backstage/prisma/seed.permission.data.ts packages/prisma-shared-schema-backstage/prisma/permission.route-map.ts apps/backend-gateway/src/application/purchase-orders/purchase-orders.controller.ts
  git commit -m "feat(purchase-order): เพิ่มสิทธิ์ procurement.purchase_order.send คุมการส่งอีเมลและ mark sent"
  ```

### Task 2: FE — คีย์สิทธิ์ `send` + ซ่อน Send email เมื่อไม่มีสิทธิ์

**Files:**
- Modify: `constant/permissions.ts:83`
- Modify: `routes/procurement/purchase-order/po-header.tsx:86` (`canSendEmail`)

**Interfaces:**
- Produces: `PERMISSIONS.procurement.purchase_order.send === "procurement.purchase_order.send"` · ตัวแปร `canSend: boolean` ใน `po-header.tsx` (= `can(PERMISSIONS.procurement.purchase_order.send)`) ที่ Task 3 ใช้ต่อ

- [ ] **Step 1:** เปลี่ยน `purchase_order: viewOnly("procurement.purchase_order")` เป็น `{ ...viewOnly("procurement.purchase_order"), send: "procurement.purchase_order.send" }` (คง `as const` ให้ type `Permission` รวมคีย์ใหม่)
- [ ] **Step 2:** ใน `po-header.tsx` เรียก `const { can } = useCan();` สร้าง `canSend` แล้ว `canSendEmail = canSend && !!purchaseOrder && SEND_EMAIL_STATUSES.includes(...)` · อัปเดตคอมเมนต์ JSDoc ใน `use-po-send-email.ts` ที่บอกว่าปุ่มซ่อนตามสถานะ ให้รวมสิทธิ์ด้วย
- [ ] **Step 3: Static checks** — `bun run typecheck && bunx eslint constant/permissions.ts routes/procurement/purchase-order/po-header.tsx` → ไม่มี error · ถ้า `constant/module-list.permission.test.ts` มีอยู่ ให้รัน `bun test:run constant/module-list.permission.test.ts` (เทสต์เดิมต้องยังผ่าน)
- [ ] **Step 4: Commit** — `git commit -m "feat(purchase-order): ซ่อนปุ่มส่งอีเมล PO เมื่อไม่มีสิทธิ์ procurement.purchase_order.send"`

### Task 3: FE — ปุ่ม Mark as sent

**Files:**
- Modify: `constant/api-endpoints.ts:553` — เพิ่ม `PURCHASE_ORDER_MARK_SENT: (buCode: string, id: string) => \`/api/proxy/api/${buCode}/purchase-orders/${id}/mark-sent\``
- Create: `routes/procurement/purchase-order/use-po-mark-sent.ts`
- Modify: `routes/procurement/purchase-order/po-header.tsx` (ปุ่ม + confirm dialog ต่อจากปุ่ม Send email)
- Modify: `messages/en.json`, `messages/th.json` (ใต้ `procurement.purchaseOrder`, ข้าง `sendEmail` ~บรรทัด 7476)

**Interfaces:**
- Consumes: `canSend` จาก Task 2
- Produces: `usePoMarkSent(id: string)` → `useApiMutation<void, unknown>` (POST ไม่มี body)

- [ ] **Step 1:** `usePoMarkSent` ทรงเดียวกับ `usePoSendEmail` · `invalidateKeys: [QUERY_KEYS.PURCHASE_ORDERS, QUERY_KEYS.ACTIVITY_LOGS_BY_RECORD]` · `errorMessage: "Failed to mark purchase order as sent"` (422 เข้า `<ApiErrorToaster />` มาตรฐาน) · ตรวจว่า invalidate `PURCHASE_ORDERS` ครอบ detail ด้วย (ดู `QUERY_KEYS` บรรทัด 211) ถ้าไม่ครอบให้เพิ่มคีย์ detail
- [ ] **Step 2:** i18n — `procurement.purchaseOrder.markSent`: `button` "Mark as sent" / "ทำเครื่องหมายว่าส่งแล้ว", `title` "Mark purchase order as sent?" / "ทำเครื่องหมายว่าส่งใบสั่งซื้อแล้ว?", `desc` "Use this when {poNo} reached the vendor without email — printed, faxed or by phone. The status changes to Sent/Printed." / "ใช้เมื่อ {poNo} ถึงผู้ขายโดยไม่ผ่านอีเมล เช่น พิมพ์ยื่นให้ ส่งแฟกซ์ หรือแจ้งทางโทรศัพท์ สถานะจะเปลี่ยนเป็น Sent/Printed", `success` "Purchase order marked as sent" / "เปลี่ยนสถานะเป็นส่งแล้ว" (ห้ามใส่ `{{}}` หรือ `<คำ>`)
- [ ] **Step 3:** ใน `po-header.tsx` ปุ่ม `variant="outline" size="sm"` ไอคอน `Send` (lucide) + `ToolbarLabel` แสดงเมื่อ `canSend && purchaseOrder.po_status === PO_STATUS.APPROVED` · `disabled={isPending || markSent.isPending}` · กดแล้วเปิด `ConfirmDialog` (`components/ui/confirm-dialog.tsx`) → ยืนยันเรียก `markSent.mutate(undefined, { onSuccess: toast.success(t("markSent.success")) })` · state เปิด/ปิดแบบเดียวกับ `showSendEmail`
- [ ] **Step 4: Static checks** — `bun run typecheck && bunx eslint routes/procurement/purchase-order constant/api-endpoints.ts` → ไม่มี error · `bun test:run components/ui/type-ladder.test.ts` ยังผ่าน
- [ ] **Step 5: Manual check (เบราว์เซอร์, `bun dev` ชี้ backend ที่มี Task 1)** — (a) admin: ใบ Approved เห็นปุ่ม → ยืนยัน → chip เปลี่ยนเป็น Sent/Printed, ปุ่มหาย, activity มี "Marked as sent to vendor" (b) non-admin ไม่มีสิทธิ์: ไม่เห็นทั้ง Send email และ Mark as sent (c) ใบ Partial: เห็น Send email ไม่เห็น Mark as sent · ตรวจทั้ง light/dark
- [ ] **Step 6: Commit** — `git commit -m "feat(purchase-order): ปุ่ม Mark as sent เปลี่ยนสถานะ Approved เป็น Sent/Printed"`

---

## Deploy (หลัง merge ทั้งสองรีโป — ทำโดยผู้ใช้/สั่งแยก)

1. deploy backend gateway
2. `bun run db:seed.permission` ราย env
3. ติ๊ก `procurement.purchase_order.send` ให้ role ที่ต้องการทุก BU ใน carmen-backstage
4. env ที่ไม่ใช่ `allow_all`: ตรวจว่า `purchaseOrder.markSent` อยู่ใน app allowlist (api_name ที่ไม่อยู่ใน allowlist = ผู้ใช้โดนเด้งออก)
5. deploy FE (`vercel --prod`)
