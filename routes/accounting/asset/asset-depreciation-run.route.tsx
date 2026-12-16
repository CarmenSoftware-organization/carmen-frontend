import { useState } from "react";
import { Ban, Calculator } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { CompactSection, FieldGrid } from "@/components/share/compact-section";
import { FormToolbar, ToolbarLabel } from "@/components/share/form-toolbar";
import { SettingField } from "@/components/share/setting-field";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Field, FieldLabel, FieldSelect } from "@/components/ui/field";
import { SelectContent, SelectItem } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { SummaryFooterBar } from "@/components/ui/summary-bar";
import { Textarea } from "@/components/ui/textarea";
import { PERMISSIONS } from "@/constant/permissions";
import { useGlPeriods } from "@/hooks/use-accounting-master";
import { useCan } from "@/hooks/use-can";
import { resolveListPath } from "@/hooks/use-list-return";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { formatDate, isoToDateInput } from "@/lib/date-utils";
import {
  ASSET_DEPRECIATION_PATH,
  depreciationBlocker,
  depreciationPeriods,
  suggestPeriod,
} from "./asset-depreciation-model";
import { AssetDepreciationLines } from "./asset-depreciation-lines";
import {
  useDepreciationPreview,
  useDepreciationRun,
  useDepreciationRuns,
  usePostDepreciation,
  useVoidDepreciation,
  type DepreciationPreview,
  type DepreciationRunDetail,
} from "./use-asset-depreciation";

const JV_PATH = "/general-ledger/journal-voucher";
const DESTRUCTIVE_ACTION =
  "text-destructive hover:bg-destructive/10 hover:text-destructive";
const FORM_ID = "asset-depreciation-run";

/** `/asset/depreciation/new` = เลือกงวด → preview → post · `/asset/depreciation/:id` = ดูรอบและ void */
export function Component() {
  const { id } = useParams();
  return id === "new" ? <NewRun /> : <RunDetail id={id} />;
}

function useBackToList() {
  const navigate = useNavigate();
  const location = useLocation();
  return () =>
    navigate(resolveListPath(ASSET_DEPRECIATION_PATH, location.state));
}

function NewRun() {
  const t = useTranslations("accounting.assetDepreciation");
  const navigate = useNavigate();
  const back = useBackToList();
  const money = useAmountFormatter();
  const { dateFormat, defaultCurrencyCode } = useProfile();
  const { canWrite, can } = useCan();
  const canPost = canWrite && can(PERMISSIONS.accounting.asset.post);
  const periodsQuery = useGlPeriods();
  const periods = depreciationPeriods(periodsQuery.data);
  const latest = useDepreciationRuns({
    page: 1,
    perpage: 1,
    filter: "status|string:posted",
    sort: "fiscal_year:desc,period_no:desc",
  });
  const [picked, setPicked] = useState<string>();
  const suggested = suggestPeriod(
    periods,
    latest.data?.data[0],
    isoToDateInput(new Date().toISOString()),
  );
  const periodId = picked ?? (latest.isPending ? undefined : suggested?.id);
  const preview = useDepreciationPreview(periodId);
  const post = usePostDepreciation();
  const [confirming, setConfirming] = useState(false);
  const blocker = preview.data ? depreciationBlocker(preview.data) : null;

  function confirmPost() {
    if (!periodId) return;
    post.mutate(
      { gl_period_id: periodId },
      {
        onSuccess: (response) => {
          toast.success(
            t("posted", { journal: response?.data?.gl_jv_no ?? "" }),
          );
          setConfirming(false);
          const skippedCount = response?.data?.skipped?.length ?? 0;
          if (skippedCount > 0)
            toast.warning(t("skipped", { count: skippedCount }), {
              duration: 10000,
            });
          if (response?.data?.id)
            navigate(`${ASSET_DEPRECIATION_PATH}/${response.data.id}`, {
              replace: true,
            });
        },
        onError: () => setConfirming(false),
      },
    );
  }

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-4 px-4">
      <FormToolbar
        title={t("newRun")}
        mode="view"
        formId={FORM_ID}
        isPending={post.isPending}
        flush
        onBack={back}
        onCancel={back}
      />
      <div className="min-w-0 flex-1">
        <CompactSection title={t("sections.period")} first>
          <FieldGrid>
            <Field className="min-w-0">
              <FieldLabel htmlFor="asset-depreciation-period" required>
                {t("period")}
              </FieldLabel>
              <FieldSelect
                id="asset-depreciation-period"
                value={periodId ?? ""}
                disabled={periodsQuery.isPending || post.isPending}
                placeholder={t("periodPlaceholder")}
                onValueChange={(value) => {
                  // Radix ส่ง "" ตอนรายการยังโหลดไม่ครบ — ไม่ใช่ผู้ใช้เลือก
                  if (value) setPicked(value);
                }}
              >
                <SelectContent>
                  {periods.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {t("periodOption", {
                        year: p.fiscal_year,
                        no: p.period_number,
                        month: p.start_date.slice(0, 7),
                      })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </FieldSelect>
              <p className="text-muted-foreground text-xs">{t("periodHint")}</p>
            </Field>
            {preview.data && (
              <SettingField
                label={t("runDate")}
                value={formatDate(preview.data.period.end_date, dateFormat)}
              />
            )}
          </FieldGrid>
        </CompactSection>
        <div className="mt-5" />
        {preview.isPending && periodId ? (
          <Skeleton className="h-40 w-full" />
        ) : preview.error ? (
          <ErrorState
            error={preview.error}
            message={t("previewError")}
            onRetry={() => preview.refetch()}
          />
        ) : preview.data ? (
          <PreviewBody
            preview={preview.data}
            blocker={blocker}
            currency={defaultCurrencyCode ?? ""}
          />
        ) : null}
        <div className="mt-5" />
        <SummaryFooterBar
          hasRecord={!!preview.data}
          items={[
            {
              key: "count",
              label: t("assetCount"),
              value: String(preview.data?.asset_count ?? 0),
            },
            {
              key: "total",
              label: t("totalAmount"),
              value: money(preview.data?.total_amount ?? 0),
              suffix: defaultCurrencyCode ?? "",
              emphasis: true,
            },
          ]}
        >
          <Button
            type="button"
            size="sm"
            disabled={
              !canPost || !preview.data || blocker !== null || post.isPending
            }
            title={canPost ? undefined : t("postNoPermission")}
            onClick={() => setConfirming(true)}
          >
            <Calculator />
            {t("post")}
          </Button>
        </SummaryFooterBar>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!open && !post.isPending) setConfirming(false);
        }}
        title={t("postConfirm", { period: preview.data?.period.label ?? "" })}
        description={t("postHint", {
          count: preview.data?.asset_count ?? 0,
          total: money(preview.data?.total_amount ?? 0),
          currency: defaultCurrencyCode ?? "",
        })}
        onConfirm={confirmPost}
      />
    </div>
  );
}

function PreviewBody({
  preview,
  blocker,
  currency,
}: {
  readonly preview: DepreciationPreview;
  readonly blocker: ReturnType<typeof depreciationBlocker>;
  readonly currency: string;
}) {
  const t = useTranslations("accounting.assetDepreciation");
  const money = useAmountFormatter();
  const run = preview.existing_run ?? preview.later_run;
  const skipped = preview.skipped ?? [];
  return (
    <>
      {blocker && (
        <p
          role={blocker === "nothingDue" ? "status" : "alert"}
          className={`mb-3 text-xs ${blocker === "nothingDue" ? "text-muted-foreground" : "text-warning-ink"}`}
        >
          {t(`blockers.${blocker}`, {
            categories: preview.missing_account_categories.join(", "),
            period: run?.period_label ?? "",
          })}{" "}
          {run && (blocker === "alreadyRun" || blocker === "laterRun") && (
            <Link
              className="text-primary hover:underline"
              to={`${ASSET_DEPRECIATION_PATH}/${run.id}`}
            >
              {t("openRun")}
            </Link>
          )}
        </p>
      )}
      {skipped.length > 0 && (
        <p role="status" className="text-warning-ink mb-3 text-xs">
          {t("skipped", { count: skipped.length })}{" "}
          <span className="text-muted-foreground break-all">
            {skipped.map((s) => s.asset_no).join(", ")}
          </span>{" "}
          <Link
            className="text-primary hover:underline"
            to="/config/asset-category"
          >
            {t("skippedLink")}
          </Link>
        </p>
      )}
      {preview.category_totals.length > 0 && (
        <CompactSection
          title={t("sections.journal")}
          description={t("journalHint")}
        >
          <ul className="grid gap-1 text-xs">
            {preview.category_totals.map((c) => (
              <li
                key={c.asset_category_id}
                className="flex items-center justify-between gap-3"
              >
                <span className="min-w-0 truncate">
                  {c.category_code} · {c.category_name}
                  {(!c.dep_expense_account_id || !c.accum_dep_account_id) && (
                    <span className="text-warning-ink ml-2">
                      {t("accountMissing")}
                    </span>
                  )}
                </span>
                <span className="font-medium tabular-nums">
                  {money(c.amount)} {currency}
                </span>
              </li>
            ))}
          </ul>
        </CompactSection>
      )}
      <div className="mt-5" />
      <CompactSection
        title={t("sections.lines")}
        count={preview.lines.length}
        frameless
      >
        <AssetDepreciationLines lines={preview.lines} currency={currency} />
      </CompactSection>
    </>
  );
}

function RunDetail({ id }: { readonly id?: string }) {
  const t = useTranslations("accounting.assetDepreciation");
  const run = useDepreciationRun(id);
  if (run.isPending) return <Skeleton className="h-40 w-full" />;
  if (run.error || !run.data)
    return (
      <ErrorState
        error={run.error}
        notFoundMessage={t("notFound")}
        backTo={ASSET_DEPRECIATION_PATH}
        onRetry={() => run.refetch()}
      />
    );
  return (
    <RunView key={`${run.data.id}:${run.data.doc_version}`} run={run.data} />
  );
}

function RunView({ run }: { readonly run: DepreciationRunDetail }) {
  const t = useTranslations("accounting.assetDepreciation");
  const tc = useTranslations("common");
  const back = useBackToList();
  const money = useAmountFormatter();
  const { dateFormat, defaultCurrencyCode } = useProfile();
  const { canWrite, can } = useCan();
  const canVoid =
    run.status === "posted" &&
    canWrite &&
    can(PERMISSIONS.accounting.asset.void);
  const voidRun = useVoidDepreciation();
  const [voidOpen, setVoidOpen] = useState(false);
  const [reason, setReason] = useState("");
  const currency = defaultCurrencyCode ?? "";

  function closeVoid() {
    setVoidOpen(false);
    setReason("");
  }
  function confirmVoid() {
    voidRun.mutate(
      { id: run.id, reason: reason.trim(), doc_version: run.doc_version },
      {
        onSuccess: () => {
          toast.success(t("voided"));
          closeVoid();
        },
      },
    );
  }

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-4 px-4">
      <FormToolbar
        title={t("runTitle", { period: run.period_label })}
        mode="view"
        formId={FORM_ID}
        isPending={voidRun.isPending}
        flush
        badges={
          <StatusChip status={run.status} label={t(`statuses.${run.status}`)} />
        }
        onBack={back}
        onCancel={back}
      >
        {canVoid && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={DESTRUCTIVE_ACTION}
            disabled={voidRun.isPending}
            onClick={() => setVoidOpen(true)}
            title={t("void")}
          >
            <Ban />
            <ToolbarLabel>{t("void")}</ToolbarLabel>
          </Button>
        )}
      </FormToolbar>
      <div className="min-w-0 flex-1">
        {run.status === "void" && run.void_reason && (
          <p role="status" className="text-muted-foreground mb-3 text-xs">
            {t("voidedBecause", { reason: run.void_reason })}
          </p>
        )}
        <CompactSection title={t("sections.period")} first>
          <FieldGrid>
            <SettingField
              label={t("period")}
              value={t("periodOption", {
                year: run.fiscal_year,
                no: run.period_no,
                month: run.period_label,
              })}
            />
            <SettingField
              label={t("runDate")}
              value={formatDate(run.run_date, dateFormat)}
            />
            <SettingField
              label={t("postedAt")}
              value={
                run.posted_at ? formatDate(run.posted_at, dateFormat) : "—"
              }
            />
            {run.gl_jv_id && (
              <div className="min-w-0">
                <div className="text-muted-foreground text-xs">
                  {t("journal")}
                </div>
                <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs font-medium">
                  <Link
                    className="text-primary hover:underline"
                    to={`${JV_PATH}/${run.gl_jv_id}`}
                  >
                    {run.gl_jv_no || t("journal")}
                  </Link>
                  {run.void_gl_jv_id && (
                    <Link
                      className="text-primary hover:underline"
                      to={`${JV_PATH}/${run.void_gl_jv_id}`}
                    >
                      {run.void_gl_jv_no || t("voidJournal")}
                    </Link>
                  )}
                </div>
              </div>
            )}
          </FieldGrid>
        </CompactSection>
        <div className="mt-5" />
        <CompactSection
          title={t("sections.lines")}
          count={run.lines.length}
          frameless
        >
          <AssetDepreciationLines lines={run.lines} currency={currency} />
        </CompactSection>
        <div className="mt-5" />
        <SummaryFooterBar
          hasRecord
          items={[
            {
              key: "count",
              label: t("assetCount"),
              value: String(run.asset_count),
            },
            {
              key: "total",
              label: t("totalAmount"),
              value: money(run.total_amount),
              suffix: currency,
              emphasis: true,
            },
          ]}
        />
      </div>
      <Dialog
        open={voidOpen}
        onOpenChange={(open) => {
          if (!open && !voidRun.isPending) closeVoid();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t("voidConfirm", { period: run.period_label })}
            </DialogTitle>
            <DialogDescription>{t("voidHint")}</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="asset-depreciation-void-reason" required>
              {t("voidReason")}
            </FieldLabel>
            <Textarea
              id="asset-depreciation-void-reason"
              value={reason}
              maxLength={255}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={voidRun.isPending}
              onClick={closeVoid}
            >
              {tc("cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={voidRun.isPending || !reason.trim()}
              onClick={confirmVoid}
            >
              {t("void")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
