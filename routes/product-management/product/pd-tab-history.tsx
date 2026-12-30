import { useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { useTranslations } from "use-intl";
import { ChevronRight } from "lucide-react";
import {
  type ColumnDef,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  DataGrid,
  DataGridContainer,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { CompactSection } from "@/components/share/compact-section";
import EmptyComponent from "@/components/empty-component";
import { useElementWidth } from "@/hooks/use-element-width";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import {
  PRODUCT_HISTORY_DOC_TYPES,
  type ProductHistoryDocType,
  type ProductHistorySummaryRow,
} from "@/types/product-history";
import {
  ROW_CARDS_BELOW,
  RowCard,
  RowCardField,
  RowCards,
} from "./pd-row-cards";
import { productHistoryListHref } from "./product-history-link";
import { useProductHistorySummary } from "./use-product-history-summary";

const DOC_TYPE_ORDER: readonly string[] = PRODUCT_HISTORY_DOC_TYPES;

/**
 * เรียงแถวตามลำดับชนิดเอกสารที่กำหนด (PR → PO → GRN → … → Price List) และตัดชนิดที่
 * frontend ยังไม่รู้จักทิ้ง — ไม่มีชื่อให้แสดงและไม่มีหน้า list ให้ลิงก์ไป
 */
function orderRows(
  rows: readonly ProductHistorySummaryRow[],
): ProductHistorySummaryRow[] {
  return rows
    .filter((row) => DOC_TYPE_ORDER.includes(row.doc_type))
    .toSorted(
      (a, b) =>
        DOC_TYPE_ORDER.indexOf(a.doc_type) - DOC_TYPE_ORDER.indexOf(b.doc_type),
    );
}

interface PdTabHistoryProps {
  readonly productId: string;
}

/**
 * แท็บ History ของหน้าสินค้า — สรุปเอกสารที่มีสินค้านี้ทีละชนิด (PR, PO, GRN, CN, SR,
 * Stock In/Out, EOP-IN/OUT, Price List) หนึ่งแถวต่อชนิด: จำนวนใบ + วันที่ของใบล่าสุด
 *
 * กดแถว (หรือชื่อชนิด) เปิดหน้า list ของชนิดนั้นที่กรอง `product_id` = สินค้านี้ไว้แล้ว
 * แสดงทุกสถานะ — ส่วนตัวเลขในสรุปไม่นับใบ draft จำนวนในหน้า list จึงมากกว่าได้เท่าจำนวน draft
 * (บอกไว้ในคำอธิบายใต้หัว section)
 *
 * แสดงเฉพาะชนิดที่มีอย่างน้อยหนึ่งใบ · ชนิดที่ผู้ใช้ไม่มีสิทธิ์ดู backend ตัดออกให้แล้ว
 * · กล่องแคบกว่า `ROW_CARDS_BELOW` เปลี่ยนเป็นการ์ดทีละแถว (แบบเดียวกับแท็บ Eco Labels)
 */
export function PdTabHistory({ productId }: PdTabHistoryProps) {
  // ตาราง TanStack — ไม่งั้น React Compiler แช่ JSX ของตารางไว้ชุดเดิม (routes/CLAUDE.md)
  "use no memo";
  const t = useTranslations("productManagement.product");
  const tfl = useTranslations("field");
  const navigate = useNavigate();
  const { dateFormat } = useProfile();

  const { data, isLoading, isError } = useProductHistorySummary(productId);
  // TanStack ต้องได้ reference ที่นิ่ง — สร้าง array ใหม่เฉพาะตอนข้อมูลเปลี่ยน
  const rows = useMemo(() => orderRows(data ?? []), [data]);
  const totalDocs = rows.reduce((sum, row) => sum + row.doc_count, 0);

  const [setGridBox, gridBoxWidth] = useElementWidth();
  const asCards = gridBoxWidth !== undefined && gridBoxWidth < ROW_CARDS_BELOW;

  const typeLabel = (docType: ProductHistoryDocType) =>
    t(`history.docType.${docType}`);
  const dateLabel = (row: ProductHistorySummaryRow) =>
    row.last_doc_date ? formatDate(row.last_doc_date, dateFormat) : "—";
  const hrefOf = (row: ProductHistorySummaryRow) =>
    productHistoryListHref(row.doc_type, productId);

  const typeLink = (row: ProductHistorySummaryRow) => {
    const label = typeLabel(row.doc_type);
    const href = hrefOf(row);
    if (!href) return <span>{label}</span>;
    return (
      <Link
        to={href}
        title={t("history.openList", { type: label })}
        className="text-primary hover:underline focus-visible:underline"
        // แถวเองก็กดได้ — กันไม่ให้ navigate ซ้ำ (ประวัติ back ซ้อนสองชั้น) · ctrl/cmd-click ยังเปิดแท็บใหม่ได้
        onClick={(e) => e.stopPropagation()}
      >
        {label}
      </Link>
    );
  };

  const columns = useMemo<ColumnDef<ProductHistorySummaryRow>[]>(
    () => [
      {
        id: "doc_type",
        header: tfl("type"),
        size: 220,
        meta: { grow: true },
        cell: ({ row }) => typeLink(row.original),
      },
      {
        id: "doc_count",
        header: t("history.docCount"),
        size: 110,
        cell: ({ row }) => row.original.doc_count,
        meta: {
          headerClassName: "text-right",
          cellClassName: "text-right tabular-nums",
        },
      },
      {
        id: "last_doc_date",
        header: t("history.lastDate"),
        size: 140,
        cell: ({ row }) => dateLabel(row.original),
        meta: { cellClassName: "tabular-nums whitespace-nowrap" },
      },
      {
        id: "open",
        header: () => (
          <span className="sr-only">{t("history.openListHeader")}</span>
        ),
        size: 40,
        cell: () => (
          <ChevronRight
            className="text-muted-foreground size-4"
            aria-hidden="true"
          />
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ตัวช่วยจัดรูปแบบอ่านแค่ t/tfl/dateFormat/productId ที่อยู่ใน deps แล้ว
    [t, tfl, dateFormat, productId],
  );

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.doc_type,
  });

  const empty = (
    <EmptyComponent
      title={isError ? t("history.loadError") : t("history.empty")}
    />
  );

  return (
    <CompactSection
      first
      frameless
      title={t("history.title")}
      description={t("history.hint")}
      count={totalDocs}
    >
      <div ref={setGridBox}>
        {asCards ? (
          rows.length === 0 ? (
            isLoading ? null : (
              empty
            )
          ) : (
            <RowCards>
              {rows.map((row) => (
                <RowCard key={row.doc_type} title={typeLink(row)}>
                  <RowCardField label={t("history.docCount")}>
                    {row.doc_count}
                  </RowCardField>
                  <RowCardField label={t("history.lastDate")}>
                    {dateLabel(row)}
                  </RowCardField>
                </RowCard>
              ))}
            </RowCards>
          )
        ) : (
          <DataGrid
            table={table}
            recordCount={rows.length}
            isLoading={isLoading}
            // headerSticky: หัวตารางได้พื้นเดียวกับตารางหน้ารายการ (bg-background)
            tableLayout={{ headerSticky: true }}
            emptyMessage={empty}
            onRowClick={(row) => {
              const href = hrefOf(row);
              if (href) void navigate(href);
            }}
          >
            <DataGridContainer>
              <DataGridTable />
            </DataGridContainer>
          </DataGrid>
        )}
      </div>
    </CompactSection>
  );
}
