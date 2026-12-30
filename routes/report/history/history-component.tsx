import { useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import { Loader2 } from "lucide-react";
import {
  DataGrid,
  DataGridContainer,
  DataGridScrollArea,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { DataGridPagination } from "@/components/ui/data-grid/data-grid-pagination";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { useElementWidth } from "@/hooks/use-element-width";
import { useIsMobile } from "@/hooks/use-mobile";
import { useGridPagination } from "@/hooks/use-grid-pagination";
import EmptyComponent from "@/components/empty-component";
import SearchInput from "@/components/search-input";
import { CardSkeletonGrid } from "@/components/loader/card-skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { useReactTable, getCoreRowModel } from "@tanstack/react-table";
import { historyColumnVisibility, useHistoryTable } from "./use-history-table";
import { useReportHistory } from "./use-report-history";
import type { ReportHistory } from "@/types/report-history";
import HistoryCard from "./history-card";
import { cn } from "@/lib/utils";
import { ListPageShell } from "@/components/share/list-page-shell";
import { listGridMaxH } from "@/components/share/list-grid-max-h";
import { DisplayModeToggle } from "@/components/share/display-mode-toggle";
import { rowNumber } from "@/lib/row-number";

export default function HistoryComponent() {
  const t = useTranslations("reportHistory");
  const [displayMode, setDisplayMode] = useState<"list" | "grid">("list");
  const isMobile = useIsMobile();
  const { params, search, setSearch, tableConfig } = useDataGridState();

  const isGridMode = isMobile || displayMode === "grid";

  // List mode → standard paginated query
  const listQuery = useReportHistory(params, { enabled: !isGridMode });

  // Grid mode → infinite scroll (accumulates pages)
  const grid = useGridPagination<ReportHistory>({
    useListHook: useReportHistory,
    params,
    enabled: isGridMode,
  });

  // TanStack ต้องได้ reference ที่นิ่ง — สาขา list สร้าง array ใหม่ทุก render
  // แล้ว useReactTable จะ sync state ไม่จบ (เจอจริงที่ vendor-certificate-section)
  const items = useMemo(
    () => (isGridMode ? grid.items : (listQuery.data?.data ?? [])),
    [isGridMode, grid.items, listQuery.data],
  );
  const totalRecords = isGridMode
    ? grid.totalRecords
    : (listQuery.data?.paginate?.total ?? 0);
  const pageCount = listQuery.data?.paginate?.pages ?? 0;
  const isLoading = isGridMode ? grid.isLoading : listQuery.isLoading;

  // โหมดการ์ดใช้ query ของ grid — อ่าน error จาก query ที่ปิดอยู่จะไม่มีวันเห็นว่าโหลดพลาด
  const { error, refetch } = isGridMode ? grid : listQuery;

  // เลือกคอลัมน์ตามความกว้างกล่องตาราง (ลบเส้นขอบ DataGridContainer ข้างละ 1px)
  const [setGridBox, gridBoxWidth] = useElementWidth();
  const columns = useHistoryTable();
  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
    ...tableConfig,
    state: {
      ...tableConfig.state,
      columnVisibility: historyColumnVisibility(
        gridBoxWidth === undefined ? undefined : gridBoxWidth - 2,
      ),
    },
    pageCount,
  });

  if (error) return <ErrorState error={error} onRetry={() => refetch?.()} />;

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      count={totalRecords}
      toolbar={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="w-full flex-1 sm:w-auto sm:flex-initial">
            <SearchInput defaultValue={search} onSearch={setSearch} />
          </div>
          <DisplayModeToggle value={displayMode} onChange={setDisplayMode} />
        </div>
      }
    >
      {isGridMode ? (
        <GridContent
          items={items}
          isLoading={isLoading}
          isLoadingMore={grid.isLoadingMore}
          hasMore={grid.hasMore}
          sentinelRef={grid.sentinelRef}
          totalRecords={totalRecords}
        />
      ) : (
        <div ref={setGridBox}>
          <DataGrid
            table={table}
            recordCount={totalRecords}
            isLoading={isLoading}
            tableLayout={{ headerSticky: true }}
            emptyMessage={<EmptyComponent />}
          >
            <DataGridContainer
              className={cn("flex flex-col", listGridMaxH(false))}
            >
              <DataGridScrollArea>
                <DataGridTable />
              </DataGridScrollArea>
              <DataGridPagination />
            </DataGridContainer>
          </DataGrid>
        </div>
      )}
    </ListPageShell>
  );
}

interface GridContentProps {
  readonly items: ReportHistory[];
  readonly isLoading: boolean;
  readonly isLoadingMore: boolean;
  readonly hasMore: boolean;
  readonly sentinelRef: (node: HTMLDivElement | null) => void;
  readonly totalRecords: number;
}

function GridContent({
  items,
  isLoading,
  isLoadingMore,
  hasMore,
  sentinelRef,
  totalRecords,
}: GridContentProps) {
  const t = useTranslations("reportHistory");
  if (isLoading && items.length === 0) {
    return <CardSkeletonGrid count={6} />;
  }
  if (totalRecords === 0) {
    return <EmptyComponent />;
  }
  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-3">
        {/* การ์ดแสดงเฉพาะโหมด grid ซึ่งเป็นรายการสะสม (grid.items) */}
        {items.map((item, i) => (
          <HistoryCard
            key={item.job_id}
            item={item}
            rowNo={rowNumber(undefined, i)}
          />
        ))}
      </div>

      {/* Sentinel for infinite scroll — also visible as fallback area
          (when content fits viewport, sentinel stays visible but observer
          won't re-trigger; user scroll past it to load more) */}
      {hasMore && (
        <div
          ref={sentinelRef}
          className="flex items-center justify-center py-6"
        >
          {isLoadingMore ? (
            <div className="text-muted-foreground inline-flex items-center gap-2 text-xs">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              <span>{t("loadingMore")}</span>
            </div>
          ) : (
            <span className="text-muted-foreground/60 text-micro">
              {t("scrollToLoadMore")}
            </span>
          )}
        </div>
      )}
    </>
  );
}
