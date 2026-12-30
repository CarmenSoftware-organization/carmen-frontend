import { useMemo } from "react";
import { useTranslations } from "use-intl";
import {
  type ColumnDef,
  type InitialTableState,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import type { ParamsDto } from "@/types/params";
import type { useDataGridState } from "@/hooks/use-data-grid-state";
import { useDeleteGate } from "@/hooks/use-delete-gate";
import {
  selectColumn,
  indexColumn,
  statusColumn,
  actionColumn,
  type ActionColumnActivity,
  type ActionColumnEdit,
} from "./columns";

interface UseConfigTableOptions<T> {
  data: T[];
  columns: ColumnDef<T>[];
  totalRecords: number;
  params: ParamsDto;
  tableConfig: ReturnType<typeof useDataGridState>["tableConfig"];
  onDelete?: (item: T) => void;
  hideStatus?: boolean;
  /** ไม่ใส่คอลัมน์เลขลำดับ — ตารางที่เลือกคอลัมน์ตามความกว้างกล่องใช้ตัดออกเมื่อกล่องแคบ */
  hideIndex?: boolean;
  permissionPrefix?: string;
  initialState?: InitialTableState;
  /**
   * เปิดเมนู Activity ในแถว — ไม่ส่ง = ไม่มีเมนู
   *
   * เปิดเฉพาะ list ที่ backend บันทึกกิจกรรมให้จริง (ดู `activity-registry.ts`
   * ฝั่ง micro-business) — เปิดให้ตารางที่ไม่มีในทะเบียนจะได้เมนูที่กดแล้วว่าง
   * เช่น certification / eco / equipment / recipe / period
   */
  activity?: ActionColumnActivity<T>;
  /** เมนู Edit ในแถว (บนสุดของเมนู ⋯) — ไม่ส่ง = ไม่มีเมนู · ผู้เรียกคุมสิทธิ์เอง */
  edit?: ActionColumnEdit<T>;
  /** คืนเหตุผลเมื่อแถวนี้ลบไม่ได้ (ปุ่มลบปิด + title) · คืน undefined = ลบได้ */
  deleteDisabledTitle?: (item: T) => string | undefined;
  /** ชื่อของแถวสำหรับปุ่ม ⋯ (screen reader) — ไม่ส่ง = ใช้ `activity.label` */
  rowLabel?: (item: T) => string | undefined;
}

/**
 * Hook factory สร้าง TanStack Table instance สำหรับ config list pages
 *
 * รวม `selectColumn`, `indexColumn`, custom columns, `statusColumn` (ยกเว้น
 * `hideStatus`) และ `actionColumn` (เมื่อมี `onDelete`) จากนั้นส่งเข้า
 * `useReactTable` พร้อม core row model, table config และ pageCount ที่
 * คำนวณจาก `totalRecords / perpage` ใช้ "use no memo" เพื่อข้าม React Compiler
 *
 * @typeParam T - ประเภทข้อมูลแถว
 * @param options - options ของ hook
 * @param options.data - ข้อมูลแถว
 * @param options.columns - custom column definitions
 * @param options.totalRecords - จำนวน records ทั้งหมด
 * @param options.params - ParamsDto จาก URL state
 * @param options.tableConfig - tableConfig จาก `useDataGridState`
 * @param options.onDelete - callback ลบ row (เพิ่ม action column เมื่อมี)
 * @param options.hideStatus - ซ่อน status column
 * @returns TanStack Table instance พร้อม pageCount
 * @example
 * ```ts
 * const table = useConfigTable({
 *   data, columns, totalRecords, params, tableConfig, onDelete,
 * });
 * ```
 */
export function useConfigTable<T>({
  data,
  columns,
  totalRecords,
  params,
  tableConfig,
  onDelete,
  hideStatus,
  hideIndex,
  permissionPrefix,
  initialState,
  activity,
  edit,
  deleteDisabledTitle,
  rowLabel = activity?.label,
}: UseConfigTableOptions<T>) {
  // "use no memo" opts out of React Compiler's automatic memoization.
  // TanStack Table creates new column/row objects each render; memoizing them
  // breaks reference-equality checks the library relies on internally.
  "use no memo";

  // ของกลางตัวเดียวกับปุ่มลบบนการ์ด (`ListCard`) และตารางที่ประกอบ column เอง —
  // แถวกับการ์ดของหน้าเดียวกันจะได้ไม่คุมสิทธิ์คนละแบบ
  const { deleteDenied, deletePermission, writeDisabled, writeDisabledTitle } =
    useDeleteGate(permissionPrefix);
  const tfl = useTranslations("field");

  // คอลัมน์ใหม่ = ปุ่ม ⋯ ถูก mount ใหม่ แล้วปิดกล่องยืนยันลบไม่มีปุ่มให้คืนโฟกัส ·
  // คงที่ได้เมื่อผู้เรียกส่ง callback/activity ตัวเดิมทุก render (setState · ค่านอก component)
  const rowActions = useMemo(
    () =>
      onDelete
        ? [
            actionColumn<T>(onDelete, {
              deleteDenied,
              deletePermission,
              writeDisabled,
              writeDisabledTitle,
              activity,
              edit,
              deleteDisabledTitle,
              rowLabel,
            }),
          ]
        : [],
    [
      onDelete,
      deleteDenied,
      deletePermission,
      writeDisabled,
      writeDisabledTitle,
      activity,
      edit,
      deleteDisabledTitle,
      rowLabel,
    ],
  );

  const allColumns: ColumnDef<T>[] = [
    selectColumn<T>(),
    ...(hideIndex ? [] : [indexColumn<T>(params)]),
    ...columns,
    ...(hideStatus ? [] : [statusColumn<T>(tfl)]),
    ...rowActions,
  ];

  return useReactTable({
    data,
    columns: allColumns,
    getCoreRowModel: getCoreRowModel(),
    initialState,
    ...tableConfig,
    pageCount: Math.ceil(totalRecords / (params.perpage as number)),
  });
}
