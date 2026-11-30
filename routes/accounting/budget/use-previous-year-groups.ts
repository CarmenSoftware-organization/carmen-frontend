import { useMemo } from "react";
import { type BudgetGroup, groupBudgetLines } from "./budget-groups";
import { useBudget, useBudgetsOfYear } from "./use-budget";

const EMPTY = new Map<string, BudgetGroup>();

/**
 * กลุ่มบรรทัดของชุด `active` ปีก่อน (`fiscalYear - 1`) ไว้เทียบคอลัมน์ "ปีก่อน"
 * ไม่มีชุด active = map ว่าง (ตารางแสดง "—")
 */
export function usePreviousYearGroups(fiscalYear: number): {
  byKey: Map<string, BudgetGroup>;
  isLoading: boolean;
} {
  const list = useBudgetsOfYear(fiscalYear - 1);
  const activeId = list.data?.data.find((b) => b.status === "active")?.id;
  const detail = useBudget(activeId);

  const byKey = useMemo(() => {
    if (!detail.data) return EMPTY;
    return new Map(groupBudgetLines(detail.data.lines).map((g) => [g.key, g]));
  }, [detail.data]);

  return {
    byKey,
    isLoading: list.isLoading || (Boolean(activeId) && detail.isLoading),
  };
}
