import { useMemo } from "react";
import { type BudgetGroup, groupBudgetLines } from "./budget-groups";
import { useBudget, useBudgetsOfYear } from "./use-budget";

const EMPTY = new Map<string, BudgetGroup>();

/**
 * กลุ่มบรรทัดของงบประจำปี (Annual = revision 0) ของปีก่อน (`fiscalYear - 1`)
 * ไว้เทียบคอลัมน์ "ปีก่อน" · ปีก่อนไม่มี Annual = map ว่าง (ตารางแสดง "—")
 */
export function usePreviousYearGroups(fiscalYear: number): {
  byKey: Map<string, BudgetGroup>;
  isLoading: boolean;
} {
  const list = useBudgetsOfYear(fiscalYear - 1);
  const annualId = list.data?.data.find((b) => b.revision === 0)?.id;
  const detail = useBudget(annualId);

  const byKey = useMemo(() => {
    if (!detail.data) return EMPTY;
    return new Map(groupBudgetLines(detail.data.lines).map((g) => [g.key, g]));
  }, [detail.data]);

  return {
    byKey,
    isLoading: list.isLoading || (Boolean(annualId) && detail.isLoading),
  };
}
