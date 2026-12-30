import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { CellAction } from "@/components/ui/cell-action";
import { useConfigTable } from "@/components/ui/data-grid/use-config-table";
import { CN_STATUS, type CreditNote } from "@/types/credit-note";
import type { ParamsDto } from "@/types/params";
import type { useDataGridState } from "@/hooks/use-data-grid-state";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import { formatCurrency } from "@/lib/currency-utils";
import { cn } from "@/lib/utils";
import {
  auditColumns,
  columnSkeletons,
} from "@/components/ui/data-grid/columns";
import { StatusChip } from "@/components/ui/status-chip";
import { StatusIconLabel } from "@/components/ui/status-icon-label";
import { CN_STATUS_CONFIG, CN_TYPE_CONFIG } from "@/constant/credit-note";

interface UseCnTableOptions {
  creditNotes: CreditNote[];
  totalRecords: number;
  params: ParamsDto;
  tableConfig: ReturnType<typeof useDataGridState>["tableConfig"];
  onEdit: (cn: CreditNote) => void;
  onDelete: (cn: CreditNote) => void;
  /** ความกว้างกล่องตาราง (px) — `undefined` = ยังไม่ได้วัด ใช้ชุดคอลัมน์จอกว้าง */
  containerWidth?: number;
}

/**
 * ขั้นของคอลัมน์ตามความกว้างของกล่องตาราง (ไม่ใช่ของจอ — sidebar พับ/กางได้)
 *
 * "ผู้ขาย" รับที่เหลือ (`meta.grow`) ที่เหลือกว้างคงที่ ตารางจึงกว้างขั้นต่ำเท่าผลรวม `size`
 * (นับคอลัมน์ select 55 ที่ไม่ได้เรนเดอร์ · ไม่นับ audit ที่ซ่อนเป็น default):
 *   ครบ  55+48+130+150+140+115+140+115+135+140+115+135+150+60 = 1628
 *   ไม่มีชนิดใบ (ลงบรรทัดรองใต้เลขที่)                  = 1493
 *   ไม่มีผู้สร้าง (ลงบรรทัดรองใต้ผู้ขาย)                  = 1353
 *   ไม่มีวันที่ใบแจ้งหนี้ (ลงบรรทัดรองใต้เลขใบแจ้งหนี้)     = 1238
 *   ไม่มีวันที่ GRN (ลงบรรทัดรองใต้เลข GRN)              = 1123
 *   ไม่มีเลขใบแจ้งหนี้                                  =  983  (กล่องที่ 1366 เมนูกาง = 1084)
 *   ไม่มีเลข GRN                                       =  843
 *   กล่องแคบ (ไม่มีวันที่ ลงใต้เลขที่ · ผู้ขาย 120)  55+48+130+120+135+150+60 = 698
 *   ไม่มีคอลัมน์สถานะ (ชิปลงใต้ผู้ขาย)                  = 563  (กล่องที่จอ 768 = 662)
 *   กล่องกว้างมาก (≥1693): ผู้สร้าง 140→200 (ครบ 1688)
 * `#` แสดงตลอดทุกขั้น (2026-11-18 ผู้ใช้ใช้เลขอ้างอิงแถวเวลาคุยกัน) — ทุกขั้นจึงขยับขึ้น 48px
 * (1366 เมนูกางเสียคอลัมน์เลขใบแจ้งหนี้) และขั้นแคบสุดย้ายสถานะลงบรรทัดรองใต้ผู้ขาย
 * GRN No / GRN Date / Invoice No / Invoice Date ผู้ใช้สั่ง 2026-11-18 (list endpoint ต้องส่ง
 * 4 ฟิลด์นี้ — BE เพิ่มพร้อมกัน) · จุดเปลี่ยนสูงกว่าผลรวมของขั้นนั้น 5px
 */
function columnTier(width: number | undefined) {
  const w = width ?? Number.POSITIVE_INFINITY;
  return {
    showType: w >= 1633,
    showCreatedBy: w >= 1498,
    showInvoiceDate: w >= 1358,
    showGrnDate: w >= 1243,
    showInvoice: w >= 1128,
    showGrn: w >= 988,
    wide: w >= 848,
    showStatus: w >= 703,
    roomy: w >= 1693,
  };
}

/** ชิปสถานะ — ใช้ทั้งในคอลัมน์สถานะและเป็นบรรทัดรองใต้ผู้ขายในกล่องแคบสุด */
function CnStatusChip({
  status,
}: {
  readonly status: CreditNote["doc_status"];
}) {
  const config = CN_STATUS_CONFIG[status];
  return <StatusChip status={status} label={config?.label ?? status} />;
}

interface CnTableMeta {
  onEdit: (item: CreditNote) => void;
}

// นอก hook เพื่อให้เป็นตัวเดิมทุก render (คอลัมน์ปุ่มแถวของ useConfigTable จึงคงที่)
const CN_ACTIVITY = {
  id: (r: CreditNote) => r.id,
  label: (r: CreditNote) => r.cn_no,
};

export function useCnTable({
  creditNotes,
  totalRecords,
  params,
  tableConfig,
  onEdit,
  onDelete,
  containerWidth,
}: UseCnTableOptions) {
  "use no memo";
  const {
    showStatus,
    showType,
    showCreatedBy,
    showInvoiceDate,
    showGrnDate,
    showInvoice,
    showGrn,
    wide,
    roomy,
  } = columnTier(containerWidth);
  // คอลัมน์ที่ผู้ใช้เปิด/ปิดเองจากเมนู Toggle Columns — audit ซ่อนเป็น default
  // ขั้นตามความกว้างกล่องทับเฉพาะคอลัมน์ที่บังคับซ่อน
  const [userVisibility, setUserVisibility] = useState<VisibilityState>({
    created_at: false,
    updated_at: false,
  });
  const tfl = useTranslations("field");
  const tc = useTranslations("common");
  // backend ลบให้เฉพาะ draft (CREDIT_NOTE_ONLY_DRAFT_DELETABLE) — ปิดปุ่มตั้งแต่ต้น ดีกว่าให้ยืนยันแล้วค่อยเด้ง error
  const deleteDisabledTitle = useCallback(
    (r: CreditNote) =>
      r.doc_status === CN_STATUS.DRAFT ? undefined : tc("deleteOnlyDraft"),
    [tc],
  );
  const { dateFormat, dateTimeFormat } = useProfile();
  // คอลัมน์วันที่ถูกซ่อน (กล่องแคบ หรือผู้ใช้ปิดเอง) → ซ้อนใต้เลขของมันแทน
  const grnDateColumn = showGrnDate && userVisibility.grn_date !== false;
  const invoiceDateColumn =
    showInvoiceDate && userVisibility.invoice_date !== false;

  // useMemo ไม่ใช่เรื่องความเร็ว — คอลัมน์ใหม่ = หัวตารางและปุ่มในแถวถูก mount ใหม่ โฟกัสจึง
  // หลุดตอนกดเรียงและตอนปิดกล่องยืนยัน · onEdit เปลี่ยนตัวทุก render ให้อ่านผ่าน meta
  const columns = useMemo<ColumnDef<CreditNote>[]>(() => {
    const noWithDate = (
      no?: string | null,
      date?: string | null,
      stack = false,
    ) => {
      const d = stack ? formatDate(date, dateFormat) : "";
      if (!no && !d) return null;
      return (
        <div data-slot="cell-stack" className="flex min-w-0 flex-col">
          <span className="block truncate" title={no || undefined}>
            {no || "—"}
          </span>
          {d && (
            <span className="text-muted-foreground block text-xs whitespace-nowrap tabular-nums">
              {d}
            </span>
          )}
        </div>
      );
    };

    const dateColumn = (
      key: "grn_date" | "invoice_date",
      title: string,
    ): ColumnDef<CreditNote> => ({
      accessorKey: key,
      header: ({ column }) => (
        <DataGridColumnHeader
          column={column}
          title={title}
          className="justify-center"
        />
      ),
      cell: ({ row }) => formatDate(row.original[key], dateFormat),
      size: 115,
      meta: {
        headerTitle: title,
        skeleton: columnSkeletons.text,
        cellClassName: "text-center whitespace-nowrap tabular-nums",
      },
    });

    return [
      {
        accessorKey: "cn_no",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={tfl("cnNo")} />
        ),
        // คอลัมน์ชนิดใบ/วันที่ถูกซ่อนในกล่องแคบ — ลงเป็นบรรทัดรองใต้เลขที่ บรรทัดละอย่าง
        cell: ({ row, table }) => {
          const { onEdit } = table.options.meta as CnTableMeta;
          const no = (
            <CellAction
              onClick={() => onEdit(row.original)}
              className="whitespace-nowrap"
            >
              {row.original.cn_no}
            </CellAction>
          );
          if (showType) return no;
          const type = row.original.credit_note_type;
          return (
            <div data-slot="cell-stack" className="flex flex-col items-start">
              {no}
              <span className="text-muted-foreground text-xs whitespace-nowrap">
                {CN_TYPE_CONFIG[type]?.label ?? type}
              </span>
              {!wide && (
                <span className="text-muted-foreground text-xs whitespace-nowrap tabular-nums">
                  {formatDate(row.original.cn_date, dateFormat)}
                </span>
              )}
            </div>
          );
        },
        size: 130,
        meta: { headerTitle: tfl("cnNo"), skeleton: columnSkeletons.text },
      },
      {
        accessorKey: "vendor_name",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={tfl("vendor")} />
        ),
        // ตัดคำพร้อม title แทนการขึ้นบรรทัดใหม่ — แถวสูงไม่เท่ากันทำให้กวาดตาลงยาก
        cell: ({ row }) => (
          <div data-slot="cell-stack" className="flex min-w-0 flex-col">
            <span
              className="block truncate"
              title={row.original.vendor_name || undefined}
            >
              {row.original.vendor_name}
            </span>
            {/* คอลัมน์สถานะถูกซ่อนในกล่องแคบสุด — ชิปย้ายมาเป็นบรรทัดรอง */}
            {!showStatus && <CnStatusChip status={row.original.doc_status} />}
            {/* คอลัมน์ผู้สร้างถูกซ่อนในกล่องแคบ — ย้ายมาเป็นบรรทัดรอง */}
            {!showCreatedBy && row.original.audit?.created?.name && (
              <span
                className="text-muted-foreground block truncate text-xs"
                title={row.original.audit.created.name}
              >
                {row.original.audit.created.name}
              </span>
            )}
          </div>
        ),
        // ข้อความยาวได้ — รับที่เหลือ ไม่ให้คอลัมน์สั้นห่างกันเป็นร้อยพิกเซลที่ 4K · size = ขั้นต่ำ
        size: wide ? 150 : 120,
        meta: {
          headerTitle: tfl("vendor"),
          skeleton: columnSkeletons.text,
          grow: true,
        },
      },
      {
        accessorKey: "grn_no",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={tfl("grnNo")} />
        ),
        cell: ({ row }) =>
          noWithDate(
            row.original.grn_no,
            row.original.grn_date,
            !grnDateColumn,
          ),
        // เลข GRN ยาว ~100px (GRN261100003) + padding
        size: 140,
        meta: { headerTitle: tfl("grnNo"), skeleton: columnSkeletons.text },
      },
      dateColumn("grn_date", tfl("grnDate")),
      {
        accessorKey: "invoice_no",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={tfl("invoiceNo")} />
        ),
        cell: ({ row }) =>
          noWithDate(
            row.original.invoice_no,
            row.original.invoice_date,
            !invoiceDateColumn,
          ),
        size: 140,
        meta: { headerTitle: tfl("invoiceNo"), skeleton: columnSkeletons.text },
      },
      dateColumn("invoice_date", tfl("invoiceDate")),
      {
        accessorKey: "credit_note_type",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={tfl("type")} />
        ),
        cell: ({ row }) => {
          const type = row.original.credit_note_type;
          const config = CN_TYPE_CONFIG[type];
          return (
            <StatusIconLabel
              status={type}
              label={config?.label ?? type}
              // ชนิดใบไม่มีสี — สีสงวนไว้ให้สถานะซึ่งเป็นสิ่งที่คนกวาดตาหาจริง ๆ
              className="text-muted-foreground whitespace-nowrap"
            />
          );
        },
        // พอสำหรับ "AMT DISCOUNT" ซึ่งยาวกว่า QTY RETURN
        size: 135,
        meta: {
          headerTitle: tfl("type"),
          skeleton: columnSkeletons.text,
        },
      },
      {
        // คนที่เปิดใบลดหนี้ใบนี้ — ใบคืนของมักต้องคุยกลับกับคนเปิดว่าคืนเพราะอะไร
        // จึงต้องเห็นชื่อตั้งแต่หน้ารายการ · ไม่เรียงลำดับเพราะ audit เป็น object
        // ซ้อน backend เรียงให้ไม่ได้
        id: "created_by",
        accessorFn: (row) => row.audit?.created?.name ?? "",
        header: tfl("createdBy"),
        // กล่องกว้างมาก 200 ชื่อเต็ม (140 ตัด "ศิริวรรณ Purchase…" ที่ Full HD/4K)
        size: roomy ? 200 : 140,
        cell: ({ row }) => (
          <span
            className="text-muted-foreground block truncate"
            title={row.original.audit?.created?.name || undefined}
          >
            {row.original.audit?.created?.name || "—"}
          </span>
        ),
        enableSorting: false,
        meta: {
          headerTitle: tfl("createdBy"),
          skeleton: columnSkeletons.text,
        },
      },
      {
        accessorKey: "cn_date",
        header: ({ column }) => (
          <DataGridColumnHeader
            column={column}
            title={tfl("docDate")}
            className="justify-center"
          />
        ),
        cell: ({ row }) => formatDate(row.original.cn_date, dateFormat),
        size: 115,
        meta: {
          headerTitle: tfl("docDate"),
          skeleton: columnSkeletons.text,
          cellClassName: "text-center whitespace-nowrap tabular-nums",
        },
      },
      {
        accessorKey: "doc_status",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={tfl("status")} />
        ),
        cell: ({ row }) => <CnStatusChip status={row.original.doc_status} />,
        // กว้างพอให้ COMPLETED ไม่ถูกตัด
        size: 135,
        meta: {
          headerTitle: tfl("status"),
          skeleton: columnSkeletons.text,
        },
      },
      {
        accessorKey: "total_amount",
        header: ({ column }) => (
          <DataGridColumnHeader
            column={column}
            title={tfl("totalAmount")}
            className="justify-end"
          />
        ),
        cell: ({ row }) => {
          const amount = row.original.total_amount;
          const currency = row.original.currency_code;
          if (amount == null) return <span></span>;
          // ยอดศูนย์ (มักเป็นใบคืนของที่ยังไม่คิดมูลค่า) จางลง ให้ยอดที่มีเงินจริงเด่นขึ้นมา
          const isZero = Number(amount) === 0;
          return (
            <span
              className={cn(
                "font-medium whitespace-nowrap tabular-nums",
                isZero && "text-muted-foreground font-normal",
              )}
            >
              {formatCurrency(amount)}
              {currency && (
                <span className="text-muted-foreground ms-1 text-xs font-normal">
                  {currency}
                </span>
              )}
            </span>
          );
        },
        meta: {
          headerTitle: tfl("totalAmount"),
          skeleton: columnSkeletons.text,
          cellClassName: "text-right",
        },
        // 150 = ยอด 6 หลัก + สกุลเงิน (~121px) + padding 24
        size: 150,
      },
      ...auditColumns<CreditNote>(tfl, dateTimeFormat),
    ];
  }, [
    tfl,
    wide,
    roomy,
    showStatus,
    showType,
    showCreatedBy,
    grnDateColumn,
    invoiceDateColumn,
    dateFormat,
    dateTimeFormat,
  ]);

  // ส่งเป็นตัวแปร (ไม่ใช่ literal) — type ของ tableConfig ประกาศ state แค่ pagination/sorting
  const responsiveTableConfig = {
    ...tableConfig,
    state: {
      ...tableConfig.state,
      columnVisibility: {
        ...userVisibility,
        ...(!showStatus && { doc_status: false }),
        ...(!showType && { credit_note_type: false }),
        ...(!showCreatedBy && { created_by: false }),
        ...(!showInvoiceDate && { invoice_date: false }),
        ...(!showGrnDate && { grn_date: false }),
        ...(!showInvoice && { invoice_no: false }),
        ...(!showGrn && { grn_no: false }),
        ...(!wide && { cn_date: false }),
      },
    },
    onColumnVisibilityChange: setUserVisibility,
    meta: { onEdit } satisfies CnTableMeta,
  };

  return useConfigTable<CreditNote>({
    data: creditNotes,
    columns,
    totalRecords,
    params,
    tableConfig: responsiveTableConfig,
    onDelete,
    hideStatus: true,
    deleteDisabledTitle,
    activity: CN_ACTIVITY,
    rowLabel: CN_ACTIVITY.label,
  });
}
