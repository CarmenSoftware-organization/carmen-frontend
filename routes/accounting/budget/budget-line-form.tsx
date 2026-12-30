import { type KeyboardEvent, useId, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { AlertTriangle, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { DOC_HEADER_CARD } from "@/components/loader/doc-page-skeleton";
import { FormPageShell } from "@/components/share/form-page-shell";
import { FormToolbar } from "@/components/share/form-toolbar";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
import { coaRulesKey, readCoaRules } from "@/lib/coa-dimension-rules";
import { dimensionRefHasValue } from "@/lib/dimension-value";
import { cn } from "@/lib/utils";
import { visibleLineDimensions } from "@/lib/visible-line-dimensions";
import type { DimensionRef } from "@/types/gl-dimension";
import {
  type BudgetGroup,
  groupBudgetLines,
  groupDelta,
  findGroupByIdentity,
  identityChanged,
} from "./budget-groups";
import { budgetGroupFormSchema } from "./budget-group-form-schema";
import { type BudgetDetail, MAX_BUDGET_REVISIONS } from "@/types/gl-budget";
import { PreviousYearLineDialog } from "./previous-year-line-dialog";
import { BudgetLineWorksheet, focusBudgetCell } from "./budget-line-worksheet";
import {
  BUDGET_QUERY_KEYS,
  useCreateBudget,
  useUpdateBudget,
} from "@/hooks/use-gl-budget";

const FORM_ID = "budget-line-form";
const LIST_PATH = "/general-ledger/budget";
const ZERO_AMOUNTS: readonly number[] = Array<number>(12).fill(0);
const REVISIONS = Array.from({ length: MAX_BUDGET_REVISIONS + 1 }, (_, i) => i);

/** backend ออกเลข revision ไม่ตรงกับที่ต้องการ — ข้อความแปลแล้ว แสดงตรง ๆ */
class RevisionMismatchError extends Error {}

interface BudgetLineFormProps {
  readonly year: number;
  /** ชุดที่เปิดมาจาก list (ไว้โชว์หัวฟอร์ม/กลับ list) — null = ปีนี้ยังไม่มีชุดงบ */
  readonly budget: BudgetDetail | null;
  /** ทุก revision ของปี (พร้อมบรรทัด) เรียงตาม revision */
  readonly sets: BudgetDetail[];
  /** null = เพิ่มบรรทัดใหม่ */
  readonly group: BudgetGroup | null;
  /** บรรทัดของงบ Annual ปีก่อน ไว้จับคู่จากตัวระบุที่เลือกบนฟอร์ม */
  readonly prevGroups: readonly BudgetGroup[];
  readonly prevLoading: boolean;
  /** บรรทัดของงบ Annual ปีถัดไป — คอลัมน์ "ปีถัดไป" แก้ได้และบันทึกลงชุดนี้ */
  readonly nextGroups: readonly BudgetGroup[];
  /** ชุด Annual ของปีถัดไป — undefined = ยังไม่มี (สร้างตอน Save ถ้ามียอด) */
  readonly nextAnnual: BudgetDetail | undefined;
  readonly nextLoading: boolean;
  readonly readOnly: boolean;
}

/** ฟอร์มเต็มหน้าของบรรทัดงบหนึ่งบรรทัด (12 งวด + dimension + ยอดปีก่อน + ล็อกงวดปิด) */
export function BudgetLineForm({
  year,
  budget,
  sets,
  group,
  prevGroups,
  prevLoading,
  nextGroups,
  nextAnnual,
  nextLoading,
  readOnly,
}: BudgetLineFormProps) {
  const t = useTranslations("accounting.glBudget");
  const buCode = useBuCode();
  const errorToast = useErrorToast();
  const navigate = useNavigate();
  const create = useCreateBudget();
  const update = useUpdateBudget();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const uid = useId();
  const costCenterFieldId = `${uid}-cost-center`;
  const accountFieldId = `${uid}-account`;
  const accountErrorId = `${uid}-account-error`;

  const [costCenterId, setCostCenterId] = useState<string | null>(
    group?.cost_center_id ?? null,
  );
  const [accountId, setAccountId] = useState(group?.chart_of_accounts_id ?? "");
  const [dimensions, setDimensions] = useState<DimensionRef[]>(
    group?.dimensions ?? [],
  );
  // บรรทัดเดิมของแต่ละ revision (match ด้วย groupKey) — ไม่มีชุด/ไม่มีบรรทัดในชุดนั้น = null
  const origByRev = useMemo(() => {
    const m = new Map<number, BudgetGroup | null>();
    for (const r of REVISIONS) {
      const set = sets.find((x) => x.revision === r);
      m.set(
        r,
        (group && set
          ? groupBudgetLines(set.lines).find((g) => g.key === group.key)
          : null) ?? null,
      );
    }
    return m;
  }, [sets, group]);
  const [amountsByRev, setAmountsByRev] = useState<Record<number, number[]>>(
    () =>
      Object.fromEntries(
        REVISIONS.map((r) => [
          r,
          [...(origByRev.get(r)?.amounts ?? Array<number>(12).fill(0))],
        ]),
      ),
  );
  const amounts = amountsByRev[0];
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // บรรทัดใหม่ที่ cost center + บัญชี + dimension ซ้ำกับบรรทัดเดิมในชุดนี้ = เด้งถามให้เปิดบรรทัดเดิม
  // (รวมทุก revision ของปี) · เก็บ revision ของชุดที่พบไว้เปิดบรรทัดเดิม
  const existingGroups = useMemo(() => {
    if (group) return [];
    const m = new Map<string, BudgetGroup & { rev: number }>();
    for (const set of sets)
      for (const g of groupBudgetLines(set.lines))
        if (!m.has(g.key)) m.set(g.key, { ...g, rev: set.revision });
    return [...m.values()];
  }, [group, sets]);
  const [pickPrevOpen, setPickPrevOpen] = useState(false);
  const [duplicate, setDuplicate] = useState<
    (BudgetGroup & { rev: number }) | null
  >(null);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const findDuplicate = (
    cc: string | null,
    acc: string,
    dims: DimensionRef[],
  ) => {
    return findGroupByIdentity(existingGroups, cc, acc, dims);
  };
  const checkDuplicate = (
    cc: string | null,
    acc: string,
    dims: DimensionRef[],
    force = false,
  ): boolean => {
    const match = findDuplicate(cc, acc, dims);
    if (match && (force || match.key !== dismissedKey)) setDuplicate(match);
    return match !== null;
  };
  const openExisting = (g: BudgetGroup & { rev: number }) => {
    const set = sets.find((x) => x.revision === g.rev);
    if (!set) return;
    const sp = new URLSearchParams({
      key: g.key,
      year: String(year),
      rev: String(set.revision),
    });
    navigate(`${LIST_PATH}/${set.id}/line?${sp.toString()}`);
  };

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
          .filter((p) => p.fiscal_year === year)
          .map((p) => [p.period_number, p]),
      ),
    [periods.data, year],
  );
  const isLocked = (n: number) => {
    const s = periodRows.get(n)?.status;
    return s === "closed" || s === "locked";
  };
  const nextPeriodRows = useMemo(
    () =>
      new Map(
        (periods.data ?? [])
          .filter((p) => p.fiscal_year === year + 1)
          .map((p) => [p.period_number, p.status]),
      ),
    [periods.data, year],
  );
  const isLockedNext = (n: number) => {
    const s = nextPeriodRows.get(n);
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

  const setAmount = (rev: number, idx: number, value: number) =>
    setAmountsByRev((cur) => ({
      ...cur,
      [rev]: cur[rev].map((a, i) => (i === idx ? value : a)),
    }));

  const prev =
    findGroupByIdentity(prevGroups, costCenterId, accountId, dimensions) ??
    undefined;

  // ปีถัดไป: ยังไม่แตะ = แสดงบรรทัดปีถัดไปที่ตัวระบุตรงกัน · แตะแล้ว = ค่าที่ผู้ใช้แก้ (บันทึกตอน Save)
  const nextMatch =
    findGroupByIdentity(nextGroups, costCenterId, accountId, dimensions) ??
    null;
  const [nextEdited, setNextEdited] = useState<number[] | null>(null);
  const nextAmounts = nextEdited ?? nextMatch?.amounts ?? ZERO_AMOUNTS;
  const setNextAmount = (idx: number, value: number) =>
    setNextEdited(nextAmounts.map((a, i) => (i === idx ? value : a)));
  // Annual ปีนี้ → ปีถัดไป ข้ามงวดที่ล็อกของปีถัดไป
  const copyToNext = () => {
    if (readOnly) return;
    setNextEdited(
      nextAmounts.map((a, i) =>
        isLockedNext(i + 1) ? a : (amountsByRev[0][i] ?? 0),
      ),
    );
  };

  const copyFromPrev = () => {
    if (!prev || readOnly) return;
    setAmountsByRev((cur) => ({
      ...cur,
      0: cur[0].map((a, i) => (isLocked(i + 1) ? a : (prev.amounts[i] ?? 0))),
    }));
  };

  // เลือกบรรทัดปีก่อน — ตั้ง state ตรง ๆ ไม่ผ่าน onValueChange ของ lookup (กันล้าง dimension)
  const pickFromPrevious = (g: BudgetGroup) => {
    setCostCenterId(g.cost_center_id);
    setAccountId(g.chart_of_accounts_id);
    setDimensions(g.dimensions);
    setAmountsByRev((cur) => ({
      ...cur,
      0: cur[0].map((a, i) => (isLocked(i + 1) ? a : (g.amounts[i] ?? 0))),
    }));
  };

  // คัดลอกคอลัมน์ซ้ายมือ (Annual → Rev 1, Rev 1 → Rev 2, …) ข้ามงวดที่ล็อก
  const copyFromLeft = (rev: number) => {
    if (readOnly || rev < 1) return;
    setAmountsByRev((cur) => ({
      ...cur,
      [rev]: cur[rev].map((a, i) =>
        isLocked(i + 1) ? a : (cur[rev - 1][i] ?? 0),
      ),
    }));
  };

  // กลับ list พร้อมปี + revision เดิม (ชุดที่เพิ่งสร้างไม่ส่ง rev → list เลือกเอง)
  const backToList = (rev?: number) => {
    const sp = new URLSearchParams({ year: String(year) });
    if (rev != null) sp.set("rev", String(rev));
    navigate(`${LIST_PATH}?${sp.toString()}`);
  };

  const save = () => {
    if (readOnly) return;
    setSubmitAttempted(true);
    const parsed = budgetGroupFormSchema.safeParse({
      cost_center_id: costCenterId,
      chart_of_accounts_id: accountId,
      dimensions,
      amounts,
    });
    if (!parsed.success || invalidIds.size > 0) return;
    // บันทึกบรรทัดใหม่ที่ซ้ำ = backend ตอบ 409 อยู่แล้ว ถามก่อนให้เปิดบรรทัดเดิมแทน
    if (
      !group &&
      checkDuplicate(
        parsed.data.cost_center_id,
        parsed.data.chart_of_accounts_id,
        dimensions,
        true,
      )
    )
      return;
    const next = {
      cost_center_id: parsed.data.cost_center_id,
      chart_of_accounts_id: parsed.data.chart_of_accounts_id,
      dimensions,
    };
    // delta ของแต่ละ revision เทียบกับบรรทัดเดิมของชุดนั้น — ตัวระบุ (cc/บัญชี/dimension) ใช้ร่วมทุก revision
    const steps = REVISIONS.flatMap((rev) => {
      const orig = origByRev.get(rev) ?? null;
      const target = { ...next, amounts: amountsByRev[rev] };
      const delta = groupDelta(
        orig,
        target,
        orig ? identityChanged(orig, target) : false,
      );
      return delta.add.length + delta.update.length + delta.remove.length > 0
        ? [{ rev, delta }]
        : [];
    });
    // ปีถัดไปบันทึกลง Annual ของปีถัดไป เทียบกับบรรทัดที่ตัวระบุตรงกัน (ไม่มี = เพิ่มใหม่)
    const nextDelta = nextEdited
      ? groupDelta(nextMatch, { ...next, amounts: nextEdited }, false)
      : null;
    const hasNext =
      nextDelta !== null &&
      nextDelta.add.length + nextDelta.update.length + nextDelta.remove.length >
        0;
    if (steps.length === 0 && !hasNext) {
      backToList(budget?.revision);
      return;
    }
    void (async () => {
      setSaving(true);
      try {
        // ยิงทีละชุดตามลำดับ revision — backend ตั้งเลข revision เอง (เลขว่างต่ำสุด: 0 ก่อน แล้วเติมช่องว่าง)
        // จึงสร้างชุดว่างไปเรื่อย ๆ จนได้เลขเป้าหมาย แล้วใช้เลขที่ backend ตอบกลับจริง ไม่เดาเอง
        // (ปีที่ไม่มี rev 0 แต่มี Rev 1 — ชุดงบประจำปีถูกลบ — เคยพังตรงนี้เพราะเดาว่าเป็น max+1)
        const ids = new Map(
          sets.map((x) => [x.revision, { id: x.id, v: x.doc_version }]),
        );
        for (const { rev, delta } of steps) {
          while (!ids.has(rev)) {
            const created = await create.mutateAsync({
              fiscal_year: year,
              name: `Budget ${year}`,
            });
            const got = created.revision;
            // backend ที่ยังออกเลข max+1 อาจข้ามเลขเป้าหมาย — หยุดก่อนวนไม่จบ
            if (got == null || got > rev || ids.has(got))
              throw new RevisionMismatchError(
                t("revisionCreateMismatch", { rev }),
              );
            ids.set(got, { id: created.id, v: 0 });
          }
          const target = ids.get(rev)!;
          await update.mutateAsync({
            id: target.id,
            doc_version: target.v,
            details: delta,
          });
        }
        if (hasNext) {
          let target = nextAnnual
            ? { id: nextAnnual.id, v: nextAnnual.doc_version }
            : null;
          if (!target) {
            // ปีถัดไปยังไม่มีชุด — backend ออกเลขว่างต่ำสุด ต้องได้ 0 (Annual)
            const created = await create.mutateAsync({
              fiscal_year: year + 1,
              name: `Budget ${year + 1}`,
            });
            if (created.revision !== 0)
              throw new RevisionMismatchError(
                t("revisionCreateMismatch", { rev: 0 }),
              );
            target = { id: created.id, v: 0 };
          }
          await update.mutateAsync({
            id: target.id,
            doc_version: target.v,
            details: nextDelta,
          });
        }
        toast.success(t("groupSaved"));
        backToList(budget?.revision);
      } catch (err) {
        // บางชุดอาจบันทึกไปแล้ว — โหลดสถานะจริงใหม่ ผู้ใช้เห็นว่าอะไรค้าง
        if (err instanceof RevisionMismatchError) toast.error(err.message);
        else errorToast(err);
        void queryClient.invalidateQueries({
          queryKey: BUDGET_QUERY_KEYS.root(buCode ?? ""),
        });
      } finally {
        setSaving(false);
      }
    })();
  };

  const accountError =
    submitAttempted && !accountId ? t("accountRequired") : undefined;
  const dimensionsLoadError =
    dimensionQuery.isError || rulesQuery.isError
      ? t("dimensionsLoadError")
      : undefined;

  // Tab ออกจากช่องสุดท้ายของแถวตัวระบุ (cc · บัญชี · dimension) → ไป Annual งวด 1 ตรง ๆ
  // ไม่แวะปุ่มคัดลอกบนหัวตาราง · popover ที่ portal ออกไปไม่อยู่ใน container จึงไม่โดนดัก
  const onIdentityKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || e.shiftKey || readOnly) return;
    const focusables = [
      ...e.currentTarget.querySelectorAll<HTMLElement>(
        "button, input, select, textarea, [tabindex]:not([tabindex='-1'])",
      ),
      // Radix Select วาง <select> ซ่อนไว้ (tabindex -1, aria-hidden) — ต้องตัดทิ้ง
      // ไม่งั้นมันกลายเป็น "ตัวสุดท้าย" แล้ว Tab จาก dimension ไม่ถูกดัก
    ].filter(
      (el) =>
        !(el as HTMLButtonElement).disabled &&
        el.tabIndex >= 0 &&
        !el.closest("[aria-hidden='true']"),
    );
    if (e.target !== focusables.at(-1)) return;
    if (focusBudgetCell(document.getElementById(FORM_ID), null)) {
      e.preventDefault();
    }
  };

  const title = group
    ? [costCenter?.code, account?.code].filter(Boolean).join(" · ") ||
      t("editGroup")
    : t("addGroup");

  return (
    <FormPageShell
      width="wide"
      header={
        <FormToolbar
          mode="edit"
          formId={FORM_ID}
          isPending={saving}
          title={title}
          // ฟอร์มแก้ทุก revision พร้อมกัน — สถานะของแต่ละ revision อยู่ที่หัวคอลัมน์ ไม่ผูกกับชุดที่เปิดมา
          subtitle={t("editorDesc", { year })}
          onBack={() => backToList(budget?.revision)}
          onCancel={() => backToList(budget?.revision)}
          // อ่านอย่างเดียว = ไม่มีปุ่ม Save (Cancel ยังอยู่)
          submitSlot={readOnly ? <></> : undefined}
        />
      }
    >
      <form
        id={FORM_ID}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {inactiveNames.length > 0 && (
          <div
            role="status"
            className="border-warning/40 bg-warning/10 text-warning-ink flex items-start gap-2 rounded-md border px-3 py-2"
          >
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              {t("inactiveWarning", { items: inactiveNames.join(", ") })}
            </span>
          </div>
        )}

        {group === null && !readOnly && (
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={prevLoading || prevGroups.length === 0}
              onClick={() => setPickPrevOpen(true)}
            >
              <Copy />
              {t("pickPrevButton", { year: year - 1 })}
            </Button>
            <PreviousYearLineDialog
              open={pickPrevOpen}
              onOpenChange={setPickPrevOpen}
              year={year - 1}
              groups={prevGroups}
              isTaken={(g) =>
                findGroupByIdentity(
                  existingGroups,
                  g.cost_center_id,
                  g.chart_of_accounts_id,
                  g.dimensions,
                ) !== null
              }
              onPick={pickFromPrevious}
            />
          </div>
        )}

        {/* cost center · บัญชี · dimension เป็นตัวระบุบรรทัดชุดเดียวกัน — เรียงแถวเดียวบนจอกว้าง ให้ตาราง 12 งวดพ้นจอ */}
        <div
          onKeyDown={onIdentityKeyDown}
          className={cn(
            DOC_HEADER_CARD,
              "grid gap-3 sm:grid-cols-2",
            visibleDimensions.length > 0 && "xl:grid-cols-[1fr_1fr_auto]",
          )}
        >
          <Field>
            <FieldLabel htmlFor={costCenterFieldId}>
              {t("costCenter")}
            </FieldLabel>
            <LookupCostCenter
              id={costCenterFieldId}
              value={costCenterId}
              onValueChange={(id) => {
                setCostCenterId(id);
                checkDuplicate(id, accountId, dimensions);
              }}
              allowDeselect
              disabled={readOnly}
            />
          </Field>
          <Field data-invalid={accountError ? true : undefined}>
            <FieldLabel htmlFor={accountFieldId} required={!readOnly}>
              {t("account")}
            </FieldLabel>
            {/* API ต้องการ uuid ของบัญชี — LookupChartOfAccount ส่ง code ออกมา */}
            <LookupChartOfAccountById
              id={accountFieldId}
              ariaDescribedBy={accountError ? accountErrorId : undefined}
              value={accountId || null}
              onValueChange={(id) => {
                const next = id ?? "";
                const dims = next !== accountId ? [] : dimensions;
                if (next !== accountId) setDimensions([]);
                setAccountId(next);
                checkDuplicate(costCenterId, next, dims);
              }}
              error={accountError}
              disabled={readOnly}
            />
            {accountError && (
              <FieldError id={accountErrorId}>{accountError}</FieldError>
            )}
          </Field>
          {visibleDimensions.length > 0 && (
            <Field>
              <FieldLabel>{t("dimensions")}</FieldLabel>
              <LineDimensionStrip
                dimensions={visibleDimensions}
                value={dimensions}
                onChange={(next) => {
                  setDimensions(next);
                  checkDuplicate(costCenterId, accountId, next);
                }}
                readOnly={readOnly}
                disabled={dimensionQuery.isPending || dimensionQuery.isError}
                requiredIds={requiredIds}
                invalidIds={submitAttempted ? invalidIds : undefined}
                rowLabel={account?.code ?? ""}
                message={dimensionsLoadError}
              />
            </Field>
          )}
        </div>

        <BudgetLineWorksheet
          amountsByRev={amountsByRev}
          prevYear={year - 1}
          prevAmounts={prev?.amounts}
          nextAmounts={nextAmounts}
          nextLoading={nextLoading}
          isLockedNext={isLockedNext}
          onChangeNext={setNextAmount}
          onCopyToNext={copyToNext}
          periodEnd={(n) => periodRows.get(n)?.end_date}
          isLocked={isLocked}
          readOnly={readOnly}
          onChange={setAmount}
          onCopyFromLeft={copyFromLeft}
          onCopyFromPrevious={copyFromPrev}
        />
      </form>
      <ConfirmDialog
        open={duplicate !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDismissedKey(duplicate?.key ?? null);
            setDuplicate(null);
          }
        }}
        title={t("duplicateTitle")}
        description={t("duplicateDesc")}
        confirmText={t("openExisting")}
        onConfirm={() => duplicate && openExisting(duplicate)}
      />
    </FormPageShell>
  );
}
