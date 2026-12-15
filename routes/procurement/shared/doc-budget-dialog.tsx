import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputAmount } from "@/components/ui/input/input-amount";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { QUERY_KEYS } from "@/constant/query-keys";
import { useBudget, useUpdateBudget } from "@/hooks/use-gl-budget";
import type { BudgetLine } from "@/types/gl-budget";
import {
  poolKey,
  rowKey,
  type DocBudget,
  type DocBudgetRow,
} from "./use-doc-budget";

/** บรรทัดงบของก้อนนี้ในงวดของใบ — ปกติมีบรรทัดเดียว มีหลายบรรทัดเมื่องบแยกตาม dimension */
function poolLines(
  lines: readonly BudgetLine[] | undefined,
  row: DocBudgetRow | null,
  periodNo: number | null,
): readonly BudgetLine[] {
  if (!lines || !row) return [];
  return lines.filter(
    (l) =>
      l.period_no === periodNo &&
      l.chart_of_accounts_id === row.chart_of_accounts_id &&
      (l.cost_center_id ?? null) === (row.cost_center_id ?? null),
  );
}

/** แก้จากแท็บนี้ได้เฉพาะบรรทัดเดียวที่ไม่แยก dimension — นอกนั้นต้องไปหน้า GL Budget */
const isSplitByDimension = (lines: readonly BudgetLine[]): boolean =>
  lines.length > 1 || lines.some((l) => l.dimension_key !== "");

function useRefreshDocBudget() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      queryKey: [QUERY_KEYS.DOC_BUDGET],
    });
}

function ReadOnly({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  return (
    <div>
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className="text-sm font-medium">{value}</div>
    </div>
  );
}

interface DocBudgetDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly data: DocBudget;
  /** แถวที่จะแก้ · null = Add Budget (ให้เลือกจาก `candidates`) */
  readonly row: DocBudgetRow | null;
  /** แถวที่ยังไม่มีงบ หนึ่งแถวต่อก้อนงบ */
  readonly candidates: readonly DocBudgetRow[];
  readonly glBudgetHref?: string;
}

/**
 * ตั้งหรือแก้งบของงวดเดียว (งวด GL ของวันที่ใบขอซื้อ) ของบัญชี + cost center ที่แถวนั้นลงบัญชี
 * เขียนลงชุดงบ GL ที่ active ผ่าน `PATCH gl-budgets/:id` — ยอด 0 บนบรรทัดที่มีอยู่ = ลบบรรทัด
 * งวดที่ปิดแล้วและบัญชีที่บังคับ dimension ถูก backend ปฏิเสธ ข้อความขึ้นทาง toast กลาง
 */
export function DocBudgetDialog({
  open,
  onOpenChange,
  data,
  row,
  candidates,
  glBudgetHref,
}: DocBudgetDialogProps) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  const tc = useTranslations("common");
  const [pickedKey, setPickedKey] = useState("");
  const [amount, setAmount] = useState(0);
  const target = row ?? candidates.find((c) => rowKey(c) === pickedKey) ?? null;

  const budget = useBudget(open ? (data.budget_id ?? undefined) : undefined);
  const update = useUpdateBudget();
  const refresh = useRefreshDocBudget();
  const lines = useMemo(
    () => poolLines(budget.data?.lines, target, data.period_no),
    [budget.data?.lines, target, data.period_no],
  );
  const existing = lines.length === 1 ? lines[0] : undefined;
  const isSplit = isSplitByDimension(lines);

  // เปิดใหม่ทุกครั้งเริ่มจากแถวแรกที่ยังไม่มีงบ
  useEffect(() => {
    if (open) setPickedKey(candidates[0] ? rowKey(candidates[0]) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- รีเซ็ตเฉพาะตอนเปิด
  }, [open]);
  // ยอดตั้งต้น = งบที่มีอยู่ของก้อนที่เลือก
  const existingAmount = existing?.amount ?? 0;
  const targetKey = target ? rowKey(target) : "";
  useEffect(() => {
    if (open) setAmount(existingAmount);
  }, [open, existingAmount, targetKey]);

  const sharedWith = target
    ? data.rows
        .filter(
          (r) =>
            poolKey(r) === poolKey(target) &&
            r.location_id !== target.location_id,
        )
        .map((r) => r.location_name)
        .filter(Boolean)
        .join(", ")
    : "";
  const isPending = update.isPending;
  const canSave =
    !!target &&
    !!target.chart_of_accounts_id &&
    !!budget.data &&
    !isSplit &&
    data.period_no !== null &&
    (amount > 0 || !!existing) &&
    amount !== existingAmount;

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!canSave || !target || !budget.data || data.period_no === null) return;
    const line = {
      cost_center_id: target.cost_center_id,
      chart_of_accounts_id: target.chart_of_accounts_id!,
      period_no: data.period_no,
      amount,
    };
    let details;
    if (!existing) details = { add: [line] };
    else if (amount === 0) details = { remove: [{ id: existing.id }] };
    else details = { update: [{ ...line, id: existing.id }] };
    update.mutate(
      { id: budget.data.id, doc_version: budget.data.doc_version, details },
      {
        onSuccess: () => {
          void refresh();
          toast.success(t("dialog.saved"));
          onOpenChange(false);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={isPending ? undefined : onOpenChange}>
      <DialogContent className="gap-3 p-4 sm:max-w-md">
        <DialogHeader className="gap-0 pb-1">
          <DialogTitle className="text-sm">
            {row ? t("dialog.editTitle") : t("addBudget")}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-3">
          <FieldGroup className="gap-3">
            {!row && (
              <Field>
                <FieldLabel htmlFor="doc-budget-row" className="text-xs">
                  {t("dialog.row")}
                </FieldLabel>
                <Select
                  value={pickedKey}
                  onValueChange={setPickedKey}
                  disabled={isPending}
                >
                  <SelectTrigger id="doc-budget-row" className="h-8 w-full">
                    <SelectValue placeholder={t("dialog.rowPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {candidates.map((c) => (
                      <SelectItem key={rowKey(c)} value={rowKey(c)}>
                        {c.location_name} — {c.account_name ?? c.account_code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
            {target && (
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                <ReadOnly
                  label={t("location")}
                  value={target.location_name ?? "—"}
                />
                <ReadOnly
                  label={t("budgetCategory")}
                  value={target.account_name ?? target.account_code ?? "—"}
                />
                <ReadOnly
                  label={t("costCenter")}
                  value={
                    target.cost_center_name ??
                    target.cost_center_code ??
                    t("noCostCenter")
                  }
                />
                <ReadOnly
                  label={t("dialog.period")}
                  value={t("dialog.periodValue", {
                    period: data.period_no ?? 0,
                    year: data.fiscal_year ?? 0,
                  })}
                />
              </div>
            )}
            {sharedWith && (
              <p className="text-muted-foreground text-xs">
                {t("dialog.sharedWith", { locations: sharedWith })}
              </p>
            )}
            {isSplit ? (
              <p className="text-warning-ink text-xs">
                {t("dialog.splitByDimension")}{" "}
                {glBudgetHref && (
                  <Link to={glBudgetHref} className="underline">
                    {t("openGlBudget")}
                  </Link>
                )}
              </p>
            ) : (
              <Field>
                <FieldLabel htmlFor="doc-budget-amount" className="text-xs">
                  {t("dialog.amount")}
                </FieldLabel>
                <InputAmount
                  id="doc-budget-amount"
                  className="h-8 text-right"
                  value={amount}
                  onValueChange={setAmount}
                  disabled={isPending || !target || budget.isLoading}
                />
              </Field>
            )}
          </FieldGroup>

          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              {tc("cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={!canSave || isPending}>
              {tc("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** ลบงบของงวดนี้ออกจากก้อนของแถว (ทุกแถวที่ใช้ก้อนเดียวกันจะกลายเป็น No Budget) */
export function DocBudgetRemoveDialog({
  row,
  onClose,
  data,
}: {
  readonly row: DocBudgetRow | null;
  readonly onClose: () => void;
  readonly data: DocBudget;
}) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  const budget = useBudget(row ? (data.budget_id ?? undefined) : undefined);
  const update = useUpdateBudget();
  const refresh = useRefreshDocBudget();
  const lines = poolLines(budget.data?.lines, row, data.period_no);
  const isSplit = isSplitByDimension(lines);

  const onConfirm = () => {
    if (!budget.data || lines.length !== 1 || isSplit) return;
    update.mutate(
      {
        id: budget.data.id,
        doc_version: budget.data.doc_version,
        details: { remove: [{ id: lines[0].id }] },
      },
      {
        onSuccess: () => {
          void refresh();
          toast.success(t("dialog.removed"));
          onClose();
        },
      },
    );
  };

  return (
    <ConfirmDialog
      open={!!row}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t("dialog.removeTitle")}
      description={
        isSplit
          ? t("dialog.splitByDimension")
          : t("dialog.removeConfirm", {
              location: row?.location_name ?? "",
              category: row?.account_name ?? row?.account_code ?? "",
            })
      }
      onConfirm={onConfirm}
      isPending={update.isPending || budget.isLoading}
      variant="destructive"
    />
  );
}
