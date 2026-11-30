import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { Unlock } from "lucide-react";
import { useTranslations } from "use-intl";
import { ConfigMasterGrid } from "@/components/share/config-master-grid";
import { Button } from "@/components/ui/button";
import { StatusDotBadge } from "@/components/ui/status-dot-badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useMasterGridLayout } from "@/hooks/use-config-list-table";
import {
  canReopen,
  ledgerStatus,
} from "@/lib/accounting-period/period-sequence";
import { formatDate } from "@/lib/date-utils";
import type { GlPeriodMaster, PeriodLedger } from "@/types/accounting-master";

interface ClosePeriodHistoryProps {
  readonly ledger: PeriodLedger;
  /** ประวัติที่ปิดแล้ว เรียงใหม่ → เก่า (จาก `closedHistory`) */
  readonly history: GlPeriodMaster[];
  readonly dateFormat: string;
  readonly canReopenPermission: boolean;
  readonly pendingId: string | null;
  readonly isLoading: boolean;
  readonly onReopen: (period: GlPeriodMaster) => void;
}

/** ตารางประวัติงวดที่ปิดแล้ว — ปุ่ม Reopen มีเฉพาะแถวบนสุด (งวดล่าสุด) */
export function ClosePeriodHistory({
  ledger,
  history,
  dateFormat,
  canReopenPermission,
  pendingId,
  isLoading,
  onReopen,
}: ClosePeriodHistoryProps) {
  "use no memo";
  const t = useTranslations("closePeriod");

  const columns = useMemo<ColumnDef<GlPeriodMaster>[]>(
    () => [
      {
        id: "period",
        header: t("colPeriod"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-mono font-bold">
            {row.original.period_number}/{row.original.fiscal_year}
          </span>
        ),
      },
      {
        id: "range",
        header: t("colRange"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {formatDate(row.original.start_date, dateFormat)} -{" "}
            {formatDate(row.original.end_date, dateFormat)}
          </span>
        ),
      },
      {
        id: "status",
        header: t("colStatus"),
        enableSorting: false,
        cell: ({ row }) => {
          const s = ledgerStatus(row.original, ledger);
          return (
            <StatusDotBadge tone={s === "locked" ? "warning" : "neutral"}>
              {s === "locked" ? t("statusLocked") : t("statusClosed")}
            </StatusDotBadge>
          );
        },
      },
      {
        id: "closed_at",
        header: t("colClosedAt"),
        enableSorting: false,
        cell: ({ row }) => {
          const at =
            ledger === "gl" ? null : row.original.modules?.[ledger]?.closed_at;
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
          if (!canReopenPermission) return null;
          const verdict = canReopen(p, history, ledger);
          if (verdict.reason === "glClosed" || verdict.reason === "locked") {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {/* span รับ hover ได้แม้ปุ่มข้างใน disabled */}
                  <span tabIndex={0}>
                    <Button size="sm" variant="outline" disabled>
                      <Unlock />
                      {t("reopen")}
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>{t("reopenGlFirst")}</TooltipContent>
              </Tooltip>
            );
          }
          if (!verdict.ok) return null;
          return (
            <Button
              size="sm"
              variant="outline"
              disabled={pendingId === p.id}
              onClick={() => onReopen(p)}
            >
              <Unlock />
              {t("reopen")}
            </Button>
          );
        },
      },
    ],
    [ledger, history, dateFormat, canReopenPermission, pendingId, onReopen, t],
  );

  const { gridRef, gridWidth, ...responsive } = useMasterGridLayout(columns, {
    grow: "range",
    widths: {
      period: 90,
      range: 210,
      status: 110,
      closed_at: 120,
      actions: 120,
    },
    secondary: ["closed_at"],
  });

  const table = useReactTable({
    data: history,
    ...responsive,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <ConfigMasterGrid
      table={table}
      gridRef={gridRef}
      gridWidth={gridWidth}
      labels={{
        period: t("colPeriod"),
        range: t("colRange"),
        status: t("colStatus"),
        closed_at: t("colClosedAt"),
      }}
      titleColumn="period"
      isLoading={isLoading}
    />
  );
}
