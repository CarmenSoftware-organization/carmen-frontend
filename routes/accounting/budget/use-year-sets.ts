import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { useBuCode } from "@/hooks/use-bu-code";
import { budgetRepository } from "@/lib/gl-budget-repository";
import type { BudgetDetail } from "@/types/gl-budget";
import { BUDGET_QUERY_KEYS, useBudgetsOfYear } from "@/hooks/use-gl-budget";

/** ทุกชุด (revision) ของปีพร้อมบรรทัด เรียงตาม revision — key เดียวกับ useBudget จึงแชร์แคช */
export function useYearSets(year: number) {
  const buCode = useBuCode() ?? "";
  const list = useBudgetsOfYear(year);
  const budgets = useMemo(
    () => [...(list.data?.data ?? [])].sort((a, b) => a.revision - b.revision),
    [list.data],
  );
  const details = useQueries({
    queries: budgets.map((b) => ({
      queryKey: BUDGET_QUERY_KEYS.detail(buCode, b.id),
      queryFn: () => budgetRepository.get(buCode, b.id),
    })),
    combine: (results) => ({
      data: results.map((r) => r.data),
      isLoading: results.some((r) => r.isLoading),
      error: results.find((r) => r.error)?.error ?? null,
      refetch: () => results.forEach((r) => void r.refetch()),
    }),
  });
  const sets = useMemo(
    () => details.data.filter((d): d is BudgetDetail => d !== undefined),
    [details.data],
  );
  return {
    sets,
    isLoading: list.isLoading || details.isLoading,
    error: list.error ?? details.error,
    refetch: () => {
      void list.refetch();
      details.refetch();
    },
  };
}
