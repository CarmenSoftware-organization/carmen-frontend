import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { ArrowDown, ArrowUp } from "lucide-react";
import {
  type ColumnDef,
  type OnChangeFn,
  type PaginationState,
  type SortingState,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  DataGrid,
  DataGridContainer,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { DataGridPagination } from "@/components/ui/data-grid/data-grid-pagination";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { indexColumn } from "@/components/ui/data-grid/columns";
import { CompactSection } from "@/components/share/compact-section";
import { StatusChip } from "@/components/ui/status-chip";
import { Button } from "@/components/ui/button";
import { MultiSelectFilter } from "@/components/ui/multi-select-filter";
import {
  DateRangePicker,
  type DateRange,
} from "@/components/ui/date-range-picker";
import EmptyComponent from "@/components/empty-component";
import { useElementWidth } from "@/hooks/use-element-width";
import { useProfile } from "@/hooks/use-profile";
import {
  useAmountFormatter,
  useQuantityFormatter,
} from "@/hooks/use-number-formatter";
import { formatDate } from "@/lib/date-utils";
import {
  PRODUCT_HISTORY_DOC_TYPES,
  type ProductHistoryDocType,
  type ProductHistoryRow,
} from "@/types/product-history";
import {
  ROW_CARDS_BELOW,
  RowCard,
  RowCardField,
  RowCards,
} from "./pd-row-cards";
import { productHistoryHref } from "./product-history-link";
import { toHistoryRange } from "./product-history-range";
import { useProductHistory } from "./use-product-history";

/** หน้าละ 10 แถว — รุ่นแรกยังไม่ให้เลือกขนาดหน้า */
const PAGE_SIZE = 10;
/** ค่าเริ่มต้น: วันที่เอกสารใหม่ไปเก่า (ตรงกับ default ของ backend) */
const NEWEST_FIRST: SortingState = [{ id: "doc_date", desc: true }];
const NO_RANGE: DateRange = { from: "", to: "" };
/** ผลรวม size ของทุกคอลัมน์ (ดูที่ `fixedColumns`) */
const FIXED_COLUMNS_MIN_WIDTH = 1108;

interface PdTabHistoryProps {
  readonly productId: string;
}

/**
 * แท็บ History ของหน้าสินค้า — เอกสารทุกใบที่ใช้สินค้านี้ (PR, PO, GRN, CN, SR,
 * Stock In/Out, EOP-IN/OUT, Price List) หนึ่งแถวต่อบรรทัดสินค้า ใหม่ไปเก่า
 * แบ่งหน้าฝั่ง server หน้าละ 10 แถว เลขที่เอกสารกดแล้วเปิดใบนั้น
 *
 * หัว section มีตัวกรองชนิดเอกสาร (เลือกได้หลายชนิด) กับช่วงวันที่ · กดหัวคอลัมน์ Date
 * สลับใหม่ไปเก่า / เก่าไปใหม่ (ตอนเป็นการ์ดไม่มีหัวคอลัมน์ ใช้ปุ่มข้างตัวกรองแทน)
 * ทั้งหมดกรอง/เรียงฝั่ง server และพากลับไปหน้า 1 ทุกครั้งที่เปลี่ยน
 *
 * ชนิดเอกสารที่ผู้ใช้ไม่มีสิทธิ์ดู backend ตัดออกให้แล้ว · ราคา PR/PO ที่ workflow
 * ซ่อนจากผู้ใช้มาเป็น null แสดงเป็น "—" เหมือนเอกสารที่ไม่มีราคา (SR)
 *
 * กล่องแคบกว่า `ROW_CARDS_BELOW` เปลี่ยนเป็นการ์ดทีละแถว (แบบเดียวกับแท็บ Eco Labels)
 * โดยยังใช้ pagination ตัวเดียวกัน
 */
export function PdTabHistory({ productId }: PdTabHistoryProps) {
  // ตารางแบ่งหน้า — ไม่งั้น React Compiler แช่ JSX ของตารางไว้หน้าเดิม (routes/CLAUDE.md)
  "use no memo";
  const t = useTranslations("productManagement.product");
  const tfl = useTranslations("field");
  const ts = useTranslations("status");
  const { dateFormat } = useProfile();
  const formatQty = useQuantityFormatter();
  const formatPrice = useAmountFormatter();

  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  });
  const [docTypes, setDocTypes] = useState("");
  const [range, setRange] = useState<DateRange>(NO_RANGE);
  const [sorting, setSorting] = useState<SortingState>(NEWEST_FIRST);
  const toFirstPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
  const isNewestFirst = sorting[0]?.desc ?? true;
  // หัวคอลัมน์กลางวน asc → desc → ล้าง · แท็บนี้มีแค่สองทิศ: ถูกล้าง = สลับจากทิศเดิม
  const onSortingChange: OnChangeFn<SortingState> = (updater) => {
    const next = typeof updater === "function" ? updater(sorting) : updater;
    const desc = next[0] ? next[0].desc : !isNewestFirst;
    setSorting([{ id: "doc_date", desc }]);
    toFirstPage();
  };

  const page = pagination.pageIndex + 1;
  const pickedTypes = docTypes
    ? (docTypes.split(",") as ProductHistoryDocType[])
    : [];
  const isFiltered = pickedTypes.length > 0 || !!range.from;
  const { data, isLoading, isError } = useProductHistory(productId, {
    page,
    perpage: pagination.pageSize,
    docTypes: pickedTypes,
    ...toHistoryRange(range),
    sort: isNewestFirst ? "desc" : "asc",
  });
  // TanStack ต้องได้ reference ที่นิ่ง — `data?.data ?? []` สร้าง array ใหม่ทุก render
  const rows = useMemo(() => data?.data ?? [], [data]);
  const total = data?.paginate?.total ?? 0;

  const [setGridBox, gridBoxWidth] = useElementWidth();
  const asCards = gridBoxWidth !== undefined && gridBoxWidth < ROW_CARDS_BELOW;
  // กล่องกว้างพอ → คอลัมน์กว้างคงที่ และคอลัมน์ location (ข้อความยาว) รับที่เหลือ · ผลรวม size
  // # 48 · วันที่ 104 · ประเภท 90 · เลขที่ 140 · สถานะ 120 · location 180 · ผู้ขาย 162 · จำนวน 90 ·
  // หน่วย 64 · ราคา 110 = 1108 · กล่องแคบกว่านั้นแบ่งตามสัดส่วน — ถ้าใส่ grow ตอนกล่องแคบ
  // ตารางจะกว้างเท่าผลรวมแล้วคอลัมน์ท้าย (ราคา) ตกขอบ (เจอที่จอ 1366)
  const fixedColumns =
    (gridBoxWidth ?? Number.POSITIVE_INFINITY) >= FIXED_COLUMNS_MIN_WIDTH;

  const typeLabel = (row: ProductHistoryRow) =>
    t(`history.docType.${row.doc_type}`);
  const statusLabel = (row: ProductHistoryRow) =>
    row.doc_status ? ts(row.doc_status) : "—";
  const dateLabel = (row: ProductHistoryRow) =>
    row.doc_date ? formatDate(row.doc_date, dateFormat) : "—";
  const qtyLabel = (row: ProductHistoryRow) =>
    row.qty == null ? "—" : formatQty(row.qty);
  const priceLabel = (row: ProductHistoryRow) =>
    row.price == null ? "—" : formatPrice(row.price);

  const docLink = (row: ProductHistoryRow) => {
    const label = row.doc_no ?? "—";
    const href = productHistoryHref(row.doc_type, row.doc_id);
    if (!href) return <span>{label}</span>;
    return (
      <Link
        to={href}
        className="text-primary hover:underline focus-visible:underline"
      >
        {label}
      </Link>
    );
  };

  const columns = useMemo<ColumnDef<ProductHistoryRow>[]>(
    () => [
      indexColumn<ProductHistoryRow>({ page, perpage: PAGE_SIZE }),
      {
        // accessorKey: TanStack ให้ sort ได้เฉพาะคอลัมน์ที่มี accessor · เรียงจริงที่ server
        id: "doc_date",
        accessorKey: "doc_date",
        enableSorting: true,
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={tfl("date")} />
        ),
        size: 104,
        cell: ({ row }) => dateLabel(row.original),
        meta: { cellClassName: "tabular-nums whitespace-nowrap" },
      },
      {
        id: "doc_type",
        header: tfl("type"),
        size: 90,
        cell: ({ row }) => typeLabel(row.original),
      },
      {
        id: "doc_no",
        header: tfl("documentNo"),
        size: 140,
        cell: ({ row }) => docLink(row.original),
      },
      {
        id: "doc_status",
        header: tfl("status"),
        size: 120,
        cell: ({ row }) =>
          row.original.doc_status ? (
            <StatusChip
              status={row.original.doc_status}
              label={statusLabel(row.original)}
            />
          ) : (
            "—"
          ),
      },
      {
        id: "location_name",
        header: tfl("location"),
        size: 180,
        meta: fixedColumns ? { grow: true } : undefined,
        cell: ({ row }) => row.original.location_name ?? "—",
      },
      {
        id: "vendor_name",
        header: tfl("vendor"),
        size: 162,
        cell: ({ row }) => row.original.vendor_name ?? "—",
      },
      {
        id: "qty",
        header: tfl("qty"),
        size: 90,
        cell: ({ row }) => qtyLabel(row.original),
        meta: {
          headerClassName: "text-right",
          cellClassName: "text-right tabular-nums",
        },
      },
      {
        id: "unit_name",
        header: tfl("unit"),
        size: 64,
        cell: ({ row }) => row.original.unit_name ?? "—",
      },
      {
        id: "price",
        header: tfl("price"),
        size: 110,
        cell: ({ row }) => priceLabel(row.original),
        meta: {
          headerClassName: "text-right",
          cellClassName: "text-right tabular-nums",
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ตัวช่วยจัดรูปแบบอ่านแค่ t/ts/tfl/dateFormat/formatter ที่อยู่ใน deps แล้ว
    [page, t, tfl, ts, dateFormat, formatQty, formatPrice, fixedColumns],
  );

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.line_id,
    manualPagination: true,
    manualSorting: true,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    state: { pagination, sorting },
    onPaginationChange: setPagination,
    onSortingChange,
  });

  let emptyTitle = t("history.empty");
  if (isError) emptyTitle = t("history.loadError");
  else if (isFiltered) emptyTitle = t("history.emptyFiltered");
  const empty = <EmptyComponent title={emptyTitle} />;

  const typeOptions = PRODUCT_HISTORY_DOC_TYPES.map((value) => ({
    value,
    label: t(`history.docType.${value}`),
  }));
  const filters = (
    <div className="flex flex-wrap items-center gap-2">
      <MultiSelectFilter
        value={docTypes}
        onChange={(value) => {
          setDocTypes(value);
          toFirstPage();
        }}
        options={typeOptions}
        placeholder={t("history.allTypes")}
        className="w-40"
      />
      <DateRangePicker
        value={range}
        onValueChange={(value) => {
          setRange(value);
          toFirstPage();
        }}
        placeholder={t("history.allDates")}
        numberOfMonths={asCards ? 1 : 2}
        className="w-56 text-xs"
      />
      {asCards && (
        // การ์ดไม่มีหัวคอลัมน์ Date ให้กด — ทางสลับทิศอีกทาง (กติกา: ของที่ซ่อนต้องเข้าถึงได้)
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="text-xs font-normal"
          onClick={() => onSortingChange([])}
        >
          {isNewestFirst ? (
            <ArrowDown className="size-3.5" aria-hidden="true" />
          ) : (
            <ArrowUp className="size-3.5" aria-hidden="true" />
          )}
          {isNewestFirst ? t("history.newestFirst") : t("history.oldestFirst")}
        </Button>
      )}
    </div>
  );

  return (
    <CompactSection
      first
      frameless
      title={t("history.title")}
      count={total}
      action={filters}
    >
      <div ref={setGridBox}>
        <DataGrid
          table={table}
          recordCount={total}
          isLoading={isLoading}
          // headerSticky: หัวตารางได้พื้นเดียวกับตารางหน้ารายการ (bg-background)
          tableLayout={{ headerSticky: true }}
          emptyMessage={empty}
        >
          {asCards ? (
            rows.length === 0 ? (
              isLoading ? null : (
                empty
              )
            ) : (
              <RowCards>
                {rows.map((row) => (
                  <RowCard
                    key={row.line_id}
                    title={docLink(row)}
                    subtitle={`${typeLabel(row)} · ${dateLabel(row)}`}
                    badge={
                      row.doc_status ? (
                        <StatusChip
                          status={row.doc_status}
                          label={statusLabel(row)}
                        />
                      ) : undefined
                    }
                  >
                    <RowCardField label={tfl("location")}>
                      {row.location_name ?? "—"}
                    </RowCardField>
                    <RowCardField label={tfl("vendor")}>
                      {row.vendor_name ?? "—"}
                    </RowCardField>
                    <RowCardField label={tfl("qty")}>
                      {qtyLabel(row)} {row.unit_name ?? ""}
                    </RowCardField>
                    <RowCardField label={tfl("price")}>
                      {priceLabel(row)}
                    </RowCardField>
                  </RowCard>
                ))}
              </RowCards>
            )
          ) : (
            <DataGridContainer>
              <DataGridTable />
              <DataGridPagination sizes={[PAGE_SIZE]} />
            </DataGridContainer>
          )}
          {asCards && <DataGridPagination sizes={[PAGE_SIZE]} />}
        </DataGrid>
      </div>
    </CompactSection>
  );
}
