import { ConfigMasterGrid } from "@/components/share/config-master-grid";
import { useMasterGridLayout } from "@/hooks/use-config-list-table";
import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { CheckCircle2, Unlock } from "lucide-react";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { StatusDotBadge } from "@/components/ui/status-dot-badge";
import { DataGridRowActions } from "@/components/ui/data-grid/data-grid-row-actions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { indexColumn } from "@/components/ui/data-grid/columns";
import { WarningDialog } from "@/components/ui/warning-dialog";
import { ErrorState } from "@/components/ui/error-state";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { useGlPeriods } from "@/hooks/use-accounting-master";
import { useCan } from "@/hooks/use-can";
import { useLocale } from "@/hooks/use-locale";
import { PERMISSIONS } from "@/constant/permissions";
import { formatDate } from "@/lib/date-utils";
import { getUserErrorMessage } from "@/lib/error-message";
import type {
  AccountingPeriodModule,
  GlPeriodMaster,
} from "@/types/accounting-master";
import { useModulePeriodAction } from "./use-module-period-action";

interface ModulePeriodTabProps {
  readonly module: AccountingPeriodModule;
  readonly selectedYear: number;
}

interface PendingConfirm {
  readonly period: GlPeriodMaster;
  readonly action: "close" | "reopen";
}

export function ModulePeriodTab({
  module,
  selectedYear,
}: ModulePeriodTabProps) {
  "use no memo";
  const t = useTranslations("systemAdmin.accountingPeriod");
  const tErr = useTranslations("errors");
  const { can } = useCan();
  const { dateFormat } = useLocale();
  const periodQuery = useGlPeriods();
  const { run, pendingId } = useModulePeriodAction();
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);
  const [warning, setWarning] = useState("");

  const canClose = can(PERMISSIONS.accounting.config[module].close);
  const canReopen = can(PERMISSIONS.accounting.config[module].reopen);

  // เฉพาะงวด 1–12 ของปีที่เลือก
  const rows = useMemo(
    () =>
      (periodQuery.data ?? [])
        .filter(
          (p) =>
            p.fiscal_year === selectedYear &&
            p.period_number >= 1 &&
            p.period_number <= 12,
        )
        .sort((a, b) => a.period_number - b.period_number),
    [periodQuery.data, selectedYear],
  );

  // modules ไม่มีเลย (backend เก่า) → ไม่มีข้อมูลโมดูล
  const hasModuleData = rows.some((p) => !!p.modules);

  const columns = useMemo<ColumnDef<GlPeriodMaster>[]>(
    () => [
      indexColumn<GlPeriodMaster>(),
      {
        accessorKey: "period_number",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title="Period #" />
        ),
        cell: ({ row }) => (
          <span className="font-mono font-bold">
            Period {row.original.period_number}
          </span>
        ),
      },
      {
        accessorKey: "start_date",
        header: "Start Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.start_date}</span>
        ),
      },
      {
        accessorKey: "end_date",
        header: "End Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.end_date}</span>
        ),
      },
      {
        id: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => {
          const s = row.original.modules?.[module]?.status;
          if (!s) return <span className="text-muted-foreground">—</span>;
          return (
            <StatusDotBadge tone={s === "open" ? "success" : "warning"}>
              {s}
            </StatusDotBadge>
          );
        },
      },
      {
        id: "closed_at",
        header: t("closedAt"),
        enableSorting: false,
        cell: ({ row }) => {
          const at = row.original.modules?.[module]?.closed_at;
          return at ? (
            <span className="font-mono text-xs">
              {formatDate(at, dateFormat)}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          );
        },
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => {
          const p = row.original;
          const state = p.modules?.[module];
          if (!state) return null;
          if (p.status !== "open")
            return (
              <StatusDotBadge size="xs" tone="neutral">
                {t("glClosed")}
              </StatusDotBadge>
            );
          const showClose = state.status === "open" && canClose;
          const showReopen = state.status === "closed" && canReopen;
          if (!showClose && !showReopen) return null;
          return (
            <DataGridRowActions>
              {showClose && (
                <DropdownMenuItem
                  disabled={pendingId === p.id}
                  onSelect={() => setConfirm({ period: p, action: "close" })}
                >
                  <CheckCircle2 className="mr-1 size-3.5" />
                  Close Period
                </DropdownMenuItem>
              )}
              {showReopen && (
                <DropdownMenuItem
                  disabled={pendingId === p.id}
                  onSelect={() => setConfirm({ period: p, action: "reopen" })}
                >
                  <Unlock className="mr-1 size-3.5" />
                  Re-open
                </DropdownMenuItem>
              )}
            </DataGridRowActions>
          );
        },
      },
    ],
    [module, canClose, canReopen, pendingId, dateFormat, t],
  );

  const { gridRef, gridWidth, ...responsive } = useMasterGridLayout(columns, {
    grow: "status",
    widths: {
      period_number: 130,
      start_date: 125,
      end_date: 125,
      status: 110,
      closed_at: 140,
      actions: 90,
    },
    secondary: ["closed_at"],
  });

  const table = useReactTable({
    data: rows,
    ...responsive,
    getCoreRowModel: getCoreRowModel(),
  });

  const submit = async () => {
    if (!confirm) return;
    const { period, action } = confirm;
    setConfirm(null);
    try {
      await run(period.id, module, action);
      toast.success(
        t(action === "close" ? "closedToast" : "reopenedToast", {
          period: period.period_number,
        }),
      );
    } catch (err) {
      setWarning(getUserErrorMessage(err, tErr));
    }
  };

  if (!periodQuery.isLoading && !periodQuery.isError && rows.length === 0) {
    return (
      <Empty className="border py-10">
        <EmptyHeader>
          <EmptyTitle>{t("noPeriodsForYear")}</EmptyTitle>
          <EmptyDescription>{t("noPeriodsForYearDesc")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (!periodQuery.isLoading && !periodQuery.isError && !hasModuleData) {
    return (
      <Empty className="border py-10">
        <EmptyHeader>
          <EmptyTitle>{t("noModuleData")}</EmptyTitle>
          <EmptyDescription>{t("noModuleDataDesc")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {periodQuery.isError && (
        <ErrorState
          error={periodQuery.error}
          message="Unable to load periods"
          onRetry={() => void periodQuery.refetch()}
        />
      )}
      <ConfigMasterGrid
        table={table}
        gridRef={gridRef}
        gridWidth={gridWidth}
        labels={{
          period_number: "Period #",
          start_date: "Start Date",
          end_date: "End Date",
          status: "Status",
          closed_at: t("closedAt"),
        }}
        titleColumn="period_number"
        isLoading={periodQuery.isLoading}
      />
      <WarningDialog
        open={!!confirm}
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
        confirmLabel={confirm?.action === "close" ? "Close Period" : "Re-open"}
        onConfirm={() => void submit()}
      />
      <WarningDialog
        open={!!warning}
        title="Action blocked"
        description={warning}
        onConfirm={() => setWarning("")}
      />
    </div>
  );
}
