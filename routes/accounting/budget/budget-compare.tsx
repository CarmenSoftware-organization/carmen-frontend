import { Fragment, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useQueries } from "@tanstack/react-query";
import { useTranslations } from "use-intl";
import { ArrowLeft, ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { ListPageShell } from "@/components/share/list-page-shell";
import { useBuCode } from "@/hooks/use-bu-code";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { cn } from "@/lib/utils";
import { type BudgetGroup, groupBudgetLines } from "./budget-groups";
import { budgetRepository } from "./budget-repository";
import { BUDGET_QUERY_KEYS, useBudgetsOfYear } from "./use-budget";
import { type GroupLabeled, useBudgetLabels } from "./use-budget-labels";

const LIST_PATH = "/general-ledger/budget";
const PERIODS = Array.from({ length: 12 }, (_, i) => i + 1);

interface CompareRow extends GroupLabeled {
  /** revision id → กลุ่มของ revision นั้น (ไม่มี = ไม่มีกลุ่มนี้ใน revision) */
  byBudget: Map<string, BudgetGroup>;
}

/** หน้าเทียบงบทุก revision ของปีเดียว `/general-ledger/budget/compare?year=` */
export default function BudgetCompare() {
  const t = useTranslations("accounting.glBudget");
  const navigate = useNavigate();
  const buCode = useBuCode() ?? "";
  const formatAmount = useAmountFormatter();
  const { labelGroups, dimensionLabel } = useBudgetLabels();
  const [params, setParams] = useSearchParams();
  const [yearDraft, setYearDraft] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const yearParam = Number(params.get("year"));
  const year =
    Number.isInteger(yearParam) && yearParam > 0
      ? yearParam
      : new Date().getFullYear();

  const list = useBudgetsOfYear(year);
  const budgets = useMemo(
    () => [...(list.data?.data ?? [])].sort((a, b) => a.revision - b.revision),
    [list.data],
  );

  // ใช้ key เดียวกับ useBudget → แคชร่วมกับหน้ารายละเอียด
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

  const rows = useMemo<CompareRow[]>(() => {
    const union = new Map<string, BudgetGroup>();
    const perBudget = new Map<string, Map<string, BudgetGroup>>();
    budgets.forEach((b, i) => {
      const detail = detailData[i];
      if (!detail) return;
      const m = new Map<string, BudgetGroup>();
      for (const g of groupBudgetLines(detail.lines)) {
        m.set(g.key, g);
        if (!union.has(g.key)) union.set(g.key, g);
      }
      perBudget.set(b.id, m);
    });
    return labelGroups([...union.values()]).map((r) => ({
      ...r,
      byBudget: new Map(
        [...perBudget].flatMap(([id, m]) => {
          const g = m.get(r.group.key);
          return g ? [[id, g] as const] : [];
        }),
      ),
    }));
  }, [budgets, labelGroups, detailData]);

  const commitYear = () => {
    const v = Number(yearDraft);
    if (yearDraft !== null && Number.isInteger(v) && v >= 1000 && v <= 9999) {
      setParams({ year: String(v) }, { replace: true });
      setExpanded(new Set());
    }
    setYearDraft(null);
  };

  const toggle = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const colCount = 3 + budgets.length;

  let body: React.ReactNode;
  if (list.error) {
    body = <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  } else if (details.error) {
    body = <ErrorState error={details.error} onRetry={details.refetchFailed} />;
  } else if (list.isLoading || details.isLoading) {
    body = (
      <div className="flex flex-col gap-2" aria-busy>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  } else if (budgets.length === 0) {
    body = (
      <p className="text-muted-foreground py-8 text-center">
        {t("noBudgetsInYear", { year })}
      </p>
    );
  } else {
    body = (
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-border border-b">
              <th className="w-8 py-2" aria-hidden />
              <th className="px-2 py-2 font-medium">{t("costCenter")}</th>
              <th className="px-2 py-2 font-medium">{t("account")}</th>
              {budgets.map((b) => (
                <th
                  key={b.id}
                  className={cn(
                    "px-2 py-2 text-right font-medium whitespace-nowrap",
                    b.status === "active" && "bg-primary/10",
                  )}
                >
                  <div>
                    {t("revisionShort", { n: b.revision })} · {b.name}
                  </div>
                  <Badge variant="outline" size="sm">
                    {t(`status.${b.status}`)}
                  </Badge>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={colCount}
                  className="text-muted-foreground py-8 text-center"
                >
                  {t("noGroups")}
                </td>
              </tr>
            )}
            {rows.map((r) => {
              const open = expanded.has(r.group.key);
              return (
                <Fragment key={r.group.key}>
                  <tr className="border-border border-b">
                    <td className="py-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-expanded={open}
                        aria-label={t("showPeriods")}
                        title={t("showPeriods")}
                        onClick={() => toggle(r.group.key)}
                      >
                        {open ? <ChevronDown /> : <ChevronRight />}
                      </Button>
                    </td>
                    <td className="px-2 py-2">{r.costCenter || "—"}</td>
                    <td className="px-2 py-2">
                      <div>{r.account}</div>
                      {r.group.dimensions.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {r.group.dimensions.map((d) => (
                            <Badge
                              key={d.dimension_id}
                              variant="outline"
                              size="sm"
                              className="max-w-48 truncate"
                            >
                              {dimensionLabel(d)}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </td>
                    {budgets.map((b) => {
                      const g = r.byBudget.get(b.id);
                      return (
                        <td
                          key={b.id}
                          className={cn(
                            "px-2 py-2 text-right whitespace-nowrap tabular-nums",
                            b.status === "active" && "bg-primary/10",
                            !g && "text-muted-foreground",
                          )}
                        >
                          {g ? formatAmount(g.total) : "—"}
                        </td>
                      );
                    })}
                  </tr>
                  {open && (
                    <tr className="border-border bg-muted/30 border-b">
                      <td />
                      <td colSpan={colCount - 1} className="px-2 py-2">
                        <table className="w-full border-collapse">
                          <thead>
                            <tr>
                              <th className="px-2 py-1 text-left font-medium">
                                {t("period")}
                              </th>
                              {budgets.map((b) => (
                                <th
                                  key={b.id}
                                  className="px-2 py-1 text-right font-medium whitespace-nowrap"
                                >
                                  {t("revisionShort", { n: b.revision })} ·{" "}
                                  {b.name}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {PERIODS.map((p) => (
                              <tr key={p}>
                                <td className="px-2 py-1">{p}</td>
                                {budgets.map((b) => {
                                  const g = r.byBudget.get(b.id);
                                  return (
                                    <td
                                      key={b.id}
                                      className="px-2 py-1 text-right tabular-nums"
                                    >
                                      {g ? formatAmount(g.amounts[p - 1]) : "—"}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <ListPageShell
      title={t("compareTitle")}
      description={t("compareDesc")}
      actions={
        <Button variant="outline" size="sm" onClick={() => navigate(LIST_PATH)}>
          <ArrowLeft className="size-4" />
          {t("backToList")}
        </Button>
      }
      toolbar={
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">{t("fiscalYear")}</span>
          <Input
            type="number"
            inputMode="numeric"
            className="w-28"
            value={yearDraft ?? String(year)}
            onChange={(e) => setYearDraft(e.target.value)}
            onBlur={commitYear}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitYear();
            }}
          />
        </label>
      }
    >
      {body}
    </ListPageShell>
  );
}
