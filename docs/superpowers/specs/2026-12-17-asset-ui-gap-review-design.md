# Asset: เทียบ UI ระหว่างหน้าจอตัวอย่าง FRD กับหน้าจริง (design สั้น)

## เจตนา

ผู้ใช้อยากเห็นว่าหน้าจอทรัพย์สินที่ทำไปแล้วต่างจากหน้าจอตัวอย่าง HTML ใน FRD (Drive โฟลเดอร์
`1__ux4JgeYZ-SZ6JTn_OLBFAZLA9bFLLU`) ตรงไหนบ้าง เป็นงานตรวจ ไม่ใช่งานแก้โค้ด
ต่อจาก gap analysis เชิงข้อมูล/กติกา (`2026-12-14-asset-frd-gap-analysis.md`) ซึ่งไม่ได้ดู UI

## เป้าหมาย / ไม่ใช่เป้าหมาย

- เป้าหมาย: ภาพคู่กันทุกหน้าจอ + ตารางความต่างที่ติดป้าย ตรงกัน / ต่างโดยตั้งใจ / ยังขาด
- ไม่ใช่เป้าหมาย: แก้ UI ในรอบนี้ (ข้อที่ "ยังขาด" จะเป็นงานถัดไปหลังผู้ใช้เลือก) · ไม่ตรวจกติกาคำนวณ (อยู่ในเอกสารเดิมแล้ว)
- anti-goal: ติดป้าย "ยังขาด" ให้สิ่งที่ตกลงแล้วว่าต่างจาก FRD — ต้องอ้างแถวในฉบับแชร์ Claude Doc
  (https://claude.ai/artifact/KafcX931kFzY7yePgP27cZ) ซึ่งเป็นต้นฉบับของข้อตกลง

## Approaches

- **A. ภาพคู่ + ตาราง (เลือก)** — เห็นเลย์เอาต์/ลำดับ/น้ำหนักปุ่มที่ตารางจับไม่ได้ ผู้ใช้อยาก "ดู" ความต่าง
- B. เทียบจาก source อย่างเดียว — เร็ว แต่ไม่เห็นเลย์เอาต์
- C. B แล้วถ่ายเฉพาะหน้าต่างมาก — ภาพไม่ครบ

## ขอบเขตหน้าจอ

| FRD (Drive) | หน้าจริง |
| --- | --- |
| `carmen_cloud_erp_pre_register_asset_screen_1_v1_5.html` | Pre-Register list + dialog ลงทะเบียน |
| `carmen_cloud_erp_asset_register_screen_2_v1_5.html` | Register list + detail (ทุกแท็บ) + Copy / Transfer / QR dialog |
| `carmen_cloud_erp_asset_disposal_screen_3_v1_2.html` | Disposal list + detail + Journal preview |
| `carmen_cloud_erp_asset_group_screen_4_v1_2.html` | Group list + detail |

ข้าม `asset_register_screen_2_v1_4.html` (อยู่ในโฟลเดอร์ Not Use) · Depreciation Run และ Asset Category/Location/Department ไม่มีหน้าจอตัวอย่าง จึงไม่อยู่ในรอบนี้

## วิธี (การตัดสินของผม แก้ได้)

- ดาวน์โหลด HTML ทั้ง 4 ไฟล์ลง scratchpad แล้วเปิดผ่าน local http server ใน Chrome ถ่ายทุก state ที่ mockup มี (แท็บ, dialog)
- หน้าจริง: `localhost:3000` ชี้ backend dev (`bun run dev:dev`) บน BU T02 ที่มีข้อมูลทรัพย์สิน
  (Vercel prod เปิดใน Chrome ไม่ได้) · ถ่ายที่ 1920×1080 ธีมสว่างขนาดเดียว
- ความต่างแต่ละแถว: ส่วนของหน้า · FRD · ของเรา · ป้าย · อ้างอิงข้อตกลง (ถ้า "ต่างโดยตั้งใจ")
- ผลลัพธ์: Claude Doc ฉบับใหม่ (ภาพ + ตาราง) แยกเป็นหัวข้อต่อโมดูล ปิดท้ายด้วยรายการ "ยังขาด" เรียงตามความสำคัญ
  ลิงก์กลับไปฉบับ gap analysis เดิม

## ที่เหลือให้ผู้ทำตัดสิน

- ถ้า T02 ไม่มีข้อมูลบาง state (เช่น Disposal ที่ post แล้ว) จะสร้างข้อมูลทดสอบไหม — ห้ามโพสต์บัญชีจริงโดยไม่ถามผู้ใช้ก่อน ให้ถ่ายหน้าว่างแล้วระบุไว้แทน

## ผลลัพธ์

Claude Doc: https://claude.ai/artifact/DqjCsbfZQ7KFj1LYkBp282 (2026-12-17) · ถ่ายบน BU ZB1 แทน T02 (บัญชีที่ login เข้าได้แค่ BU ของ ZEBRA)
