import { useTranslations } from "use-intl";
import type { ColumnDef } from "@tanstack/react-table";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { CellAction } from "@/components/ui/cell-action";
import { useConfigTable } from "@/components/ui/data-grid/use-config-table";
import { NameWithSubtext } from "@/components/share/name-with-sub-text";
import type { StoreRequisitionTemplate } from "@/types/store-requisition";
import type { ParamsDto } from "@/types/params";
import type { useDataGridState } from "@/hooks/use-data-grid-state";
import {
  auditColumns,
  columnSkeletons,
  statusColumn,
} from "@/components/ui/data-grid/columns";
import { useProfile } from "@/hooks/use-profile";

interface UseSrtTableOptions {
  templates: StoreRequisitionTemplate[];
  totalRecords: number;
  params: ParamsDto;
  tableConfig: ReturnType<typeof useDataGridState>["tableConfig"];
  onEdit: (template: StoreRequisitionTemplate) => void;
  onDelete: (template: StoreRequisitionTemplate) => void;
  /** ความกว้างของกล่องตาราง (px) — `undefined` = ยังไม่ได้วัด โชว์ครบทุกคอลัมน์ */
  containerWidth?: number;
}

/**
 * ขั้นของคอลัมน์ตามความกว้างของกล่องตาราง (ไม่ใช่ของจอ — sidebar พับ/กางได้) ทรงเดียวกับ
 * `use-prt-table.tsx` · คำอธิบายรับที่เหลือ (`meta.grow`) ตารางกว้างขั้นต่ำเท่าผลรวม `size`
 * (นับคอลัมน์ select 55 ที่หน้านี้ไม่ได้เรนเดอร์ด้วย):
 *   ครบ               55+48+220+160+160+160+160+100+60 = 1123
 *   ไม่มีผู้สร้าง                                         = 963
 *   ไม่มีคลังต้น/ปลาย                                     = 643  (กล่องที่จอ 768 = 662)
 * จุดเปลี่ยนขั้นตั้งสูงกว่าผลรวม ~35px · ของที่ซ่อนยังดูได้ในมุมมองการ์ด/หน้ารายละเอียด
 */
function columnTier(width: number | undefined) {
  const w = width ?? Number.POSITIVE_INFINITY;
  return {
    showCreatedBy: w >= 1160,
    showLocations: w >= 1000,
  };
}

export function useSrtTable({
  templates,
  totalRecords,
  params,
  tableConfig,
  onEdit,
  onDelete,
  containerWidth,
}: UseSrtTableOptions) {
  "use no memo";

  const tfl = useTranslations("field");
  const { dateTimeFormat } = useProfile();
  const { showCreatedBy, showLocations } = columnTier(containerWidth);

  const locationCell = (code?: string | null, name?: string | null) =>
    name ? (
      <NameWithSubtext primary={name} secondary={code ?? undefined} />
    ) : (
      <span className="text-muted-foreground">—</span>
    );

  const columns: ColumnDef<StoreRequisitionTemplate>[] = [
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={tfl("name")} />
      ),
      cell: ({ row }) => (
        <CellAction onClick={() => onEdit(row.original)}>
          {row.original.name || "..."}
        </CellAction>
      ),
      size: 220,
      meta: { headerTitle: tfl("name") },
    },
    {
      // ไม่เปิดเรียง — ยังไม่รู้ว่า backend มีคอลัมน์ชื่อคลังให้ `sort=` หรือ resolve ทีหลัง
      id: "from_location_name",
      accessorFn: (row) => row.from_location_name,
      header: tfl("fromLocation"),
      enableSorting: false,
      cell: ({ row }) =>
        locationCell(
          row.original.from_location_code,
          row.original.from_location_name,
        ),
      size: 160,
      meta: {
        headerTitle: tfl("fromLocation"),
        skeleton: columnSkeletons.text,
      },
    },
    {
      id: "to_location_name",
      accessorFn: (row) => row.to_location_name,
      header: tfl("toLocation"),
      enableSorting: false,
      cell: ({ row }) =>
        locationCell(
          row.original.to_location_code,
          row.original.to_location_name,
        ),
      size: 160,
      meta: {
        headerTitle: tfl("toLocation"),
        skeleton: columnSkeletons.text,
      },
    },
    {
      accessorKey: "description",
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={tfl("description")} />
      ),
      cell: ({ row }) => (
        <span
          className="text-muted-foreground block truncate"
          title={row.original.description ?? undefined}
        >
          {row.original.description || "—"}
        </span>
      ),
      size: 160,
      meta: {
        headerTitle: tfl("description"),
        skeleton: columnSkeletons.text,
        grow: true,
      },
    },
    {
      // ใครสร้างแม่แบบ — แม่แบบใช้ซ้ำข้ามแผนก คนที่เปิดมาเจอต้องรู้ว่าของใคร · ไม่เปิดเรียง:
      // `sort=created_by` ของแม่แบบ PR เป็นโค้ดพิเศษที่ gateway ทำให้เฉพาะเส้นนั้น
      id: "created_by",
      accessorFn: (row) => row.audit?.created?.name ?? "",
      header: tfl("createdBy"),
      enableSorting: false,
      cell: ({ row }) => (
        <span
          className="text-muted-foreground block truncate"
          title={row.original.audit?.created?.name}
        >
          {row.original.audit?.created?.name || "—"}
        </span>
      ),
      size: 160,
      meta: {
        headerTitle: tfl("createdBy"),
        skeleton: columnSkeletons.text,
      },
    },
    // status column แทรกเองก่อน created/updated (useConfigTable ส่ง hideStatus)
    statusColumn<StoreRequisitionTemplate>(tfl),
    ...auditColumns<StoreRequisitionTemplate>(tfl, dateTimeFormat),
  ];

  // ซ่อนผ่านรายการคอลัมน์ ไม่ใช่ CSS — ความกว้างขั้นต่ำของตารางที่มีคอลัมน์ยืดคิดจากทุกคอลัมน์
  // ที่ TanStack ถือว่ามองเห็น · เมนู Toggle Columns ของผู้ใช้จึงไม่ถูกทับ
  const hidden = new Set<string>([
    ...(showCreatedBy ? [] : ["created_by"]),
    ...(showLocations ? [] : ["from_location_name", "to_location_name"]),
  ]);
  const visibleColumns = columns.filter((c) => {
    const key =
      c.id ?? ("accessorKey" in c ? String(c.accessorKey) : undefined);
    return !key || !hidden.has(key);
  });

  return useConfigTable<StoreRequisitionTemplate>({
    data: templates,
    columns: visibleColumns,
    totalRecords,
    params,
    tableConfig,
    onDelete,
    hideStatus: true,
    // คอลัมน์ audit ซ่อนเป็น default (เปิดได้จากเมนู Toggle Columns)
    initialState: {
      columnVisibility: { created_at: false, updated_at: false },
    },
    // ไม่เปิดเมนู Activity — `tb_store_requisition_template` ยังไม่อยู่ใน activity-registry
  });
}
