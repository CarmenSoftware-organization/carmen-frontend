"use no memo";

import { useMemo } from "react";
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  DataGrid,
  DataGridContainer,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";

/**
 * ตารางย่อยในหน้า Asset Group (สมาชิก / ตัวเลือกสมาชิก) — แบ่งหน้าโดยผู้เรียกเอง ไม่ใช่ DataGrid ของ list
 * `rows` / `columns` ต้อง memo มาจากผู้เรียก ไม่งั้นตารางค้างตอนเปลี่ยนหน้า (React Compiler)
 */
export function AssetGroupGrid<T extends object>({
  rows,
  columns,
  empty,
}: {
  readonly rows: T[];
  readonly columns: ColumnDef<T>[];
  readonly empty: string;
}) {
  const gridColumns = useMemo(
    () =>
      columns.map((column) => ({
        ...column,
        meta: {
          ...column.meta,
          headerClassName: `whitespace-nowrap ${column.meta?.headerClassName ?? ""}`,
        },
      })),
    [columns],
  );
  const table = useReactTable({
    data: rows,
    columns: gridColumns,
    getCoreRowModel: getCoreRowModel(),
  });
  return (
    <DataGrid
      table={table}
      recordCount={rows.length}
      emptyMessage={empty}
      tableLayout={{
        width: "auto",
        dense: false,
        rowBorder: true,
        cellBorder: false,
        rowClamp: false,
        // คอลัมน์ id "select" (ตัวเลือกชิ้นใน Add members) ถูก DataGrid ซ่อนถ้าไม่เปิดตัวนี้
        checkbox: true,
      }}
    >
      <DataGridContainer border={false} scroll>
        <DataGridTable />
      </DataGridContainer>
    </DataGrid>
  );
}
