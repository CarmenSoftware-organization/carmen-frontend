import { useBusinessUnit } from "@/hooks/use-business-unit";
import { useProfile } from "@/hooks/use-profile";
import { resolveUnitDefaultDecimalPlace } from "@/lib/unit-default-decimal";

/**
 * ทศนิยมตั้งต้นของหน่วยนับใหม่ ของ BU ที่ใช้งานอยู่ (ตั้งที่หน้า Company Profile)
 * ระหว่างโหลด config / โหลดพลาด = ค่าตั้งต้นของ registry — cache อุ่นตั้งแต่เข้าแอปโดย
 * `BusinessUnitPrefetch` จึงแทบไม่เคยรอ
 */
export function useUnitDefaultDecimalPlace(): number {
  const { defaultBu } = useProfile();
  const { data: businessUnit } = useBusinessUnit(defaultBu?.id);
  return resolveUnitDefaultDecimalPlace(businessUnit?.config);
}
