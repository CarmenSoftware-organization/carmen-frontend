import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { AlertTriangle, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { LineDimensionStrip } from "@/components/dimension/line-dimension-strip";
import { LookupChartOfAccountById } from "@/components/lookup/lookup-chart-of-account-by-id";
import { LookupCostCenter } from "@/components/lookup/lookup-cost-center";
import { useChartOfAccountAll } from "@/hooks/use-chart-of-account";
import { useCostCenterAll } from "@/hooks/use-cost-center";
import { useBuCode } from "@/hooks/use-bu-code";
import { useErrorToast } from "@/hooks/use-error-toast";
import { useGlPeriods } from "@/hooks/use-accounting-master";
import {
  useGlDimensions,
  useGlDimensionValues,
} from "@/hooks/use-gl-dimensions";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { coaRulesKey, readCoaRules } from "@/lib/coa-dimension-rules";
import { dimensionRefHasValue } from "@/lib/dimension-value";
import { visibleLineDimensions } from "@/lib/visible-line-dimensions";
import type { DimensionRef } from "@/types/gl-dimension";
import { type BudgetGroup, groupDelta, identityChanged } from "./budget-groups";
import { budgetGroupFormSchema } from "./budget-group-form-schema";
import type { BudgetDetail } from "./budget-types";
import { useUpdateBudget } from "./use-budget";

const PERIODS = Array.from({ length: 12 }, (_, i) => i + 1);
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

interface BudgetGroupEditorProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly budget: BudgetDetail;
  /** null = เพิ่มกลุ่มใหม่ */
  readonly group: BudgetGroup | null;
  readonly prev: BudgetGroup | undefined;
}

/** Sheet แก้กลุ่มบรรทัดงบหนึ่งกลุ่ม (12 งวด + dimension + ยอดปีก่อน + ล็อกงวดปิด) */
export function BudgetGroupEditor({
  open,
  onOpenChange,
  budget,
  group,
  prev,
}: BudgetGroupEditorProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-2xl">
        {/* mount เฉพาะตอนเปิด — state ฟอร์มรีเซ็ตทุกครั้งที่เปิดกลุ่มใหม่ */}
        {open && (
          <EditorBody
            budget={budget}
            group={group}
            prev={prev}
            onClose={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function EditorBody({
  budget,
  group,
  prev,
  onClose,
}: {
  readonly budget: BudgetDetail;
  readonly group: BudgetGroup | null;
  readonly prev: BudgetGroup | undefined;
  readonly onClose: () => void;
}) {
  const t = useTranslations("accounting.glBudget");
  const tc = useTranslations("common");
  const buCode = useBuCode();
  const errorToast = useErrorToast();
  const formatAmount = useAmountFormatter();
  const update = useUpdateBudget();

  const [costCenterId, setCostCenterId] = useState<string | null>(
    group?.cost_center_id ?? null,
  );
  const [accountId, setAccountId] = useState(group?.chart_of_accounts_id ?? "");
  const [dimensions, setDimensions] = useState<DimensionRef[]>(
    group?.dimensions ?? [],
  );
  const [amounts, setAmounts] = useState<number[]>(
    group?.amounts ?? Array<number>(12).fill(0),
  );
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const accounts = useChartOfAccountAll();
  const costCenters = useCostCenterAll();
  const dimensionQuery = useGlDimensions();
  const dimensionValues = useGlDimensionValues();
  const periods = useGlPeriods();

  const account = (accounts.data ?? []).find((a) => a.id === accountId);
  const costCenter = (costCenters.data ?? []).find(
    (c) => c.id === costCenterId,
  );

  // งวดล็อก = มีแถว GL period ของปีนี้ที่ closed/locked (ไม่มีแถว = เปิด)
  const periodRows = useMemo(
    () =>
      new Map(
        (periods.data ?? [])
          .filter((p) => p.fiscal_year === budget.fiscal_year)
          .map((p) => [p.period_number, p]),
      ),
    [periods.data, budget.fiscal_year],
  );
  const isLocked = (n: number) => {
    const s = periodRows.get(n)?.status;
    return s === "closed" || s === "locked";
  };

  // กฎ dimension ของบัญชี — ลอกจาก JV (accounting-document-detail)
  const rulesQuery = useQuery({
    queryKey: coaRulesKey(buCode, accountId),
    enabled: !!buCode && !!accountId,
    queryFn: () => readCoaRules(buCode!, accountId),
  });
  const rules = useMemo(() => rulesQuery.data ?? [], [rulesQuery.data]);
  const visibleDimensions = visibleLineDimensions(
    dimensionQuery.data ?? [],
    account,
    rules,
    dimensions,
  );
  const mandatoryRules = rules.filter(
    (r) =>
      r.chart_of_accounts_id === account?.id && r.requirement === "mandatory",
  );
  const requiredIds = new Set(mandatoryRules.map((r) => r.dimension_id));
  const invalidIds = new Set(
    account?.dimension_required && dimensions.length === 0
      ? visibleDimensions.map((d) => d.id)
      : mandatoryRules
          .filter(
            (r) =>
              !dimensions.some(
                (d) =>
                  d.dimension_id === r.dimension_id && dimensionRefHasValue(d),
              ),
          )
          .map((r) => r.dimension_id),
  );

  // ป้ายเตือน inactive (ไม่บล็อก — spec §5.5-5)
  const inactiveNames: string[] = [];
  if (account && !account.is_active) inactiveNames.push(t("inactiveAccount"));
  if (costCenter && costCenter.is_active === false)
    inactiveNames.push(t("inactiveCostCenter"));
  const inactiveValue = dimensions.some((d) => {
    if (!d.dimension_value_id) return false;
    return (dimensionValues.data ?? []).some(
      (v) => v.id === d.dimension_value_id && !v.is_active,
    );
  });
  if (inactiveValue) inactiveNames.push(t("inactiveDimensionValue"));

  const total = round2(amounts.reduce((s, a) => s + a, 0));
  const prevTotal = prev ? prev.total : null;

  const setAmount = (idx: number, value: number) =>
    setAmounts((cur) => cur.map((a, i) => (i === idx ? value : a)));

  const copyFromPrev = () => {
    if (!prev) return;
    setAmounts((cur) =>
      cur.map((a, i) => (isLocked(i + 1) ? a : (prev.amounts[i] ?? 0))),
    );
  };

  const save = () => {
    setSubmitAttempted(true);
    const parsed = budgetGroupFormSchema.safeParse({
      cost_center_id: costCenterId,
      chart_of_accounts_id: accountId,
      dimensions,
      amounts,
    });
    if (!parsed.success || invalidIds.size > 0) return;
    const next = {
      cost_center_id: parsed.data.cost_center_id,
      chart_of_accounts_id: parsed.data.chart_of_accounts_id,
      dimensions,
      amounts: parsed.data.amounts,
    };
    const details = groupDelta(
      group,
      next,
      group ? identityChanged(group, next) : false,
    );
    if (
      details.add.length + details.update.length + details.remove.length ===
      0
    ) {
      onClose();
      return;
    }
    update.mutate(
      { id: budget.id, doc_version: budget.doc_version, details },
      {
        onSuccess: () => {
          toast.success(t("groupSaved"));
          onClose();
        },
        // 409 (งวดปิด / ซ้ำ / dimension) แสดงผ่าน error catalog
        onError: errorToast,
      },
    );
  };

  const accountError =
    submitAttempted && !accountId ? t("accountRequired") : undefined;
  const dimensionsLoadError =
    dimensionQuery.isError || rulesQuery.isError
      ? t("dimensionsLoadError")
      : undefined;

  return (
    <>
      <SheetHeader className="border-b">
        <SheetTitle>{group ? t("editGroup") : t("addGroup")}</SheetTitle>
        <SheetDescription>
          {t("editorDesc", { year: budget.fiscal_year })}
        </SheetDescription>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        {inactiveNames.length > 0 && (
          <div
            role="status"
            className="border-warning/40 bg-warning/10 text-warning-ink flex items-start gap-2 rounded-md border px-3 py-2"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>
              {t("inactiveWarning", { items: inactiveNames.join(", ") })}
            </span>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel>{t("costCenter")}</FieldLabel>
            <LookupCostCenter
              value={costCenterId}
              onValueChange={(id) => setCostCenterId(id)}
              allowDeselect
              modal
            />
          </Field>
          <Field data-invalid={accountError ? true : undefined}>
            <FieldLabel>{t("account")}</FieldLabel>
            {/* API ต้องการ uuid ของบัญชี — LookupChartOfAccount ส่ง code ออกมา */}
            <LookupChartOfAccountById
              value={accountId || null}
              onValueChange={(id) => {
                const next = id ?? "";
                if (next !== accountId) setDimensions([]);
                setAccountId(next);
              }}
              error={accountError}
            />
            {accountError && <FieldError>{accountError}</FieldError>}
          </Field>
        </div>

        {visibleDimensions.length > 0 && (
          <Field>
            <FieldLabel>{t("dimensions")}</FieldLabel>
            <LineDimensionStrip
              dimensions={visibleDimensions}
              value={dimensions}
              onChange={setDimensions}
              readOnly={false}
              disabled={dimensionQuery.isPending || dimensionQuery.isError}
              requiredIds={requiredIds}
              invalidIds={submitAttempted ? invalidIds : undefined}
              rowLabel={account?.code ?? ""}
              message={dimensionsLoadError}
            />
          </Field>
        )}

        <div className="flex items-center justify-between gap-2">
          <h3 className="font-medium">{t("periods")}</h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!prev}
            onClick={copyFromPrev}
          >
            {t("copyFromPrevious")}
          </Button>
        </div>

        <table className="w-full border-collapse">
          <thead>
            <tr className="text-muted-foreground border-b text-left">
              <th className="px-2 py-1.5 font-medium">{t("period")}</th>
              <th className="px-2 py-1.5 font-medium">{t("periodEnd")}</th>
              <th className="px-2 py-1.5 text-right font-medium">
                {t("previousYear")}
              </th>
              <th className="px-2 py-1.5 text-right font-medium">
                {t("thisYear")}
              </th>
            </tr>
          </thead>
          <tbody>
            {PERIODS.map((n) => {
              const locked = isLocked(n);
              const end = periodRows.get(n)?.end_date;
              return (
                <tr key={n} className="border-b last:border-b-0">
                  <td className="px-2 py-1 tabular-nums">{n}</td>
                  <td className="text-muted-foreground px-2 py-1 whitespace-nowrap tabular-nums">
                    {end ? end.split("-").reverse().join("/") : "—"}
                  </td>
                  <td className="text-muted-foreground px-2 py-1 text-right tabular-nums">
                    {prev ? formatAmount(prev.amounts[n - 1] ?? 0) : "—"}
                  </td>
                  <td className="px-2 py-1">
                    <div className="flex items-center justify-end gap-1.5">
                      {locked && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              className="text-muted-foreground"
                              role="img"
                              aria-label={t("periodLocked")}
                            >
                              <Lock className="size-3.5" />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>{t("periodLocked")}</TooltipContent>
                        </Tooltip>
                      )}
                      <AmountCell
                        value={amounts[n - 1] ?? 0}
                        disabled={locked}
                        ariaLabel={t("periodAmountLabel", { n })}
                        onCommit={(v) => setAmount(n - 1, v)}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t font-medium">
              <td className="px-2 py-1.5" colSpan={2}>
                {t("total")}
              </td>
              <td className="text-muted-foreground px-2 py-1.5 text-right tabular-nums">
                {prevTotal == null ? "—" : formatAmount(prevTotal)}
              </td>
              <td className="px-2 py-1.5 text-right tabular-nums">
                {formatAmount(total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <SheetFooter className="flex-row justify-end border-t">
        <Button type="button" variant="outline" onClick={onClose}>
          {tc("cancel")}
        </Button>
        <Button type="button" disabled={update.isPending} onClick={save}>
          {tc("save")}
        </Button>
      </SheetFooter>
    </>
  );
}

/** ช่องยอดเงิน — แสดง 2 ตำแหน่งเมื่อไม่โฟกัส รับค่าติดลบได้ commit ตอน blur */
function AmountCell({
  value,
  disabled,
  ariaLabel,
  onCommit,
}: {
  readonly value: number;
  readonly disabled: boolean;
  readonly ariaLabel: string;
  readonly onCommit: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      type="text"
      inputMode="decimal"
      size="sm"
      aria-label={ariaLabel}
      disabled={disabled}
      className="w-36 text-right tabular-nums"
      value={draft ?? value.toFixed(2)}
      onFocus={(e) => {
        setDraft(value === 0 ? "" : String(value));
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const raw = e.target.value;
        if (/^-?\d*\.?\d*$/.test(raw)) setDraft(raw);
      }}
      onBlur={() => {
        const n = Number(draft);
        onCommit(draft == null || draft === "" || !Number.isFinite(n) ? 0 : n);
        setDraft(null);
      }}
    />
  );
}
