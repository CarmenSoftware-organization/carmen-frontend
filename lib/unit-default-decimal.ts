import {
  DEFAULT_QTY_DECIMALS,
  QTY_MAX_DECIMALS,
} from "@/components/ui/input/qty-decimals";
import { resolveBuConfigValue } from "@/lib/print-form-config";
import type { BusinessUnitDetail } from "@/types/business-unit";

/**
 * ทศนิยมตั้งต้นของหน่วยนับที่สร้างใหม่ — ตั้งราย BU ที่หน้า Company Profile (หมวด Number Formats)
 * registry คู่กันอยู่ที่ routes/system-admin/company-profile/company-profile-config-registry.ts
 *
 * เป็นแค่ค่าที่ฟอร์มสร้างหน่วยเริ่มให้ (components/share/unit-dialog.tsx) ผู้ใช้ยังแก้ได้ก่อนบันทึก
 * หน่วยที่มีอยู่แล้วเก็บ `decimal_place` ของตัวเอง เปลี่ยนค่านี้จึงไม่กระทบหน่วยเดิม
 */
export const UNIT_DEFAULT_DECIMAL_PLACE_KEY = "unit.default-decimal-place";

/** BU ที่ยังไม่เคยตั้ง — เท่ากับ default ของคอลัมน์ `tb_unit.decimal_place` ฝั่ง backend */
export const UNIT_DEFAULT_DECIMAL_PLACE = DEFAULT_QTY_DECIMALS;

/** ค่าที่ BU ตั้งไว้ — ไม่ได้ตั้ง / ไม่ใช่จำนวนเต็ม 0 ถึง `QTY_MAX_DECIMALS` = ค่าตั้งต้นของ registry */
export function resolveUnitDefaultDecimalPlace(
  config: BusinessUnitDetail["config"] | undefined,
): number {
  const raw = resolveBuConfigValue(config, UNIT_DEFAULT_DECIMAL_PLACE_KEY);
  if (raw === undefined) return UNIT_DEFAULT_DECIMAL_PLACE;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= QTY_MAX_DECIMALS
    ? n
    : UNIT_DEFAULT_DECIMAL_PLACE;
}
