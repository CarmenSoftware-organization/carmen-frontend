import { useMemo } from "react";
import { useLicense } from "@/hooks/use-license";
import type { AccountingPeriodModule } from "@/types/accounting-master";

const PERIOD_MODULES: readonly AccountingPeriodModule[] = ["ap", "ar", "asset"];

/**
 * โมดูลบัญชีย่อยที่ BU มี license (ตัดสินด้วย license อย่างเดียว ไม่ดูสิทธิ์ผู้ใช้)
 * ใช้ตัดสินว่า GL ปิดงวดได้เมื่อไหร่ · เมื่อ `enforced === false` ได้ครบ 3 โมดูล
 */
export function useLicensedPeriodModules(): AccountingPeriodModule[] {
  const { isLicensed } = useLicense();

  // isLicensed เป็นฟังก์ชันใหม่ทุก render → key ด้วยสตริงของโมดูลที่มี license
  // เพื่อให้ array คงที่ (ตารางที่ memo คอลัมน์ตามมัน)
  const licensedKey = PERIOD_MODULES.filter((m) =>
    isLicensed(`accounting.config.${m}`),
  ).join(",");
  return useMemo(
    () =>
      (licensedKey ? licensedKey.split(",") : []) as AccountingPeriodModule[],
    [licensedKey],
  );
}
