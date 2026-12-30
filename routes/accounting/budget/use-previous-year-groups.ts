import { useMemo } from "react";
import { type BudgetGroup, groupBudgetLines } from "./budget-groups";
import type { BudgetDetail } from "@/types/gl-budget";
import { useBudget, useBudgetsOfYear } from "@/hooks/use-gl-budget";

const EMPTY = new Map<string, BudgetGroup>();
const EMPTY_GROUPS: BudgetGroup[] = [];

/**
 * งบประจำปี (Annual = revision 0) ของปีบัญชีหนึ่ง พร้อมกลุ่มบรรทัด
 * ปีนั้นไม่มี Annual = groups ว่าง และ annual = undefined
 */
export function useAnnualGroups(fiscalYear: number): {
  groups: BudgetGroup[];
  byKey: Map<string, BudgetGroup>;
  /** ชุด Annual (มี id + doc_version ไว้บันทึก) */
  annual: BudgetDetail | undefined;
  isLoading: boolean;
} {
  const list = useBudgetsOfYear(fiscalYear);
  const annualId = list.data?.data.find((b) => b.revision === 0)?.id;
  const detail = useBudget(annualId);

  const groups = useMemo(
    () => (detail.data ? groupBudgetLines(detail.data.lines) : EMPTY_GROUPS),
    [detail.data],
  );
  const byKey = useMemo(
    () => (detail.data ? new Map(groups.map((g) => [g.key, g])) : EMPTY),
    [detail.data, groups],
  );

  return {
    groups,
    byKey,
    annual: annualId ? detail.data : undefined,
    isLoading: list.isLoading || (Boolean(annualId) && detail.isLoading),
  };
}

/** Annual ของปีก่อน (`fiscalYear - 1`) ไว้เทียบคอลัมน์ "ปีก่อน" */
export function usePreviousYearGroups(fiscalYear: number) {
  return useAnnualGroups(fiscalYear - 1);
}
