import { useState } from "react";
import { useParams } from "react-router";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { ErrorState } from "@/components/ui/error-state";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { FormPageHeaderSkeleton } from "@/components/loader/form-page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import { useErrorToast } from "@/hooks/use-error-toast";
import { type BudgetGroup, groupDelta } from "./budget-groups";
import type { BudgetDetail } from "./budget-types";
import { BudgetHeaderCard } from "./budget-header-card";
import { BudgetGroupTable } from "./budget-group-table";
import { BudgetGroupEditor } from "./budget-group-editor";
import { usePreviousYearGroups } from "./use-previous-year-groups";
import { useBudget, useUpdateBudget } from "./use-budget";

const LIST_PATH = "/general-ledger/budget";

/** หน้ารายละเอียดชุดงบ `/general-ledger/budget/:id` */
export default function BudgetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations("accounting.glBudget");
  const { data, isLoading, error, refetch } = useBudget(id);

  if (isLoading) {
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col gap-3 px-4" aria-busy>
        <FormPageHeaderSkeleton />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <ErrorState
        error={error}
        notFoundMessage={t("notFound")}
        onRetry={() => refetch()}
        backTo={LIST_PATH}
      />
    );
  }
  return <BudgetDetailBody key={data.id} budget={data} />;
}

function BudgetDetailBody({ budget }: { readonly budget: BudgetDetail }) {
  const t = useTranslations("accounting.glBudget");
  const errorToast = useErrorToast();
  const { can, canWrite } = useCan();
  const update = useUpdateBudget();
  const prev = usePreviousYearGroups(budget.fiscal_year);
  // กลุ่มที่กำลังแก้ ('new' = เพิ่มกลุ่มใหม่)
  const [editing, setEditing] = useState<BudgetGroup | "new" | null>(null);
  const [removing, setRemoving] = useState<BudgetGroup | null>(null);

  const readOnly =
    budget.status !== "draft" ||
    !canWrite ||
    !can(PERMISSIONS.accounting.gl_budget.update);

  const confirmRemove = () => {
    if (!removing) return;
    const group = removing;
    // ตัวระบุเปลี่ยน + ยอดศูนย์ทั้งหมด = remove ทุกแถวของกลุ่ม ไม่ add อะไรเลย
    const details = groupDelta(
      group,
      {
        cost_center_id: group.cost_center_id,
        chart_of_accounts_id: group.chart_of_accounts_id,
        dimensions: group.dimensions,
        amounts: Array<number>(12).fill(0),
      },
      true,
    );
    update.mutate(
      { id: budget.id, doc_version: budget.doc_version, details },
      {
        onSuccess: () => {
          toast.success(t("groupRemoved"));
          setRemoving(null);
        },
        // งวดปิด (GL_BUDGET_PERIOD_CLOSED) ฯลฯ แสดงผ่าน error catalog
        onError: (err) => {
          setRemoving(null);
          errorToast(err);
        },
      },
    );
  };

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3 px-4">
      <BudgetHeaderCard budget={budget} />
      <div className="min-h-0 flex-1 overflow-auto">
        <BudgetGroupTable
          budget={budget}
          prevByKey={prev.byKey}
          readOnly={readOnly}
          onEdit={setEditing}
          onAdd={() => setEditing("new")}
          onRemove={setRemoving}
        />
      </div>
      <BudgetGroupEditor
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        budget={budget}
        group={editing === "new" ? null : editing}
        prev={
          editing && editing !== "new" ? prev.byKey.get(editing.key) : undefined
        }
      />
      <DeleteDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={t("removeGroupTitle")}
        description={t("removeGroupConfirm")}
        isPending={update.isPending}
        onConfirm={confirmRemove}
      />
    </div>
  );
}
