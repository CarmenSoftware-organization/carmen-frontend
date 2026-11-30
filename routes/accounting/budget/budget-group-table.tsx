"use no memo";

import { useMemo } from "react";
import { useTranslations } from "use-intl";
import {
  type ColumnDef,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  DataGrid,
  DataGridContainer,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useChartOfAccountAll } from "@/hooks/use-chart-of-account";
import { useCostCenterAll } from "@/hooks/use-cost-center";
import { useDimensionValueFormatter } from "@/hooks/use-dimension-value-formatter";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import type { DimensionRef } from "@/types/gl-dimension";
import type { BudgetDetail } from "./budget-types";
import { type BudgetGroup, groupBudgetLines } from "./budget-groups";

interface BudgetGroupTableProps {
  readonly budget: BudgetDetail;
  readonly prevByKey: Map<string, BudgetGroup>;
  readonly readOnly: boolean;
  readonly onEdit: (group: BudgetGroup) => void;
  readonly onAdd: () => void;
  readonly onRemove: (group: BudgetGroup) => void;
}

interface Row {
  group: BudgetGroup;
  costCenter: string;
  account: string;
}

/** ตารางกลุ่มบรรทัดงบ — หนึ่งแถว = cost center × บัญชี × dimension (รวม 12 งวด) */
export function BudgetGroupTable({
  budget,
  prevByKey,
  readOnly,
  onEdit,
  onAdd,
  onRemove,
}: BudgetGroupTableProps) {
  const t = useTranslations("accounting.glBudget");
  const formatAmount = useAmountFormatter();
  const formatDimension = useDimensionValueFormatter();
  const costCenters = useCostCenterAll();
  const accounts = useChartOfAccountAll();

  const costCenterById = useMemo(
    () =>
      new Map(
        (costCenters.data ?? []).map((c) => [
          c.id,
          { code: c.code, label: `${c.code} · ${c.name}` },
        ]),
      ),
    [costCenters.data],
  );
  const accountById = useMemo(
    () =>
      new Map(
        (accounts.data ?? []).map((a) => [
          a.id,
          { code: a.code, label: `${a.code} · ${a.description_1}` },
        ]),
      ),
    [accounts.data],
  );

  // groupBudgetLines เรียงตาม id ดิบ — เรียงใหม่ตามรหัสที่ผู้ใช้เห็น
  const rows = useMemo<Row[]>(() => {
    const list = groupBudgetLines(budget.lines).map((group) => ({
      group,
      costCenter: group.cost_center_id
        ? (costCenterById.get(group.cost_center_id)?.label ??
          group.cost_center_id)
        : "",
      account:
        accountById.get(group.chart_of_accounts_id)?.label ??
        group.chart_of_accounts_id,
    }));
    return list.sort(
      (a, b) =>
        (a.group.cost_center_id
          ? (costCenterById.get(a.group.cost_center_id)?.code ?? a.costCenter)
          : ""
        ).localeCompare(
          b.group.cost_center_id
            ? (costCenterById.get(b.group.cost_center_id)?.code ?? b.costCenter)
            : "",
        ) ||
        (
          accountById.get(a.group.chart_of_accounts_id)?.code ?? a.account
        ).localeCompare(
          accountById.get(b.group.chart_of_accounts_id)?.code ?? b.account,
        ) ||
        a.group.dimension_key.localeCompare(b.group.dimension_key),
    );
  }, [budget.lines, costCenterById, accountById]);

  const dimensionLabel = (d: DimensionRef) => {
    const name = d.dimension_name ?? d.dimension_code;
    const value = d.value_name ?? d.value_code ?? formatDimension(d);
    return name ? `${name}: ${value}` : value;
  };

  const columns = useMemo<ColumnDef<Row>[]>(
    () => [
      {
        id: "cost_center",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={t("costCenter")} />
        ),
        cell: ({ row }) => (
          <span className="block truncate" title={row.original.costCenter}>
            {row.original.costCenter || "—"}
          </span>
        ),
        size: 220,
        enableSorting: false,
        meta: { headerTitle: t("costCenter") },
      },
      {
        id: "account",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={t("account")} />
        ),
        cell: ({ row }) => (
          <span className="block truncate" title={row.original.account}>
            {row.original.account}
          </span>
        ),
        size: 260,
        enableSorting: false,
        meta: { headerTitle: t("account") },
      },
      {
        id: "dimensions",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={t("dimensions")} />
        ),
        cell: ({ row }) => {
          const dims = row.original.group.dimensions;
          if (dims.length === 0) {
            return <span className="text-muted-foreground">—</span>;
          }
          return (
            <div className="flex flex-wrap gap-1">
              {dims.map((d) => (
                <Badge
                  key={d.dimension_id}
                  variant="outline"
                  size="sm"
                  className="max-w-48 truncate"
                >
                  {dimensionLabel(d)}
                </Badge>
              ))}
            </div>
          );
        },
        size: 260,
        enableSorting: false,
        meta: { headerTitle: t("dimensions") },
      },
      {
        id: "previous",
        header: ({ column }) => (
          <DataGridColumnHeader
            column={column}
            title={t("previousYear")}
            className="justify-end"
          />
        ),
        cell: ({ row }) => {
          const prev = prevByKey.get(row.original.group.key);
          return (
            <span className="text-muted-foreground block text-right whitespace-nowrap tabular-nums">
              {prev ? formatAmount(prev.total) : "—"}
            </span>
          );
        },
        size: 150,
        enableSorting: false,
        meta: { headerTitle: t("previousYear"), cellClassName: "text-right" },
      },
      {
        id: "current",
        header: ({ column }) => (
          <DataGridColumnHeader
            column={column}
            title={t("thisYear")}
            className="justify-end"
          />
        ),
        cell: ({ row }) => (
          <span className="block text-right font-medium whitespace-nowrap tabular-nums">
            {formatAmount(row.original.group.total)}
          </span>
        ),
        size: 150,
        enableSorting: false,
        meta: { headerTitle: t("thisYear"), cellClassName: "text-right" },
      },
      ...(readOnly
        ? []
        : [
            {
              id: "actions",
              header: () => (
                <span className="sr-only">{t("actionsColumn")}</span>
              ),
              cell: ({ row }) => (
                <div className="flex justify-end gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("editGroup")}
                    title={t("editGroup")}
                    onClick={() => onEdit(row.original.group)}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("removeGroup")}
                    title={t("removeGroup")}
                    onClick={() => onRemove(row.original.group)}
                  >
                    <Trash2 className="text-destructive" />
                  </Button>
                </div>
              ),
              size: 90,
              enableSorting: false,
              meta: { headerTitle: t("actionsColumn") },
            } satisfies ColumnDef<Row>,
          ]),
    ],
    // dimensionLabel เปลี่ยนตาม formatDimension — ใช้ผ่าน closure ล่าสุดของ formatter
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, prevByKey, formatAmount, readOnly, onEdit, onRemove],
  );

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <DataGrid
        table={table}
        recordCount={rows.length}
        emptyMessage={t("noGroups")}
        tableLayout={{
          width: "auto",
          dense: false,
          rowBorder: true,
          cellBorder: false,
          rowClamp: false,
        }}
      >
        <DataGridContainer border={false} scroll>
          <DataGridTable />
        </DataGridContainer>
      </DataGrid>
      {readOnly ? (
        <p className="text-muted-foreground px-1">{t("readOnlyHint")}</p>
      ) : (
        <div>
          <Button type="button" variant="outline" size="sm" onClick={onAdd}>
            <Plus />
            {t("addGroup")}
          </Button>
        </div>
      )}
    </div>
  );
}
