import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { useTranslations } from "use-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { useBuCode } from "@/hooks/use-bu-code";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { cn } from "@/lib/utils";
import { groupBudgetLines } from "./budget-groups";
import { budgetRepository } from "./budget-repository";
import { MAX_BUDGET_REVISIONS } from "./budget-types";
import { BUDGET_QUERY_KEYS, useBudgetsOfYear } from "./use-budget";
import { useRevisionLabel } from "./use-revision-label";

const PERIODS = Array.from({ length: 12 }, (_, i) => i + 1);

/** ยอดของบรรทัดนี้ใน "ทุก revision" ของปีเดียวกัน — อ่านอย่างเดียว (แบบคอลัมน์ Annual + Revision 1–4 ของ Carmen4) */
export function BudgetLineRevisions({
  year,
  groupKey,
}: {
  readonly year: number;
  /** null = บรรทัดใหม่ที่ยังไม่บันทึก */
  readonly groupKey: string | null;
}) {
  const t = useTranslations("accounting.glBudget");
  const revisionLabel = useRevisionLabel();
  const buCode = useBuCode() ?? "";
  const formatAmount = useAmountFormatter();

  const list = useBudgetsOfYear(year);
  const budgets = useMemo(
    () => [...(list.data?.data ?? [])].sort((a, b) => a.revision - b.revision),
    [list.data],
  );

  // key เดียวกับ useBudget → แคชร่วมกับหน้า list/ฟอร์ม
  // คอลัมน์ตายตัว Annual (0) + Rev 1–4 (+ revision > 4 ของข้อมูลเก่าต่อท้าย) — ไม่มี revision นั้น = null
  const columns = useMemo(() => {
    const nums = Array.from({ length: MAX_BUDGET_REVISIONS + 1 }, (_, i) => i);
    for (const b of budgets)
      if (!nums.includes(b.revision)) nums.push(b.revision);
    return nums.map((n) => {
      const idx = budgets.findIndex((b) => b.revision === n);
      return { n, idx, budget: idx >= 0 ? budgets[idx] : null };
    });
  }, [budgets]);

  const details = useQueries({
    queries: budgets.map((b) => ({
      queryKey: BUDGET_QUERY_KEYS.detail(buCode, b.id),
      queryFn: () => budgetRepository.get(buCode, b.id),
    })),
    combine: (results) => ({
      data: results.map((r) => r.data),
      isLoading: results.some((r) => r.isLoading),
      error: results.find((r) => r.error)?.error ?? null,
      refetchFailed: () => {
        results.forEach((r) => {
          if (r.error) void r.refetch();
        });
      },
    }),
  });
  const detailData = details.data;

  const amountsByBudget = useMemo(
    () =>
      budgets.map((_, i) => {
        const detail = detailData[i];
        if (!detail || !groupKey) return null;
        return (
          groupBudgetLines(detail.lines).find((g) => g.key === groupKey) ?? null
        );
      }),
    [budgets, detailData, groupKey],
  );

  if (!groupKey) {
    return (
      <p className="text-muted-foreground py-6">{t("revisionsNewHint")}</p>
    );
  }
  if (list.error) {
    return <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  }
  if (details.error) {
    return <ErrorState error={details.error} onRetry={details.refetchFailed} />;
  }
  if (list.isLoading || details.isLoading) {
    return (
      <div className="flex flex-col gap-2" aria-busy>
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    );
  }
  if (budgets.length === 0) {
    return (
      <p className="text-muted-foreground py-6">
        {t("noBudgetsInYear", { year })}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="text-muted-foreground border-b text-left">
            <th className="px-2 py-1.5 font-medium">{t("period")}</th>
            {columns.map(({ n, budget: b }) => (
              <th
                key={n}
                className={cn(
                  "px-2 py-1.5 text-right font-medium whitespace-nowrap",
                  b?.status === "active" && "bg-primary/10",
                )}
              >
                {revisionLabel(n)}
                {b && (
                  <div className="text-xs font-normal">
                    {t(`status.${b.status}`)}
                  </div>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PERIODS.map((p) => (
            <tr key={p} className="border-b last:border-b-0">
              <td className="px-2 py-1 tabular-nums">{p}</td>
              {columns.map(({ n, idx, budget: b }) => {
                const g = idx >= 0 ? amountsByBudget[idx] : null;
                return (
                  <td
                    key={n}
                    className={cn(
                      "px-2 py-1 text-right tabular-nums",
                      b?.status === "active" && "bg-primary/10",
                      !g && "text-muted-foreground",
                    )}
                  >
                    {g ? formatAmount(g.amounts[p - 1] ?? 0) : "—"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t font-medium">
            <td className="px-2 py-1.5">{t("total")}</td>
            {columns.map(({ n, idx, budget: b }) => {
              const g = idx >= 0 ? amountsByBudget[idx] : null;
              return (
                <td
                  key={n}
                  className={cn(
                    "px-2 py-1.5 text-right tabular-nums",
                    b?.status === "active" && "bg-primary/10",
                    !g && "text-muted-foreground",
                  )}
                >
                  {g ? formatAmount(g.total) : "—"}
                </td>
              );
            })}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
