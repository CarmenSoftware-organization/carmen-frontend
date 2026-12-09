import { useMemo } from "react";
import { useParams, useSearchParams } from "react-router";
import { useTranslations } from "use-intl";
import { ErrorState } from "@/components/ui/error-state";
import { FormPageHeaderSkeleton } from "@/components/loader/form-page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import { groupBudgetLines } from "./budget-groups";
import type { BudgetDetail } from "@/types/gl-budget";
import { BudgetLineForm } from "./budget-line-form";
import {
  useAnnualGroups,
  usePreviousYearGroups,
} from "./use-previous-year-groups";
import { useBudget } from "@/hooks/use-gl-budget";
import { useYearSets } from "./use-year-sets";

const LIST_PATH = "/general-ledger/budget";

/**
 * หน้าฟอร์มบรรทัดงบ
 * - `new`  : `/general-ledger/budget/new?year=&budget=` (budget ว่าง = ปีนั้นยังไม่มีชุด)
 * - `edit` : `/general-ledger/budget/:budgetId/line?key=<groupKey>`
 */
export default function BudgetLinePage({
  mode,
}: {
  readonly mode: "new" | "edit";
}) {
  const t = useTranslations("accounting.glBudget");
  const { budgetId } = useParams<{ budgetId: string }>();
  const [params] = useSearchParams();
  const id = (mode === "edit" ? budgetId : params.get("budget")) || undefined;
  const { data, isLoading, error, refetch } = useBudget(id);

  if (id && isLoading) {
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col gap-3 px-4" aria-busy>
        <FormPageHeaderSkeleton />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  if (id && (error || !data)) {
    return (
      <ErrorState
        error={error}
        notFoundMessage={t("notFound")}
        onRetry={() => refetch()}
        backTo={LIST_PATH}
      />
    );
  }

  const yearParam = Number(params.get("year"));
  const year =
    data?.fiscal_year ??
    (Number.isInteger(yearParam) && yearParam > 0
      ? yearParam
      : new Date().getFullYear());
  return (
    <LineFormLoader
      key={`${id ?? "none"}:${params.get("key") ?? ""}`}
      year={year}
      budget={data ?? null}
      groupKey={mode === "edit" ? params.get("key") : null}
    />
  );
}

function LineFormLoader({
  year,
  budget,
  groupKey,
}: {
  readonly year: number;
  readonly budget: BudgetDetail | null;
  readonly groupKey: string | null;
}) {
  const t = useTranslations("accounting.glBudget");
  const { can, canWrite } = useCan();
  const perms = PERMISSIONS.accounting.gl_budget;
  const prev = usePreviousYearGroups(year);
  const next = useAnnualGroups(year + 1);
  const yearSets = useYearSets(year);

  const group = useMemo(
    () =>
      budget && groupKey
        ? (groupBudgetLines(budget.lines).find((g) => g.key === groupKey) ??
          null)
        : null,
    [budget, groupKey],
  );

  if (groupKey && budget && !group) {
    return (
      <ErrorState notFoundMessage={t("lineNotFound")} backTo={LIST_PATH} />
    );
  }

  if (yearSets.error) {
    return (
      <ErrorState
        error={yearSets.error}
        onRetry={yearSets.refetch}
        backTo={LIST_PATH}
      />
    );
  }
  if (yearSets.isLoading) {
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col gap-3 px-4" aria-busy>
        <FormPageHeaderSkeleton />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  // สถานะชุดไม่คุมการแก้ไขแล้ว — เหลือแค่สิทธิ์ (ปีที่ยังไม่มีชุดใช้สิทธิ์ create)
  const readOnly =
    !canWrite ||
    (yearSets.sets.length > 0 ? !can(perms.update) : !can(perms.create));

  return (
    <BudgetLineForm
      year={year}
      budget={budget}
      sets={yearSets.sets}
      group={group}
      prevGroups={prev.groups}
      prevLoading={prev.isLoading}
      nextGroups={next.groups}
      nextAnnual={next.annual}
      nextLoading={next.isLoading}
      readOnly={readOnly}
    />
  );
}
