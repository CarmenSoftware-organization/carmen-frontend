import type { Column, ColumnDef } from "@tanstack/react-table";
import { useTranslations } from "use-intl";
import {
  DataGridTableRowSelect,
  DataGridTableRowSelectAll,
} from "@/components/ui/data-grid/data-grid-table";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataGridRowActions } from "@/components/ui/data-grid/data-grid-row-actions";
import { Skeleton } from "@/components/ui/skeleton";
import { AuditCell } from "@/components/share/audit-cell";
import { SendBackStatus } from "@/components/share/sendback-status";
import { isSentBack } from "@/constant/last-action";
import type { RowWithLastAction } from "@/constant/last-action";
import type { Permission } from "@/constant/permissions";
import type { ParamsDto } from "@/types/params";
import type { AuditEntry } from "@/types/audit";
import { pageParamsOf, rowNumber } from "@/lib/row-number";

export const columnSkeletons = {
  checkbox: <Skeleton className="mx-auto h-2.5 w-2.5 rounded" />,
  number: <Skeleton className="h-2 w-5" />,
  text: <Skeleton className="h-2 w-3/4" />,
  textShort: <Skeleton className="h-2 w-1/2" />,
  badge: <Skeleton className="h-3 w-12 rounded-full" />,
};

/** @param rowLabel - ชื่อเต็มของช่องติ๊กแต่ละแถว เช่น "เลือก a.pdf" — ไม่ส่ง = ทุกแถวชื่อ "เลือกแถว" */
export function selectColumn<T>(rowLabel?: (item: T) => string): ColumnDef<T> {
  return {
    id: "select",
    header: () => <DataGridTableRowSelectAll />,
    cell: ({ row }) => (
      <DataGridTableRowSelect row={row} label={rowLabel?.(row.original)} />
    ),
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: 55,
    meta: {
      headerClassName: "text-center print:hidden",
      cellClassName: "text-center print:hidden",
      skeleton: columnSkeletons.checkbox,
    },
  };
}

/**
 * คอลัมน์ `#` — เลขเดียวกับ `ListCard rowNo` (ทั้งคู่ใช้ `rowNumber`)
 *
 * - ส่ง `params` = ตารางแบ่งหน้าฝั่ง server → นับต่อข้ามหน้าจาก page/perpage
 * - ไม่ส่ง = อ่านหน้าจาก state `pagination` ของตารางเองเมื่อตารางแบ่งหน้า
 *   (server หรือ client) ไม่งั้นนับ 1…n
 */
export function indexColumn<T>(params?: ParamsDto): ColumnDef<T> {
  return {
    id: "index",
    header: "#",
    // ตำแหน่งที่แสดงจริง ไม่ใช่ row.index — row.index คือลำดับในข้อมูลดิบ
    // ตารางที่เรียง/กรองฝั่ง client เลขจะสลับกันถ้าใช้ตัวนั้น
    cell: ({ row, table }) => {
      // แบ่งหน้าแบบใดแบบหนึ่ง (server = manualPagination ผูก state กับ URL ผ่าน
      // useDataGridState · client = getPaginationRowModel) → state pagination คือหน้าจริง
      // ตารางที่ไม่แบ่งหน้าเลยแสดงทุกแถว จึงนับ 1…n
      const paged =
        !!table.options.manualPagination ||
        !!table.options.getPaginationRowModel;
      const page =
        params ??
        (paged ? pageParamsOf(table.getState().pagination) : undefined);
      return rowNumber(page, table.getRowModel().rows.indexOf(row));
    },
    enableSorting: false,
    enableHiding: false,
    size: 48,
    meta: {
      headerClassName: "text-center",
      cellClassName: "text-center",
      skeleton: columnSkeletons.checkbox,
    },
  };
}

function StatusColumnHeader<T>({
  column,
  start,
}: {
  column: Column<T, unknown>;
  start?: boolean;
}) {
  const tfl = useTranslations("field");
  return (
    <DataGridColumnHeader
      column={column}
      title={tfl("status")}
      className={start ? undefined : "justify-center"}
    />
  );
}

interface StatusColumnOptions {
  /**
   * ค่าตั้งต้น `"start"` = ป้ายสถานะชิดซ้ายเหมือนคอลัมน์ข้อความ — คอลัมน์สถานะทุกตารางชิดซ้าย
   * (ผู้ใช้สั่ง 2026-11-13 ให้จัดตำแหน่งเหมือนกันทุกตาราง): จุดสีของทุกแถวเรียงตรงกันเป็นแนวดิ่ง
   * และป้ายไม่ลอยห่างจากคอลัมน์ก่อนหน้าเมื่อคอลัมน์กว้าง · `"center"` เหลือไว้ให้กรณีพิเศษเท่านั้น
   */
  align?: "center" | "start";
  /** ให้คอลัมน์นี้รับความกว้างที่เหลือของตาราง (`meta.grow`) — ใช้คู่กับ `align: "start"` */
  grow?: boolean;
}

type FieldTranslator = (key: "created" | "updated" | "status") => string;

// tfl ใช้แค่ตั้ง headerTitle — เมนูเลือกคอลัมน์/เรียงลำดับอ่านจาก meta ไม่ได้อ่าน header
// ไม่ส่งมาเมื่อไรเมนูจะโชว์ id ดิบ `is_active`
export function statusColumn<T>(
  tfl: FieldTranslator,
  options?: StatusColumnOptions,
): ColumnDef<T> {
  const start = options?.align !== "center";
  return {
    accessorKey: "is_active",
    header: ({ column }) => (
      <StatusColumnHeader<T> column={column} start={start} />
    ),
    cell: ({ row }) => (
      <StatusBadge active={Boolean(row.getValue("is_active"))} />
    ),
    size: 100,
    meta: {
      cellClassName: start ? undefined : "text-center",
      headerClassName: start ? undefined : "text-center",
      headerTitle: tfl("status"),
      skeleton: columnSkeletons.badge,
      ...(options?.grow && { grow: true }),
    },
  };
}

/** หัวคอลัมน์เมนู ⋯ — ตาเห็นว่างเหมือนเดิม แต่ screen reader ได้ชื่อคอลัมน์ */
function ActionColumnHeader() {
  const tc = useTranslations("common");
  return <span className="sr-only">{tc("rowActions")}</span>;
}

export interface ActionColumnActivity<T> {
  id: (row: T) => string | undefined;
  label?: (row: T) => string | undefined;
}

/**
 * เมนู Edit ในแถว (อยู่บนสุดของเมนู ⋯) — ไม่ส่ง = ไม่มีเมนูนี้ ตารางเดิมจึงเหมือนเดิมทุกตัว
 * ผู้เรียกคุมสิทธิ์เอง (ไม่มีสิทธิ์ = ไม่ส่ง) · สัญญาหมดอายุปิดเมนูให้ผ่าน `writeDisabled`
 */
export interface ActionColumnEdit<T> {
  onClick: (item: T) => void;
}

export function actionColumn<T>(
  onDelete: (item: T) => void,
  options?: {
    deleteDenied?: boolean;
    deletePermission?: Permission;
    writeDisabled?: boolean;
    writeDisabledTitle?: string;
    /** คืนเหตุผลเมื่อแถวนี้ลบไม่ได้ (ปุ่มลบปิด + title) · คืน undefined = ลบได้ */
    deleteDisabledTitle?: (item: T) => string | undefined;
    /** ข้อความเมนูลบแทน "ลบ" (เช่น void) — ไม่ส่ง = เดิม */
    deleteLabel?: string;
    /** ชื่อของแถวสำหรับปุ่ม ⋯ (screen reader) — ไม่ส่ง = ทุกแถวชื่อเดียวกันแบบเดิม */
    rowLabel?: (item: T) => string | undefined;
    activity?: ActionColumnActivity<T>;
    edit?: ActionColumnEdit<T>;
  },
): ColumnDef<T> {
  return {
    id: "action",
    header: () => <ActionColumnHeader />,
    cell: ({ row }) => {
      const activityId = options?.activity?.id(row.original);
      const edit = options?.edit;
      return (
        <DataGridRowActions
          onEdit={edit ? () => edit.onClick(row.original) : undefined}
          onDelete={() => onDelete(row.original)}
          deleteDenied={options?.deleteDenied}
          deletePermission={options?.deletePermission}
          writeDisabled={options?.writeDisabled}
          writeDisabledTitle={options?.writeDisabledTitle}
          deleteDisabledTitle={options?.deleteDisabledTitle?.(row.original)}
          deleteLabel={options?.deleteLabel}
          rowLabel={options?.rowLabel?.(row.original)}
          activity={
            activityId
              ? {
                  id: activityId,
                  label: options?.activity?.label?.(row.original),
                }
              : undefined
          }
        />
      );
    },
    enableSorting: false,
    size: 60,
    meta: {
      headerClassName: "text-right print:hidden",
      cellClassName: "text-right print:hidden",
      skeleton: null,
    },
  };
}

interface RowWithAudit {
  audit?: { created?: AuditEntry; updated?: AuditEntry };
}

export function auditColumns<T extends RowWithAudit>(
  tfl: FieldTranslator,
  dateTimeFormat: string,
  options?: { size?: number },
): ColumnDef<T>[] {
  const size = options?.size ?? 160;

  return (["created", "updated"] as const).map((which) => ({
    id: `${which}_at`,
    accessorFn: (row: T) => row.audit?.[which]?.at ?? "",
    header: ({ column }) => (
      <DataGridColumnHeader column={column} title={tfl(which)} />
    ),
    cell: ({ row }) => (
      <AuditCell
        entry={row.original.audit?.[which]}
        dateTimeFormat={dateTimeFormat}
      />
    ),
    size,
    meta: { headerTitle: tfl(which), skeleton: columnSkeletons.text },
  }));
}

export function sendbackColumn<T extends RowWithLastAction>(
  title: string,
  options?: { size?: number },
): ColumnDef<T> {
  return {
    id: "last_action",
    // accessorFn คืนข้อความ ไม่ใช่ boolean — column visibility menu กับการคัดลอก
    // ค่าจากตารางจะได้อ่านรู้เรื่อง ไม่ใช่ "true"/"false"
    accessorFn: (row: T) => (isSentBack(row.last_action) ? title : ""),
    header: ({ column }) => (
      <DataGridColumnHeader column={column} title={title} />
    ),
    cell: ({ row }) => <SendBackStatus lastAction={row.original.last_action} />,
    size: options?.size ?? 110,
    meta: {
      headerTitle: title,
      skeleton: columnSkeletons.badge,
    },
  };
}

export function customActionColumn<T>(
  cell: NonNullable<ColumnDef<T>["cell"]>,
): ColumnDef<T> {
  return {
    id: "action",
    header: () => <ActionColumnHeader />,
    cell,
    enableSorting: false,
    size: 60,
    meta: {
      headerClassName: "text-right print:hidden",
      cellClassName: "text-right print:hidden",
      skeleton: null,
    },
  };
}
