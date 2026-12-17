# รวม Inventory Period เป็นแท็บในหน้า Accounting Period

วันที่: 2026-12-17 · ขนาดงาน: เล็กถึงกลาง ทำเฉพาะ FE แต่แตะโค้ดตรวจสิทธิ์ที่ใช้ร่วมกันทั้งแอป

## เจตนา

ย้ายหน้า Inventory Period (`/system-admin/inventory-period`) ไปเป็นแท็บ **Inventory** ในหน้า
Accounting Period (`/system-admin/accounting-period`) ให้เรื่องงวดทั้งหมดอยู่ในหน้าเดียว
รวมกันแค่ระดับ **หน้าจอ** เท่านั้น งวดสต๊อกยังใช้ปฏิทินของตัวเอง (`/inventory-periods`, `start_day`)
และปิดงวดผ่าน Period End ของ Inventory Management เหมือนเดิม

## เป้าหมาย / ไม่ใช่เป้าหมาย / ห้ามเกิด

- **เป้าหมาย:** หน้าเดียวมีแท็บ GL / AP / AR / Asset / Inventory · เมนูกับการ์ด landing ของ Inventory Period
  เหลือที่เดียว · ผู้ใช้ทุกคนที่เคยเข้าหน้า Inventory Period ได้ ยังเข้าได้เหมือนเดิม
- **ไม่ใช่เป้าหมาย:** แก้ BE · ให้งวดสต๊อกต้องปิดก่อน GL · ทำให้ปฏิทินสองชุดตรงกัน
- **ห้ามเกิด:** BU ที่ไม่มี license GL หรือผู้ใช้ที่มีแค่สิทธิ์ `system_admin.inventory_period.view`
  เข้าหน้าไม่ได้ (เจอ AccessDenied หรือเมนูหาย) · แท็บ GL หลุดให้คนที่ไม่มีสิทธิ์ GL เห็น

## วิธีที่พิจารณา (ระดับการรวม)

1. **รวมแค่หน้าจอ — เลือก** งาน FE ล้วน ความเสี่ยงต่ำ
2. รวมระดับข้อมูล (Inventory เป็นโมดูลในปฏิทิน GL ที่ต้องปิดก่อน GL แบบ Carmen4) — ตัดทิ้ง:
   วันตัดรอบของสองปฏิทินไม่ตรงกัน ต้องย้ายข้อมูลและแก้ BE
3. วางสถานะสต๊อกเป็นคอลัมน์ในตารางงวด GL — ตัดทิ้ง: แถวของสองปฏิทินเทียบกันไม่ได้

## วิธีที่พิจารณา (หน้าตาแท็บ Inventory)

- **A. ใช้กระดานหลายปีแบบเดิมทั้งชุด — เลือก** ช่วงงวดที่เปิดอยู่ (12 งวด มักคร่อมสองปี) ยังเห็นได้ในจอแรก
- B. ใช้ปุ่มเลือกปีร่วมกับ GL — ตัดทิ้ง: ต้องสลับปีไปมาเพื่อดูช่วงงวดที่เปิดอยู่

## วิธีที่พิจารณา (สิทธิ์เข้าหน้า)

`RouteGuard` / sidebar / landing ตรวจสิทธิ์จาก leaf ของ path (`findRouteLeaf`) ซึ่งผูกกับ
permission และ license ได้อย่างละหนึ่งค่า และไม่สนใจ `?tab=`

1. **leaf ผูกได้หลายชุดแบบ "ชุดใดชุดหนึ่ง" — เลือก**
2. ยอมให้คนที่มีแค่สิทธิ์ Inventory เข้าไม่ได้ — ตัดทิ้ง: ขัดกับข้อห้ามข้างบน
3. คงเมนู Inventory Period ไว้คู่กันด้วย — ตัดทิ้ง: หน้าซ้ำสองที่ ขัดกับเจตนาของงานนี้

## สิ่งที่ตัดสินแล้ว

### สิทธิ์ (โค้ดที่ใช้ร่วมกัน)

- เพิ่มฟิลด์ทางเลือกใน `ModuleDto` (`constant/module-list.ts`) เช่น
  `alsoAllow?: { permission: Permission; licenseFeature: string }[]`
  leaf **ผ่าน** เมื่อชุดหลัก (permission + license ของ leaf) ผ่าน **หรือ** ชุดใดชุดหนึ่งใน `alsoAllow`
  ผ่าน โดยแต่ละชุดต้องผ่านทั้ง license และ permission
- leaf `accountingPeriod` ได้ `alsoAllow: [{ permission: PERMISSIONS.system_admin.inventory_period.view, licenseFeature: "system_admin.inventory_period" }]`
- ทุกจุดที่อ่าน `leaf.permission` หรือ `isModuleLocked` ต้องใช้กติกาเดียวกัน ให้ไปเรียก helper ตัวเดียว:
  `components/route-guard.tsx`, `hooks/use-visible-modules.ts`, `components/sidebar/side-main.tsx`,
  `components/navbar/module-app.tsx`, `components/share/landing/landing-card.tsx`
- admin ข้าม permission ได้ แต่ข้าม license ไม่ได้ (เหมือนเดิม)
- leaf ที่ไม่ตั้ง `alsoAllow` ต้องทำงานเหมือนเดิมทุกอย่าง

### หน้า Accounting Period

- `useAccountingPeriodTabs` เพิ่มแท็บ `inventory` (อยู่ท้ายสุด) แสดงเมื่อมี license
  `system_admin.inventory_period` และ `can(PERMISSIONS.system_admin.inventory_period.view)`
- แท็บ `gl` แสดงเฉพาะเมื่อมี license และสิทธิ์ GL (ตอนนี้แสดงเสมอ) โมดูล AP/AR/Asset ตามกติกาเดิม
- แท็บแรกที่มองเห็นเป็นค่า default (ไม่ fix ไว้ที่ `gl`) เพื่อให้คนที่มีแค่สิทธิ์ Inventory เปิดแท็บ Inventory ทันที
- แถบบนของหน้าเปลี่ยนตามแท็บ: GL/AP/AR/Asset ใช้ปุ่มปีบัญชีกับ Generate Year ตามเดิม ส่วน Inventory
  ซ่อนสองอย่างนั้นแล้วแสดงปุ่ม ⋯ ของงวดสต๊อก (เติมรอบ / ส่งออก / พิมพ์) แทน และไม่แสดง `ClosePeriodPanel`
- เนื้อหาแท็บ Inventory ใช้ `InventoryPeriodBoard` เหมือนเดิม รวม empty state และ skeleton
- ย้ายไฟล์ใน `routes/system-admin/inventory-period/` มาไว้ใน `routes/system-admin/accounting-period/`
  (อยู่ใน module เดียวกัน ไม่ติดกฎ ESLint) แล้วลบโฟลเดอร์เดิม

### เส้นทางเดิม เมนู และ landing

- `/system-admin/inventory-period` และ `/system-admin/period` → `Navigate` ไปที่
  `/system-admin/accounting-period?tab=inventory` (replace)
- เอา leaf `inventoryPeriod` ออกจาก `constant/module-list.ts` และเอาการ์ดออกจาก
  `routes/system-admin/landing-types.ts`
- เพิ่มคีย์แปลแท็บ `systemAdmin.accountingPeriod.tabInventory` ทั้ง en/th
  คีย์ `systemAdmin.inventoryPeriod.*` เดิมยังใช้ต่อ

## ให้ผู้ลงมือตัดสินเอง

- ชื่อฟิลด์และรูปร่างของ helper ตรวจสิทธิ์ (ขอให้มีจุดเดียว)
- `usePermissionPrefix` อ่าน `leaf.permission` เพื่อหาคีย์ write ของหน้า ให้ตรวจว่ามีผลกับปุ่มเขียน
  บนหน้า Accounting Period ไหม ถ้ามีผล แท็บ Inventory ต้องไม่ใช้ prefix ของ GL
- เทสต์ที่มีอยู่ (`module-list.license-feature.test.ts`, `route-guard.test.tsx`, เทสต์ landing)
  ต้องผ่าน และแก้ตามการลบ leaf `inventoryPeriod`

## ตรวจด้วยมือ

- ผู้ใช้ที่มีสิทธิ์ GL + Inventory: เห็นครบ 5 แท็บ สลับแท็บแล้วแถบบนเปลี่ยนถูก
- ผู้ใช้ที่มีแค่สิทธิ์ Inventory: เห็นเมนู Accounting Period เข้าหน้าได้ เห็นแค่แท็บ Inventory
- เปิดลิงก์เดิม `/system-admin/inventory-period` แล้วไปที่แท็บ Inventory
