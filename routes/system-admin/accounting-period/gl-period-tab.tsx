import { ConfigMasterGrid } from "@/components/share/config-master-grid";
import { useMasterGridLayout } from "@/hooks/use-config-list-table";
import { useCallback, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { CalendarRange, Unlock, CheckCircle2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CellAction } from "@/components/ui/cell-action";
import { StatusDotBadge } from "@/components/ui/status-dot-badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DataGridRowActions } from "@/components/ui/data-grid/data-grid-row-actions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel, FieldPlainText } from "@/components/ui/field";
import { WarningDialog } from "@/components/ui/warning-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { useGlPeriods } from "@/hooks/use-accounting-master";
import { useBuCode } from "@/hooks/use-bu-code";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { ApiError } from "@/lib/api-error";
import { httpClient } from "@/lib/http-client";
import type {
  AccountingPeriodModule,
  GlPeriodMaster,
} from "@/types/accounting-master";
import { indexColumn } from "@/components/ui/data-grid/columns";

const MODULE_BADGE: Record<AccountingPeriodModule, string> = {
  ap: "AP",
  ar: "AR",
  asset: "FA",
};

interface GlPeriodTabProps {
  readonly selectedYear: number;
  /** โมดูลที่ BU มี license — GL ปิดงวด 1–12 ต้องรอเฉพาะโมดูลเหล่านี้ */
  readonly licensedModules: readonly AccountingPeriodModule[];
}

export default function GlPeriodTab({
  selectedYear,
  licensedModules,
}: GlPeriodTabProps) {
  "use no memo";
  const t = useTranslations("systemAdmin.accountingPeriod");
  const buCode = useBuCode();
  const queryClient = useQueryClient();
  const periodQuery = useGlPeriods();
  const periods = useMemo(() => periodQuery.data ?? [], [periodQuery.data]);
  const [warning, setWarning] = useState("");
  const [detail, setDetail] = useState<GlPeriodMaster | null>(null);

  const updatePeriod = useCallback(
    async (id: string, action: "close" | "reopen") => {
      if (!buCode) throw new Error("Select a business unit first");
      const res = await httpClient.post(
        `${API_ENDPOINTS.GL_PERIODS(buCode)}/${id}/${action}`,
        {},
      );
      if (!res.ok)
        throw await ApiError.from(res, `Unable to ${action} GL period`);
      await queryClient.invalidateQueries({
        queryKey: ["accounting-master", "gl-periods", buCode],
      });
    },
    [buCode, queryClient],
  );

  const rows = useMemo(
    () =>
      periods
        .filter((p) => p.fiscal_year === selectedYear)
        .sort((a, b) => a.period_number - b.period_number),
    [selectedYear, periods],
  );

  // งวด 1–12: GL ปิดได้เมื่อโมดูลที่มี license ปิดครบ · modules เป็น undefined
  // (backend เก่า) = ไม่บล็อก ปล่อย backend ตัดสิน · งวด 13 ใช้กฎเดิม
  const blockedByModules = useCallback(
    (p: GlPeriodMaster) =>
      p.period_number <= 12 &&
      !!p.modules &&
      licensedModules.some((m) => p.modules?.[m]?.status !== "closed"),
    [licensedModules],
  );

  const columns = useMemo<ColumnDef<GlPeriodMaster>[]>(
    () => [
      indexColumn<GlPeriodMaster>(),
      {
        accessorKey: "period_number",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title="Period #" />
        ),
        cell: ({ row }) => (
          <CellAction
            onClick={() => setDetail(row.original)}
            className="font-mono font-bold"
          >
            {row.original.period_number === 13
              ? "Period 13 (Year-end Adj)"
              : `Period ${row.original.period_number}`}
          </CellAction>
        ),
      },
      {
        accessorKey: "fiscal_year",
        header: "Fiscal Year",
        cell: ({ row }) => (
          <span className="font-mono">{row.original.fiscal_year}</span>
        ),
      },
      {
        accessorKey: "start_date",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title="Start Date" />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.start_date}</span>
        ),
      },
      {
        accessorKey: "end_date",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title="End Date" />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.end_date}</span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const s = row.original.status;
          const tone =
            s === "open" ? "success" : s === "closed" ? "warning" : "neutral";
          return <StatusDotBadge tone={tone}>{s}</StatusDotBadge>;
        },
      },
      ...(licensedModules.length > 0
        ? [
            {
              id: "sub_ledgers",
              header: t("subLedgers"),
              enableSorting: false,
              cell: ({ row }: { row: { original: GlPeriodMaster } }) => {
                const m = row.original.modules;
                // backend เก่า (ไม่ส่ง modules) → ไม่แสดงจุด
                if (!m) return <span className="text-muted-foreground">—</span>;
                return (
                  <div className="flex flex-wrap items-center gap-1">
                    {licensedModules.map((mod) => (
                      <StatusDotBadge
                        key={mod}
                        size="xs"
                        tone={
                          m[mod]?.status === "closed" ? "warning" : "success"
                        }
                      >
                        {MODULE_BADGE[mod]}
                      </StatusDotBadge>
                    ))}
                  </div>
                );
              },
            } satisfies ColumnDef<GlPeriodMaster>,
          ]
        : []),
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const p = row.original;
          return (
            <DataGridRowActions
              activity={{
                id: p.id,
                label: `${p.fiscal_year} / Period ${p.period_number}`,
              }}
            >
              {p.status === "open" &&
                (blockedByModules(p) ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span tabIndex={0}>
                        <DropdownMenuItem disabled>
                          <CheckCircle2 className="mr-1 size-3.5" />
                          Close Period
                        </DropdownMenuItem>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>{t("closeBlocked")}</TooltipContent>
                  </Tooltip>
                ) : (
                  <DropdownMenuItem
                    onSelect={() => {
                      void updatePeriod(p.id, "close")
                        .then(() =>
                          toast.success(`Period ${p.period_number} closed`),
                        )
                        .catch((error) =>
                          setWarning(
                            error instanceof Error
                              ? error.message
                              : "Unable to close period",
                          ),
                        );
                    }}
                  >
                    <CheckCircle2 className="mr-1 size-3.5" />
                    Close Period
                  </DropdownMenuItem>
                ))}
              {p.status === "closed" && (
                <>
                  <DropdownMenuItem
                    onSelect={() => {
                      void updatePeriod(p.id, "reopen")
                        .then(() =>
                          toast.success(`Period ${p.period_number} re-opened`),
                        )
                        .catch((error) =>
                          setWarning(
                            error instanceof Error
                              ? error.message
                              : "Unable to reopen period",
                          ),
                        );
                    }}
                  >
                    <Unlock className="mr-1 size-3.5" />
                    Re-open
                  </DropdownMenuItem>
                </>
              )}
              {p.status === "locked" && (
                <DropdownMenuItem disabled>Locked</DropdownMenuItem>
              )}
            </DataGridRowActions>
          );
        },
        enableSorting: false,
      },
    ],
    [updatePeriod, licensedModules, blockedByModules, t],
  );

  const { gridRef, gridWidth, ...responsive } = useMasterGridLayout(columns, {
    grow: "status",
    widths: {
      period_number: 200,
      fiscal_year: 100,
      start_date: 125,
      end_date: 125,
      status: 110,
      sub_ledgers: 150,
      actions: 60,
    },
    secondary: ["fiscal_year"],
  });

  const table = useReactTable({
    data: rows,
    ...responsive,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="bg-muted/30 flex flex-wrap items-center gap-2 rounded-md px-3 py-2 text-xs [&>svg]:shrink-0">
        <CalendarRange className="text-primary size-4" />
        <span className="font-medium">13-Period structure:</span>
        <span className="text-muted-foreground">
          Generates 12 regular monthly calendar periods plus Period 13
          specifically dedicated for year-end audit adjustments.
        </span>
      </div>
      {periodQuery.isError && (
        <ErrorState
          error={periodQuery.error}
          message="Unable to load GL periods"
          onRetry={() => void periodQuery.refetch()}
        />
      )}
      <ConfigMasterGrid
        table={table}
        gridRef={gridRef}
        gridWidth={gridWidth}
        labels={{
          period_number: "Period #",
          fiscal_year: "Fiscal Year",
          start_date: "Start Date",
          end_date: "End Date",
          status: "Status",
          sub_ledgers: t("subLedgers"),
        }}
        titleColumn="period_number"
        isLoading={periodQuery.isLoading}
      />

      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="@container max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>GL Period Detail</DialogTitle>
            <DialogDescription>
              Fiscal period dates and current status.
            </DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="grid gap-4 @md:grid-cols-2">
              <Field>
                <FieldLabel>Fiscal Year</FieldLabel>
                <FieldPlainText>{detail.fiscal_year}</FieldPlainText>
              </Field>
              <Field>
                <FieldLabel>Period</FieldLabel>
                <FieldPlainText>{detail.period_number}</FieldPlainText>
              </Field>
              <Field>
                <FieldLabel>Start Date</FieldLabel>
                <FieldPlainText>{detail.start_date}</FieldPlainText>
              </Field>
              <Field>
                <FieldLabel>End Date</FieldLabel>
                <FieldPlainText>{detail.end_date}</FieldPlainText>
              </Field>
              <Field>
                <FieldLabel>Status</FieldLabel>
                <FieldPlainText>{detail.status}</FieldPlainText>
              </Field>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetail(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <WarningDialog
        open={!!warning}
        title="Action blocked"
        description={warning}
        onConfirm={() => setWarning("")}
      />
    </div>
  );
}
