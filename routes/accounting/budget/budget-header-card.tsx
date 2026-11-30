import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import {
  CalendarPlus,
  CheckCircle2,
  Copy,
  Loader2,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { StatusChip } from "@/components/ui/status-chip";
import { DocFormHeader } from "@/components/share/doc-form-header";
import { PERMISSIONS } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import { useErrorToast } from "@/hooks/use-error-toast";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import type { BudgetCopyTarget, BudgetDetail } from "./budget-types";
import { budgetChipStatus } from "./use-budget-table";
import {
  useActivateBudget,
  useCopyBudget,
  useDeleteBudget,
} from "./use-budget";

const LIST_PATH = "/general-ledger/budget";

/** การ์ดหัวเอกสารชุดงบ — ปุ่มรองอยู่ในแถวเดียวกัน ปุ่มหลักมีตัวเดียว (Activate ตอน draft) */
export function BudgetHeaderCard({
  budget,
}: {
  readonly budget: BudgetDetail;
}) {
  const t = useTranslations("accounting.glBudget");
  const tt = useTranslations("toast");
  const navigate = useNavigate();
  const errorToast = useErrorToast();
  const formatAmount = useAmountFormatter();
  const { can, canWrite } = useCan();
  const perms = PERMISSIONS.accounting.gl_budget;
  const isDraft = budget.status === "draft";

  const activate = useActivateBudget();
  const copy = useCopyBudget();
  const remove = useDeleteBudget();
  const [confirm, setConfirm] = useState<"activate" | "delete" | null>(null);

  const canActivate = isDraft && canWrite && can(perms.activate);
  const canDelete = isDraft && canWrite && can(perms.delete);
  const canCopy = canWrite && can(perms.create);

  const doCopy = (target: BudgetCopyTarget) =>
    copy.mutate(
      { id: budget.id, target },
      {
        onSuccess: ({ id }) => {
          toast.success(t("copied"));
          navigate(`${LIST_PATH}/${id}`);
        },
        onError: errorToast,
      },
    );

  const doActivate = () =>
    activate.mutate(budget.id, {
      onSuccess: () => {
        toast.success(t("activated"));
        setConfirm(null);
      },
      onError: (err) => {
        setConfirm(null);
        errorToast(err);
      },
    });

  const doDelete = () =>
    remove.mutate(budget.id, {
      onSuccess: () => {
        toast.success(tt("deleteSuccess", { entity: t("entity") }));
        navigate(LIST_PATH, { replace: true });
      },
      onError: (err) => {
        setConfirm(null);
        errorToast(err);
      },
    });

  const title = `${budget.fiscal_year} · ${t("revisionShort", { n: budget.revision })}`;

  return (
    <div className="bg-card rounded-lg border py-3">
      <DocFormHeader
        title={title}
        subtitle={budget.name}
        onBack={() => navigate(LIST_PATH)}
        inlineBack
        badges={
          <StatusChip
            status={budgetChipStatus(budget.status)}
            label={t(`status.${budget.status}`)}
          />
        }
        actions={
          <>
            {canCopy && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={copy.isPending}
                  onClick={() => doCopy("next_revision")}
                >
                  {copy.isPending ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <Copy />
                  )}
                  {t("copyNextRevision")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={copy.isPending}
                  onClick={() => doCopy("next_year")}
                >
                  <CalendarPlus />
                  {t("copyNextYear")}
                </Button>
              </>
            )}
            {canDelete && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirm("delete")}
              >
                <Trash2 className="text-destructive" />
                {t("delete")}
              </Button>
            )}
            {canActivate && (
              <Button
                type="button"
                size="sm"
                disabled={activate.isPending}
                onClick={() => setConfirm("activate")}
              >
                <CheckCircle2 />
                {t("activate")}
              </Button>
            )}
          </>
        }
      />
      <dl className="grid gap-x-6 gap-y-2 px-4 pt-3 sm:grid-cols-3">
        <div className="min-w-0">
          <dt className="text-muted-foreground">{t("note")}</dt>
          <dd className="break-words whitespace-pre-wrap">
            {budget.note || "—"}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t("totalAmount")}</dt>
          <dd className="font-medium tabular-nums">
            {/* findOne ไม่ส่ง total_amount (มีแค่ใน list) — รวมจากบรรทัดเอง */}
            {formatAmount(
              budget.lines.reduce((sum, line) => sum + line.amount, 0),
            )}
          </dd>
        </div>
      </dl>

      <ConfirmDialog
        open={confirm === "activate"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={t("activateTitle")}
        description={t("activateConfirm", { year: budget.fiscal_year })}
        confirmText={t("activate")}
        isPending={activate.isPending}
        onConfirm={doActivate}
      />
      <DeleteDialog
        open={confirm === "delete"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={t("deleteTitle")}
        description={t("deleteConfirm", { name: budget.name })}
        isPending={remove.isPending}
        onConfirm={doDelete}
      />
    </div>
  );
}
