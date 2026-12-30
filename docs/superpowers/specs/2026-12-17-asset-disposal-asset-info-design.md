# Asset Disposal: แสดงข้อมูลทรัพย์สินบนใบ (design สั้น)

อนุมัติ 2026-12-17 · ข้อ 1 ในรายการ "ยังขาด" ของ https://claude.ai/artifact/DqjCsbfZQ7KFj1LYkBp282

## เจตนา

ใบ Disposal ตอนนี้โชว์แค่ชื่อทรัพย์สิน ผู้ใช้ไม่เห็นว่ากำลังจำหน่ายชิ้นไหน อยู่ที่ไหน ใครถือ
FRD Disposal ส่วนที่ 1 มีข้อมูลทรัพย์สินแบบอ่านอย่างเดียว เป้าหมายคือกันจำหน่ายผิดชิ้น

## เป้าหมาย / ไม่ใช่เป้าหมาย

- การ์ด "ทรัพย์สิน" อ่านอย่างเดียว ทั้งใบที่บันทึกแล้วและใบใหม่ (ขึ้นทันทีหลังเลือกทรัพย์สิน)
- ช่อง: Asset No., Register (ลิงก์ไปหน้า Register), Asset Name, Category, Location, Department, Holder, Serial No., Acquire Date, Unit
- ไม่ใช่เป้าหมาย: ทุน/ค่าเสื่อม/NBV (อยู่ใน Disposal Summary แล้ว) · snapshot ค่าลงใบ Disposal · เปลี่ยนหน้า list

## Approaches

- **Backend ส่งข้อมูลเพิ่ม (เลือก)** — join `tb_asset → tb_asset_register` ใน response ของใบ (findOne/findAll) และ preview
- FE ดึงจากหน้า Register เอง — ทำไม่ได้กับใบที่บันทึกแล้ว เพราะใบไม่มี register id

## การตัดสินใจ

- Location / Department / Holder = ค่าปัจจุบันของใบ Register (หลังโอนเห็นค่าใหม่) ไม่ snapshot — ตาม FRD และไม่ต้องเปลี่ยนตาราง
- ใช้ `location_code/name`, `department_code/name`, `holder_name`, `acquire_date`, `unit_name`, `code`, `id` ของ `tb_asset_register` และ `serial_no` ของ `tb_asset`
- ช่องใหม่ทั้งหมด optional/nullable — FE แสดง "—" เมื่อไม่มีค่า ทำให้ FE ขึ้นก่อน BE ได้โดยไม่พัง
- ไม่มี api_name ใหม่ → ไม่ต้องแก้ allowlist · ลำดับ deploy: BE (micro-business + gateway swagger) ก่อน FE
- micro-business parse ด้วย `AssetDisposalResponseSchema` (zod ตัดคีย์ที่ไม่รู้จัก) จึงต้องเพิ่มช่องใน schema ด้วย gateway ส่งผ่านตรง แก้แค่ swagger

## ที่เหลือให้ผู้ทำตัดสิน

- ตำแหน่งการ์ด: ระหว่างการ์ด Disposal กับ Proceeds and Accounts · ใช้ `Cell`/grid แบบเดียวกับการ์ดอื่นในหน้า
