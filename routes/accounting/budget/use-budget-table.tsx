import { useTranslations } from "use-intl";
import type { ColumnDef } from "@tanstack/react-table";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { CellAction } from "@/components/ui/cell-action";
import { useConfigTable } from "@/components/ui/data-grid/use-config-table";
import { columnSkeletons } from "@/components/ui/data-grid/columns";
import { StatusChip } from "@/components/ui/status-chip";
import type { useDataGridState } from "@/hooks/use-data-grid-state";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import type { ParamsDto } from "@/types/params";
import type { Budget, BudgetStatus } from "./budget-types";

/** ชิปสถานะใช้สีจุดชุดเดียวกับเอกสารอื่น — superseded ใช้สีเทาของ inactive */
export function budgetChipStatus(status: BudgetStatus): string {
  return status === "superseded" ? "inactive" : status;
}

interface UseBudgetTableOptions {
  budgets: Budget[];
  totalRecords: number;
  params: ParamsDto;
  tableConfig: ReturnType<typeof useDataGridState>["tableConfig"];
  onOpen: (budget: Budget) => void;
}

/**
 * ตารางหน้า list ชุดงบ — id ของคอลัมน์ที่เรียงได้ต้องตรงชื่อ field ของ backend
 * Created/Updated แสดงเวลาอย่างเดียว (backend ไม่ส่งชื่อผู้สร้าง/ผู้แก้)
 */
export function useBudgetTable({
  budgets,
  totalRecords,
  params,
  tableConfig,
  onOpen,
}: UseBudgetTableOptions) {
  const t = useTranslations("accounting.glBudget");
  const formatAmount = useAmountFormatter();
  const { dateTimeFormat } = useProfile();

  const columns: ColumnDef<Budget>[] = [
    {
      accessorKey: "fiscal_year",
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={t("fiscalYear")} />
      ),
      cell: ({ row }) => (
        <CellAction onClick={() => onOpen(row.original)}>
          {row.original.fiscal_year}
        </CellAction>
      ),
      size: 100,
      enableHiding: false,
      meta: { headerTitle: t("fiscalYear"), skeleton: columnSkeletons.text },
    },
    {
      accessorKey: "revision",
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={t("revision")} />
      ),
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.revision}</span>
      ),
      size: 100,
      meta: { headerTitle: t("revision"), skeleton: columnSkeletons.text },
    },
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={t("name")} />
      ),
      cell: ({ row }) => (
        <span className="block truncate" title={row.original.name}>
          {row.original.name}
        </span>
      ),
      size: 260,
      meta: { headerTitle: t("name"), skeleton: columnSkeletons.text },
    },
    {
      accessorKey: "status",
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={t("statusLabel")} />
      ),
      cell: ({ row }) => (
        <StatusChip
          status={budgetChipStatus(row.original.status)}
          label={t(`status.${row.original.status}`)}
        />
      ),
      size: 130,
      meta: { headerTitle: t("statusLabel"), skeleton: columnSkeletons.text },
    },
    {
      accessorKey: "total_amount",
      enableSorting: false,
      header: ({ column }) => (
        <DataGridColumnHeader
          column={column}
          title={t("totalAmount")}
          className="justify-end"
        />
      ),
      cell: ({ row }) => (
        <span className="font-medium whitespace-nowrap tabular-nums">
          {formatAmount(row.original.total_amount)}
        </span>
      ),
      size: 150,
      meta: {
        headerTitle: t("totalAmount"),
        skeleton: columnSkeletons.text,
        cellClassName: "text-right",
      },
    },
    ...(["created_at", "updated_at"] as const).map(
      (key) =>
        ({
          accessorKey: key,
          header: ({ column }) => (
            <DataGridColumnHeader
              column={column}
              title={t(key === "created_at" ? "created" : "updated")}
            />
          ),
          cell: ({ row }) => (
            <span className="whitespace-nowrap tabular-nums">
              {formatDate(row.original[key], dateTimeFormat)}
            </span>
          ),
          size: 160,
          meta: {
            headerTitle: t(key === "created_at" ? "created" : "updated"),
            skeleton: columnSkeletons.text,
          },
        }) satisfies ColumnDef<Budget>,
    ),
  ];

  return useConfigTable<Budget>({
    data: budgets,
    columns,
    totalRecords,
    params,
    tableConfig,
    hideStatus: true,
  });
}
