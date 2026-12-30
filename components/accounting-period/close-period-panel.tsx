import { useCallback, useId, useMemo, useState } from "react";
import { Link } from "react-router";
import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { ClosePeriodHistory } from "@/components/accounting-period/close-period-history";
import { CompactSection } from "@/components/share/compact-section";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { WarningDialog } from "@/components/ui/warning-dialog";
import { useGlPeriods } from "@/hooks/use-accounting-master";
import { useCan } from "@/hooks/use-can";
import { useLicensedPeriodModules } from "@/hooks/use-licensed-period-modules";
import { useLocale } from "@/hooks/use-locale";
import { usePeriodAction } from "@/hooks/use-period-action";
import { PERMISSIONS } from "@/constant/permissions";
import {
  blockingModules,
  closedHistory,
  hasModuleData,
  nextPeriodToClose,
} from "@/lib/accounting-period/period-sequence";
import { formatDate } from "@/lib/date-utils";
import { getUserErrorMessage } from "@/lib/error-message";
import type { GlPeriodMaster, PeriodLedger } from "@/types/accounting-master";

interface PendingConfirm {
  readonly period: GlPeriodMaster;
  readonly action: "close" | "reopen";
}

const LEDGER_LABEL: Record<string, string> = {
  ap: "AP",
  ar: "AR",
  asset: "FA",
};

/** การ์ด "งวดถัดไปที่ต้องปิด" + ตารางประวัติงวดที่ปิดแล้ว ของ ledger เดียว */
export function ClosePeriodPanel({
  ledger,
}: {
  readonly ledger: PeriodLedger;
}) {
  "use no memo";
  const t = useTranslations("closePeriod");
  const tErr = useTranslations("errors");
  const { can } = useCan();
  const { dateFormat } = useLocale();
  const periodQuery = useGlPeriods();
  const licensed = useLicensedPeriodModules();
  const { run, pendingId } = usePeriodAction();
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);
  const [warning, setWarning] = useState("");
  const blockedId = useId();

  const perms = PERMISSIONS.accounting.config[ledger];
  const canClose = can(perms.close);
  const canReopen = can(perms.reopen);
  const canGenerateYear = can(PERMISSIONS.accounting.config.gl.view);

  const periods = useMemo(() => periodQuery.data ?? [], [periodQuery.data]);
  const next = useMemo(
    () => nextPeriodToClose(periods, ledger),
    [periods, ledger],
  );
  const history = useMemo(
    () => closedHistory(periods, ledger),
    [periods, ledger],
  );
  const ready = !periodQuery.isLoading && !periodQuery.isError;

  const onReopen = useCallback(
    (period: GlPeriodMaster) => setConfirm({ period, action: "reopen" }),
    [],
  );

  const submit = async () => {
    if (!confirm) return;
    const { period, action } = confirm;
    try {
      await run(period.id, ledger, action);
      toast.success(
        t(action === "close" ? "closedToast" : "reopenedToast", {
          period: period.period_number,
        }),
      );
    } catch (err) {
      setWarning(getUserErrorMessage(err, tErr));
    } finally {
      // ปิดหลังข้อมูลใหม่มาแล้ว — ตอนคืนโฟกัสจะรู้ว่าปุ่มเดิมยังกดได้ไหม
      setConfirm(null);
    }
  };

  if (
    ready &&
    ledger !== "gl" &&
    periods.length > 0 &&
    !hasModuleData(periods)
  ) {
    return (
      <Empty className="border py-10">
        <EmptyHeader>
          <EmptyTitle>{t("noModuleData")}</EmptyTitle>
          <EmptyDescription>{t("noModuleDataDesc")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (ready && periods.length === 0) {
    return (
      <Empty className="border py-10">
        <EmptyHeader>
          <EmptyTitle>{t("noFiscalYear")}</EmptyTitle>
          <EmptyDescription>{t("noFiscalYearDesc")}</EmptyDescription>
        </EmptyHeader>
        {canGenerateYear && (
          <Link
            to="/system-admin/period"
            className="text-primary text-sm font-semibold underline-offset-2 hover:underline"
          >
            {t("generateFiscalYear")}
          </Link>
        )}
      </Empty>
    );
  }

  const blockers =
    ledger === "gl" && next ? blockingModules(next, licensed) : [];

  return (
    <div className="flex min-w-0 flex-col">
      {periodQuery.isError && (
        <ErrorState
          error={periodQuery.error}
          message={t("loadError")}
          onRetry={() => void periodQuery.refetch()}
        />
      )}

      {/* ที่รับโฟกัสเมื่อปุ่มที่เปิดกล่องยืนยันหายไปหรือกดไม่ได้แล้ว */}
      <div
        role="group"
        aria-label={t("nextTitle")}
        tabIndex={-1}
        data-focus-fallback
        className="outline-none"
      >
        <CompactSection title={t("nextTitle")} first>
          {periodQuery.isLoading ? (
            <div className="bg-muted h-10 w-48 animate-pulse rounded-md" />
          ) : next ? (
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <div className="min-w-0">
                <div className="text-lg font-semibold tracking-tight">
                  {t("periodLabel", {
                    period: next.period_number,
                    year: next.fiscal_year,
                  })}
                </div>
                <div className="text-muted-foreground font-mono text-xs">
                  {formatDate(next.start_date, dateFormat)} -{" "}
                  {formatDate(next.end_date, dateFormat)}
                </div>
              </div>
              {canClose && (
                <div className="flex min-w-0 flex-col items-start gap-1 @md:items-end">
                  <Button
                    aria-describedby={
                      blockers.length > 0 ? blockedId : undefined
                    }
                    disabled={blockers.length > 0 || pendingId === next.id}
                    onClick={() =>
                      setConfirm({ period: next, action: "close" })
                    }
                  >
                    <CheckCircle2 />
                    {t("close")}
                  </Button>
                  {blockers.length > 0 && (
                    <p id={blockedId} className="text-warning-ink text-xs">
                      {t("waitingFor", {
                        modules: blockers
                          .map((m) => LEDGER_LABEL[m])
                          .join(" / "),
                        period: next.period_number,
                      })}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : ready ? (
            <p className="text-muted-foreground text-sm">
              {t("allClosed")}
              {canGenerateYear && (
                <>
                  {" "}
                  <Link
                    to="/system-admin/period"
                    className="text-primary font-semibold underline-offset-2 hover:underline"
                  >
                    {t("createNextYear")}
                  </Link>
                </>
              )}
            </p>
          ) : null}
        </CompactSection>
      </div>

      <CompactSection
        title={t("historyTitle")}
        count={history.length}
        frameless
      >
        {ready && history.length === 0 ? (
          <Empty className="border py-8">
            <EmptyHeader>
              <EmptyTitle>{t("noHistory")}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <ClosePeriodHistory
            ledger={ledger}
            history={history}
            dateFormat={dateFormat}
            canReopenPermission={canReopen}
            pendingId={pendingId}
            isLoading={periodQuery.isLoading}
            onReopen={onReopen}
          />
        )}
      </CompactSection>

      {/* ต้องยกเลิกได้ — ห้ามใช้ WarningDialog ซึ่งมีปุ่มเดียวและ Esc ไม่ปิด */}
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
        title={
          confirm
            ? t(
                confirm.action === "close"
                  ? "confirmCloseTitle"
                  : "confirmReopenTitle",
              )
            : ""
        }
        description={
          confirm
            ? t(
                confirm.action === "close"
                  ? "confirmCloseDesc"
                  : "confirmReopenDesc",
                { period: confirm.period.period_number },
              )
            : ""
        }
        confirmText={confirm?.action === "reopen" ? t("reopen") : t("close")}
        isPending={pendingId !== null}
        onConfirm={() => void submit()}
      />
      <WarningDialog
        open={!!warning}
        title={t("actionBlocked")}
        description={warning}
        onConfirm={() => setWarning("")}
      />
    </div>
  );
}
