import { useTranslations } from "use-intl";
import type { ColumnDef } from "@tanstack/react-table";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { CellAction } from "@/components/ui/cell-action";
import { useConfigTable } from "@/components/ui/data-grid/use-config-table";
import type { PurchaseRequestTemplate } from "@/types/purchase-request";
import type { ParamsDto } from "@/types/params";
import type { useDataGridState } from "@/hooks/use-data-grid-state";
import {
  auditColumns,
  columnSkeletons,
  statusColumn,
} from "@/components/ui/data-grid/columns";
import { useProfile } from "@/hooks/use-profile";

interface UsePrtTableOptions {
  templates: PurchaseRequestTemplate[];
  totalRecords: number;
  params: ParamsDto;
  tableConfig: ReturnType<typeof useDataGridState>["tableConfig"];
  onEdit: (template: PurchaseRequestTemplate) => void;
  onDelete: (template: PurchaseRequestTemplate) => void;
  /** ความกว้างของกล่องตาราง (px) — `undefined` = ยังไม่ได้วัด โชว์ครบทุกคอลัมน์ */
  containerWidth?: number;
}

/**
 * ขั้นของคอลัมน์ตามความกว้างของกล่องตาราง (ไม่ใช่ของจอ — sidebar พับ/กางได้)
 *
 * คอลัมน์สั้นกว้างคงที่ คำอธิบายรับที่เหลือ (`meta.grow`) — เดิมแบ่งสัดส่วนเท่ากัน บน Full HD
 * แต่ละคอลัมน์กว้าง 275px ชื่อกับเวิร์กโฟลว์ห่างกันโดยไม่จำเป็น ตารางกว้างขั้นต่ำเท่าผลรวม `size`
 * ซึ่งนับคอลัมน์ select (55) ที่หน้านี้ไม่ได้เรนเดอร์ด้วย:
 *   ครบ             55+48+220+100+160+160+160+100+160+60 = 1223
 *   ไม่มีวันที่สร้าง                                            = 1063
 *   ไม่มีเวิร์กโฟลว์                                          = 903
 *   ไม่มีจำนวนรายการ                                         = 803
 *   ไม่มีแก้ล่าสุด                                            = 643  (กล่องที่จอ 768 = 662)
 * `#` แสดงตลอดทุกขั้น (2026-11-18 ผู้ใช้ใช้เลขอ้างอิงแถวเวลาคุยกัน) — ไม่อยู่ในขั้นที่ซ่อน
 * ซ่อน Created ก่อน (Updated บอกวันที่ + คนแก้ล่าสุดอยู่แล้ว) แล้วเวิร์กโฟลว์ แล้วจำนวนรายการ
 * แล้วแก้ล่าสุด · จุดเปลี่ยนขั้นตั้งสูงกว่าผลรวม ~35px — คอลัมน์รองกลับมาเมื่อคำอธิบายได้ที่
 * ~195px แล้วเท่านั้น
 * ของที่ซ่อนยังดูได้: เวิร์กโฟลว์/จำนวนรายการ/สร้าง/แก้ล่าสุด = มุมมองการ์ด · Activity ของแถว ·
 * Created + Updated แสดงเป็น default (2026-12-08 ผู้ใช้สั่ง คู่กับเรียงตามแก้ล่าสุด) จึงนับ
 * ในงบ · Created แทนคอลัมน์ Created By (ชื่อผู้สร้างอยู่ในเซลล์ Created แล้ว ไม่ให้ซ้ำสองช่อง)
 * Created By จึงซ่อนเป็น default เปิดเองจากเมนูได้ แต่ไม่นับในงบ — เกินกล่องก็เลื่อนแนวนอนในกรอบเอง
 */
function columnTier(width: number | undefined) {
  const w = width ?? Number.POSITIVE_INFINITY;
  return {
    showCreated: w >= 1260,
    showWorkflow: w >= 1100,
    showItemCount: w >= 940,
    showUpdated: w >= 840,
  };
}

export function usePrtTable({
  templates,
  totalRecords,
  params,
  tableConfig,
  onEdit,
  onDelete,
  containerWidth,
}: UsePrtTableOptions) {
  "use no memo";

  const t = useTranslations("procurement.purchaseRequestTemplate");
  const tfl = useTranslations("field");
  const { dateTimeFormat } = useProfile();
  const { showCreated, showWorkflow, showItemCount, showUpdated } =
    columnTier(containerWidth);

  const columns: ColumnDef<PurchaseRequestTemplate>[] = [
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
      // จำนวนรายการในแม่แบบ — คนเลือกแม่แบบไปเปิดใบขอซื้อดูขนาดใบได้ทันที และแม่แบบที่
      // ยังว่างเอาไปใช้ไม่ได้ จึงเตือนตั้งแต่หน้ารายการ · list API ส่งรายการมาครบทั้งชุด
      // อยู่แล้ว นับฝั่ง FE ได้ · ไม่ให้เรียงเพราะ backend ไม่มีคอลัมน์นับ
      id: "item_count",
      accessorFn: (row) => row.purchase_request_template_detail?.length ?? 0,
      header: () => <span className="block text-right">{tfl("items")}</span>,
      cell: ({ row }) => {
        const count =
          row.original.purchase_request_template_detail?.length ?? 0;
        if (count === 0) {
          return <span className="text-warning-ink">{t("noItems")}</span>;
        }
        return (
          <span className="tabular-nums">{t("itemsCount", { count })}</span>
        );
      },
      size: 100,
      enableSorting: false,
      meta: {
        headerTitle: tfl("items"),
        cellClassName: "text-right whitespace-nowrap",
        skeleton: columnSkeletons.textShort,
      },
    },
    {
      id: "workflow_name",
      accessorFn: (row) => row.workflow?.name,
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={tfl("workflow")} />
      ),
      cell: ({ row }) => (
        <span
          className="block truncate"
          title={row.original.workflow?.name ?? undefined}
        >
          {row.original.workflow?.name || "—"}
        </span>
      ),
      size: 160,
      meta: {
        headerTitle: tfl("workflow"),
        skeleton: columnSkeletons.text,
      },
    },
    {
      accessorKey: "description",
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={tfl("description")} />
      ),
      // ข้อความยาวรับที่ว่างที่เหลือ — ชื่อ/เวิร์กโฟลว์จึงอยู่ชิดกันบนจอกว้าง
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
      // ใครเป็นคนสร้างแม่แบบ — แม่แบบถูกใช้ซ้ำข้ามแผนก คนที่เปิดมาเจอต้องรู้ว่า
      // ของใครก่อนจะเอาไปสั่งของจริง · เรียงได้ผ่าน `sort=created_by:asc` ซึ่ง
      // gateway รับไปทำเอง (ดึงทั้งชุด → resolve ชื่อ → เรียง → ตัดหน้า) เพราะ
      // ชื่อผู้สร้างไม่ใช่คอลัมน์ในตาราง — แถวที่ไม่มีชื่ออยู่ท้ายเสมอทั้งสองทิศ
      id: "created_by",
      accessorFn: (row) => row.audit?.created?.name ?? "",
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={tfl("createdBy")} />
      ),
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
    statusColumn<PurchaseRequestTemplate>(tfl),
    ...auditColumns<PurchaseRequestTemplate>(tfl, dateTimeFormat),
  ];

  // ซ่อนผ่านรายการคอลัมน์ ไม่ใช่ CSS — ความกว้างขั้นต่ำของตารางที่มีคอลัมน์ยืดคิดจากทุกคอลัมน์
  // ที่ TanStack ถือว่ามองเห็น · ตัดออกจากรายการเลย เมนู Toggle Columns ของผู้ใช้จึงไม่ถูกทับ
  const hidden = new Set<string>([
    ...(showCreated ? [] : ["created_at"]),
    ...(showWorkflow ? [] : ["workflow_name"]),
    ...(showItemCount ? [] : ["item_count"]),
    ...(showUpdated ? [] : ["updated_at"]),
  ]);
  const visibleColumns = columns.filter((c) => {
    const key =
      c.id ?? ("accessorKey" in c ? String(c.accessorKey) : undefined);
    return !key || !hidden.has(key);
  });

  return useConfigTable<PurchaseRequestTemplate>({
    data: templates,
    columns: visibleColumns,
    totalRecords,
    params,
    tableConfig,
    onDelete,
    hideStatus: true,
    // Created/Updated แสดงเลย (หน้านี้เรียงตามแก้ล่าสุด คอลัมน์ที่ใช้เรียงต้องเห็น) ·
    // Created By ซ่อนเป็น default — ชื่อผู้สร้างอยู่ในเซลล์ Created แล้ว เปิดเองจากเมนูได้
    initialState: {
      columnVisibility: { created_by: false },
    },
    activity: { id: (r) => r.id, label: (r) => r.name },
  });
}
