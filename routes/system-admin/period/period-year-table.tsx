import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { Check } from "lucide-react";
import { useTranslations } from "use-intl";
import { ConfigMasterGrid } from "@/components/share/config-master-grid";
import { indexColumn } from "@/components/ui/data-grid/columns";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { ErrorState } from "@/components/ui/error-state";
import { StatusDotBadge } from "@/components/ui/status-dot-badge";
import { useGlPeriods } from "@/hooks/use-accounting-master";
import { useMasterGridLayout } from "@/hooks/use-config-list-table";
import { useLicensedPeriodModules } from "@/hooks/use-licensed-period-modules";
import {
  ledgerStatus,
  sortPeriods,
} from "@/lib/accounting-period/period-sequence";
import type {
  AccountingPeriodModule,
  GlPeriodMaster,
  PeriodLedger,
} from "@/types/accounting-master";

const MODULE_BADGE: Record<AccountingPeriodModule, string> = {
  ap: "AP",
  ar: "AR",
  asset: "FA",
};

interface PeriodYearTableProps {
  readonly ledger: PeriodLedger;
  readonly year: number;
}

/** ตารางงวดทั้งปีของ ledger ที่เลือก — อ่านอย่างเดียว (ปิด/เปิดงวดทำที่ ClosePeriodPanel) */
export function PeriodYearTable({ ledger, year }: PeriodYearTableProps) {
  "use no memo";
  const t = useTranslations("systemAdmin.accountingPeriod");
  const tc = useTranslations("closePeriod");
  const periodQuery = useGlPeriods();
  const licensedModules = useLicensedPeriodModules();

  const rows = useMemo(
    () =>
      sortPeriods(
        (periodQuery.data ?? []).filter((p) => p.fiscal_year === year),
      ),
    [periodQuery.data, year],
  );

  const columns = useMemo<ColumnDef<GlPeriodMaster>[]>(
    () => [
      indexColumn<GlPeriodMaster>(),
      {
        accessorKey: "period_number",
        header: "Period #",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-mono font-bold">
            {row.original.period_number === 13
              ? "Period 13 (Year-end Adj)"
              : `Period ${row.original.period_number}`}
          </span>
        ),
      },
      {
        accessorKey: "start_date",
        header: "Start Date",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.start_date}</span>
        ),
      },
      {
        accessorKey: "end_date",
        header: "End Date",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.end_date}</span>
        ),
      },
      {
        id: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => {
          const s = ledgerStatus(row.original, ledger);
          if (!s) return <span className="text-muted-foreground">—</span>;
          if (s === "passed")
            return (
              <StatusDotBadge tone="neutral">{t("glClosed")}</StatusDotBadge>
            );
          return (
            <StatusDotBadge
              tone={
                s === "open"
                  ? "success"
                  : s === "closed"
                    ? "warning"
                    : "neutral"
              }
            >
              {s}
            </StatusDotBadge>
          );
        },
      },
      ...(ledger === "gl" && licensedModules.length > 0
        ? [
            {
              id: "sub_ledgers",
              header: t("subLedgers"),
              enableSorting: false,
              cell: ({ row }: { row: { original: GlPeriodMaster } }) => {
                const m = row.original.modules;
                // backend เก่า (ไม่ส่ง modules) → ไม่แสดงจุด
                if (!m || row.original.period_number > 12)
                  return <span className="text-muted-foreground">—</span>;
                return (
                  <div className="flex flex-wrap items-center gap-1">
                    {licensedModules.map((mod) => {
                      const closed = m[mod]?.status === "closed";
                      const status = tc(closed ? "statusClosed" : "statusOpen");
                      return (
                        <span
                          key={mod}
                          title={`${MODULE_BADGE[mod]} — ${status}`}
                        >
                          <StatusDotBadge
                            size="xs"
                            tone={closed ? "warning" : "success"}
                          >
                            {MODULE_BADGE[mod]}
                            {/* สีจุดอย่างเดียวแยกเปิด/ปิดไม่ได้สำหรับคนตาบอดสี */}
                            {closed && <Check aria-hidden="true" />}
                            <span className="sr-only">{status}</span>
                          </StatusDotBadge>
                        </span>
                      );
                    })}
                  </div>
                );
              },
            } satisfies ColumnDef<GlPeriodMaster>,
          ]
        : []),
    ],
    [ledger, licensedModules, t, tc],
  );

  const { gridRef, gridWidth, ...responsive } = useMasterGridLayout(columns, {
    grow: "status",
    widths: {
      period_number: 200,
      start_date: 125,
      end_date: 125,
      status: 130,
      sub_ledgers: 150,
    },
    secondary: ["sub_ledgers"],
  });

  const table = useReactTable({
    data: rows,
    ...responsive,
    getCoreRowModel: getCoreRowModel(),
  });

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

  return (
    <section
      aria-label={`${t("fiscalYear")} ${year}`}
      className="flex min-w-0 flex-col gap-3"
    >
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
          sub_ledgers: t("subLedgers"),
        }}
        titleColumn="period_number"
        isLoading={periodQuery.isLoading}
      />
    </section>
  );
}
