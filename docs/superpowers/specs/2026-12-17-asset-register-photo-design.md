# Asset Register: รูปหลัก + แกลเลอรี (design สั้น)

2026-12-17 · ข้อ 2 ในรายการ "ยังขาด" ของ https://claude.ai/artifact/DqjCsbfZQ7KFj1LYkBp282

## เจตนา

FRD มีกล่อง Upload Photo ข้างฟอร์ม Register และรูปย่อใน list เพื่อให้ผู้ใช้จำของได้จากภาพ ไม่ใช่แค่รหัส
ผู้ใช้ขอให้เหมือนหน้า Recipe: รูปหลัก 1 รูป และเพิ่มรูปอื่นได้อีก

## เป้าหมาย / ไม่ใช่เป้าหมาย

- รูปต่อใบ Register สูงสุด 10 รูป หนึ่งรูปเป็นรูปหลัก · เพิ่ม / ลบ / ตั้งรูปหลัก / เลื่อนลำดับ ได้ทุกสถานะ รวมใบที่ post แล้ว (รูปไม่กระทบบัญชี) ยกเว้นใบ void
- หน้า Register: แกลเลอรีแบบ Recipe (รูปหลักใหญ่ + แถบรูปย่อ) · หน้า list: คอลัมน์รูปย่อของรูปหลัก
- ไม่ใช่รอบนี้: รูปใน dialog ลงทะเบียนจาก Pre-Register และ dialog Copy · รูปต่อชิ้น (tb_asset) · caption / alt text

## Approaches

- **endpoint แกลเลอรีแยก (เลือก)** — `PUT asset-register/:id/photos` full-sync แบบ Recipe ทำงานทุกสถานะ ไม่แตะ workflow / doc_version · แลกกับ api_name ใหม่ 1 ตัว
- ส่งแกลเลอรีไปกับการบันทึกใบ (แบบ Recipe ตรง ๆ) — ใบที่ post แล้วแก้รูปไม่ได้
- เก็บในคอลัมน์ `attachments` — รูปปนกับไฟล์แนบ ตั้งรูปหลัก/ลำดับยาก

## การตัดสินใจ

- ตาราง `tb_asset_register_photo` โครงเดียวกับ `tb_recipe_image` (file_token, sort_order, is_primary, audit, soft delete)
- gateway ทำแบบ `config_recipes`: multipart `gallery` (manifest JSON: `{id}` เก็บรูปเดิม / `{file_index}` รูปใหม่, `is_primary`) + `images` (ไฟล์) → อัปโหลด → micro sync → ลบไฟล์ที่หลุดออก · ล้มกลางทาง = ลบไฟล์ที่เพิ่งอัปโหลด
- findOne ส่ง `photos[] {id, url, is_primary, sort_order}` · findAll ส่ง `primary_photo {url} | null` · url = presigned 1 ชม. · ไม่ส่ง file_token ออกนอก gateway
- jpeg / png / webp ≤ 2 MB ต่อรูป (เท่า `lib/image-upload.ts`)
- สิทธิ์ `accounting.asset` update · api_name `asset-register.syncPhotos`
- FE: ทุกการกระทำในแกลเลอรี (เพิ่ม/ลบ/ตั้งหลัก/เลื่อน) บันทึกทันที ไม่ผูกกับปุ่ม Save ของใบ — เพราะใบที่ post แล้วไม่มีโหมดแก้ไข
- ใบใหม่ที่ยังไม่บันทึก: แกลเลอรีบอกให้บันทึกก่อน (ยังไม่มี id)
- ลำดับ deploy: migration → BE → allowlist `asset-register.syncPhotos` → FE

## ที่เหลือให้ผู้ทำตัดสิน

- ยกแกลเลอรีของ Recipe ขึ้นเป็นของกลางให้ทั้งสองโมดูลใช้ หรือทำของ asset เอง (ESLint ห้าม import ข้ามโมดูล)
- ตำแหน่งแกลเลอรีในหน้า Register และขนาดรูปย่อใน list
