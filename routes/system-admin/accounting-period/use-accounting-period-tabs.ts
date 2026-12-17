import { useCallback } from "react";
import { useSearchParams } from "react-router";
import { useLicense } from "@/hooks/use-license";
import { useCan } from "@/hooks/use-can";
import { useLicensedPeriodModules } from "@/hooks/use-licensed-period-modules";
import { PERMISSIONS } from "@/constant/permissions";
import type { AccountingPeriodModule } from "@/types/accounting-master";

export type AccountingPeriodTab = "gl" | AccountingPeriodModule | "inventory";

/**
 * แท็บของหน้า Accounting Period — เก็บใน URL `?tab=`
 * ค่าที่ไม่รู้จัก/ไม่มีสิทธิ์/ไม่มี license → กลับไปแท็บแรกที่เข้าได้ (`tabs[0]`)
 * `gl` ต้องมี license + สิทธิ์ดู GL · `inventory` ต่อท้ายเมื่อมี license + สิทธิ์ของ inventory period
 *
 * `licensedPeriodModules` = โมดูลที่ BU มี license (ตัดสินด้วย license อย่างเดียว ไม่ดูสิทธิ์ผู้ใช้)
 * ใช้ตัดสินว่า GL ปิดงวดได้เมื่อไหร่ · เมื่อ `enforced === false` ได้ครบ 3 โมดูล
 */
export function useAccountingPeriodTabs() {
  const [params, setParams] = useSearchParams();
  const { can } = useCan();
  const { isLicensed } = useLicense();

  const licensedPeriodModules = useLicensedPeriodModules();

  const showGl =
    isLicensed("accounting.config.gl") &&
    can(PERMISSIONS.accounting.config.gl.view);
  const showInventory =
    isLicensed("system_admin.inventory_period") &&
    can(PERMISSIONS.system_admin.inventory_period.view);

  const tabs: AccountingPeriodTab[] = [
    ...(showGl ? (["gl"] as const) : []),
    ...licensedPeriodModules.filter((m) =>
      can(PERMISSIONS.accounting.config[m].view),
    ),
    ...(showInventory ? (["inventory"] as const) : []),
  ];

  const raw = params.get("tab");
  const active: AccountingPeriodTab = tabs.find((t) => t === raw) ?? tabs[0];

  const setActive = useCallback(
    (tab: AccountingPeriodTab) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (tab === tabs[0]) next.delete("tab");
          else next.set("tab", tab);
          return next;
        },
        { replace: true },
      );
    },
    // tabs ถูกสร้างใหม่ทุก render → key ด้วยแท็บแรกที่เป็นค่าตั้งต้น
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setParams, tabs[0]],
  );

  return { tabs, active, setActive, licensedPeriodModules };
}
