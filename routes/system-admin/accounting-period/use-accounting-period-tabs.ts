import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";
import { useCan } from "@/hooks/use-can";
import { useLicense } from "@/hooks/use-license";
import { PERMISSIONS } from "@/constant/permissions";
import type { AccountingPeriodModule } from "@/types/accounting-master";

export type AccountingPeriodTab = "gl" | AccountingPeriodModule;

const PERIOD_MODULES: readonly AccountingPeriodModule[] = ["ap", "ar", "asset"];

/**
 * แท็บของหน้า Accounting Period — เก็บใน URL `?tab=`
 * ค่าที่ไม่รู้จัก/ไม่มีสิทธิ์/ไม่มี license → กลับไป `gl`
 *
 * `licensedPeriodModules` = โมดูลที่ BU มี license (ตัดสินด้วย license อย่างเดียว ไม่ดูสิทธิ์ผู้ใช้)
 * ใช้ตัดสินว่า GL ปิดงวดได้เมื่อไหร่ · เมื่อ `enforced === false` ได้ครบ 3 โมดูล
 */
export function useAccountingPeriodTabs() {
  const [params, setParams] = useSearchParams();
  const { isLicensed } = useLicense();
  const { can } = useCan();

  // isLicensed เป็นฟังก์ชันใหม่ทุก render → key ด้วยสตริงของโมดูลที่มี license
  // เพื่อให้ array คงที่ (ตาราง GL memo คอลัมน์ตามมัน)
  const licensedKey = PERIOD_MODULES.filter((m) =>
    isLicensed(`accounting.config.${m}`),
  ).join(",");
  const licensedPeriodModules = useMemo(
    () =>
      (licensedKey ? licensedKey.split(",") : []) as AccountingPeriodModule[],
    [licensedKey],
  );

  const tabs: AccountingPeriodTab[] = [
    "gl",
    ...licensedPeriodModules.filter((m) =>
      can(PERMISSIONS.accounting.config[m].view),
    ),
  ];

  const raw = params.get("tab");
  const active: AccountingPeriodTab =
    tabs.find((t) => t === raw) ?? "gl";

  const setActive = useCallback(
    (tab: AccountingPeriodTab) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (tab === "gl") next.delete("tab");
          else next.set("tab", tab);
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  return { tabs, active, setActive, licensedPeriodModules };
}
