import { useRef, useState } from "react";
import type { OnChangeFn, RowSelectionState } from "@tanstack/react-table";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import {
  DataGrid,
  DataGridContainer,
  DataGridScrollArea,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { Button } from "@/components/ui/button";
import {
  DOCUMENT_PAGE_SIZE,
  useDocumentInfinite,
  useDocumentSummary,
  useUploadDocument,
  useDeleteDocument,
  useBulkDeleteDocuments,
  useBulkDeleteDryRun,
} from "./use-document";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { useIsMobile } from "@/hooks/use-mobile";
import { CardSkeletonGrid } from "@/components/loader/card-skeleton";
import DocumentCard from "./document-card";
import DocumentStorageBar from "./document-storage-bar";
import { DocumentMeasureButton } from "./document-measure-button";
import DocumentSummarySheet from "./document-summary-sheet";
import type { BulkDeleteDryRunResult, DocumentFile } from "@/types/document";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { ErrorState } from "@/components/ui/error-state";
import EmptyComponent from "@/components/empty-component";
import { cn } from "@/lib/utils";
import { useDocumentTable } from "./use-document-table";
import { Input } from "@/components/ui/input";
import { useListFilters } from "@/hooks/use-list-filters";
import { ListToolbar } from "@/components/list-filter/list-toolbar";
import { SaveViewDialog } from "@/components/list-filter/save-view-dialog";
import { LIST_PAGE_KEYS } from "@/constant/list-page-keys";
import {
  DIRECT_UPLOAD_VALUE,
  DOCUMENT_FILTER_FIELDS,
  documentFiltersToParams,
  documentListParamsToBulkFilter,
} from "./document-filter-fields";
import { DocumentSelectionBar } from "./document-selection-bar";
import { DocumentUsageList } from "./document-usage-list";
import { DocumentBulkDeleteDialog } from "./document-bulk-delete-dialog";
import { useDeleteGate } from "@/hooks/use-delete-gate";
import { ApiError } from "@/lib/api-error";
import { getUserErrorMessage } from "@/lib/error-message";
import { ListPageShell } from "@/components/share/list-page-shell";
import { listGridMaxH } from "@/components/share/list-grid-max-h";
import { DisplayModeToggle } from "@/components/share/display-mode-toggle";
import { DocumentIconGrid } from "./document-icon-grid";
import { DocumentPreviewDialog } from "./document-preview-dialog";
import { DocumentPreviewView } from "./document-preview-view";
import { ListLoadMore } from "@/components/share/list-load-more";
import { useElementWidth } from "@/hooks/use-element-width";
import { useStorageUsage } from "@/hooks/use-storage-usage";
import { useCan } from "@/hooks/use-can";
import { useBuCode } from "@/hooks/use-bu-code";
import { PERMISSIONS } from "@/constant/permissions";
import { rowNumber } from "@/lib/row-number";
import { useWriteGate } from "../shared/use-write-gate";

type DocumentDisplayMode = "list" | "grid" | "preview";
const DOCUMENT_DISPLAY_MODES: readonly DocumentDisplayMode[] = [
  "list",
  "grid",
  "preview",
];

export default function DocumentComponent() {
  "use no memo";
  const listRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentFile | null>(null);
  const deleteDocument = useDeleteDocument();
  const bulkDelete = useBulkDeleteDocuments();
  const dryRun = useBulkDeleteDryRun();
  const [dryRunResult, setDryRunResult] = useState<
    BulkDeleteDryRunResult | undefined
  >();
  const deleteGate = useDeleteGate();
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [bulkError, setBulkError] = useState<string | undefined>();
  // การเลือกผูกกับชุดตัวกรอง: key เปลี่ยน = ชุดผลลัพธ์เปลี่ยน → การเลือกเดิมเลิกใช้ (derive ตอน render
  // ไม่ใช้ effect) sizes เก็บขนาดต่อ token เพื่อให้ยอดรวมถูกแม้เลือกข้ามหน้า
  const [sel, setSel] = useState<{
    key: string;
    sizes: Record<string, number>;
    allMatching: boolean;
  }>({ key: "", sizes: {}, allMatching: false });
  const uploadDocument = useUploadDocument();
  const isMobile = useIsMobile();
  const [saveViewDialogOpen, setSaveViewDialogOpen] = useState(false);
  const [displayMode, setDisplayMode] = useState<DocumentDisplayMode>("list");
  const [openDoc, setOpenDoc] = useState<DocumentFile | null>(null);
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [summarySheetOpen, setSummarySheetOpen] = useState(false);
  // ตารางเลือกชุดคอลัมน์จากความกว้างของกล่องตัวเอง (ลบขอบ 1px สองข้างของ DataGridContainer)
  const [setGridBox, gridBoxWidth] = useElementWidth();
  const { data: summary, isLoading: isSummaryLoading } = useDocumentSummary();
  const hasSummary = !!summary && summary.total_count > 0;
  const { data: usage, isLoading: isUsageLoading } = useStorageUsage();
  const { can } = useCan();
  const uploadGate = useWriteGate("system_admin.document");
  const buCode = useBuCode();
  // กล่องพื้นที่ (โควตา + แจกแจง) ถือว่า "มีของ" ตั้งแต่ตอนโหลด (มี skeleton แสดงอยู่) ไม่ใช่แค่
  // ตอนมีข้อมูลจริง ใช้ค่านี้กับ max-h ของตารางเท่านั้น ส่วน Sheet ยังต้องใช้ hasSummary
  // เพราะต้องการข้อมูลจริง
  const storageSlotVisible =
    hasSummary || isSummaryLoading || isUsageLoading || !!usage?.kinds.length;

  // สลับ BU แล้ว summary หายไปกลางอากาศ (query key เปลี่ยน) ทำให้ Sheet unmount โดยไม่เคยเรียก
  // onOpenChange(false) — ถ้าไม่รีเซ็ตตรงนี้ summarySheetOpen จะค้างเป็น true แล้วพอสลับไป BU
  // ที่มีไฟล์ Sheet จะเด้งเปิดเองโดยไม่มีใครกด · รีเซ็ตระหว่าง render (ไม่ใช่ effect) ตาม pattern
  // "adjusting state when a prop changes" ของ React — มีเงื่อนไขกันวนจึงตั้งค่าได้ครั้งเดียว
  if (!hasSummary && summarySheetOpen) setSummarySheetOpen(false);
  const { params, search, setSearch, tableConfig } = useDataGridState();
  const lf = useListFilters({
    pageKey: LIST_PAGE_KEYS.DOCUMENT,
    fields: DOCUMENT_FILTER_FIELDS,
  });
  // ตัวกรองทั้งหมดส่งให้ server (reference_types / content_kinds / created_before) เพื่อให้
  // จำนวนหน้าและยอดรวมตรงกับแถวที่เห็น — ไม่กรองฝั่ง client อีกแล้ว
  // เรียกทุก render โดยตั้งใจ: lf.values เปลี่ยน reference เมื่อ URL เปลี่ยน, setter ห้ามอยู่ใน deps
  // sort ส่งให้ server (micro-file buildFileSearchOrderBy whitelist คอลัมน์) — ไม่เรียงฝั่ง client
  // เพราะ lazy load มีแค่บางส่วนในมือ เรียงเองจะได้ลำดับที่ผิดเมื่อโหลดเพิ่ม
  const listParams = {
    ...params,
    ...documentFiltersToParams(lf.values),
  };
  // lazy load ทุกมุมมอง (ตาราง/icon/preview และการ์ดบนมือถือ) — ไม่มีแถบเลขหน้าแล้ว
  const {
    data,
    isLoading,
    isFetching,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useDocumentInfinite(listParams);
  const t = useTranslations("systemAdmin.document");
  const tt = useTranslations("toast");
  const terr = useTranslations("errors");

  const documents = data?.pages.flatMap((p) => p.data ?? []) ?? [];
  const firstPage = data?.pages[0]?.paginate;
  const totalRecords = firstPage?.total ?? 0;
  const loadMore = (
    <ListLoadMore
      label={t("loadedOf", { loaded: documents.length, total: totalRecords })}
      loaded={documents.length}
      hasMore={!!hasNextPage}
      isLoadingMore={isFetchingNextPage}
      onLoadMore={() => fetchNextPage()}
    />
  );

  const filterKey = JSON.stringify([
    listParams.search,
    listParams.reference_types,
    listParams.content_kinds,
    listParams.include_unreferenced,
    listParams.created_before,
  ]);
  const selSizes = sel.key === filterKey ? sel.sizes : {};
  const allMatching = sel.key === filterKey && sel.allMatching;
  const selectedTokens = Object.keys(selSizes);
  const selectedSize = Object.values(selSizes).reduce((a, b) => a + b, 0);
  const matchingSize = firstPage?.total_size ?? 0;
  const rowSelection: RowSelectionState = Object.fromEntries(
    selectedTokens.map((k) => [k, true]),
  );

  const onRowSelectionChange: OnChangeFn<RowSelectionState> = (updater) => {
    const next =
      typeof updater === "function" ? updater(rowSelection) : updater;
    const pageSizes = new Map(documents.map((d) => [d.fileToken, d.size]));
    const sizes: Record<string, number> = {};
    for (const id of Object.keys(next)) {
      if (next[id]) sizes[id] = pageSizes.get(id) ?? selSizes[id] ?? 0;
    }
    // ติ๊กออกเองหลังเลือกทั้งหมด = ออกจากโหมดตัวกรอง (จำนวนที่จะลบต้องตรงกับที่เห็น)
    setSel({ key: filterKey, sizes, allMatching: false });
  };
  const clearSelection = () =>
    setSel({ key: filterKey, sizes: {}, allMatching: false });

  const table = useDocumentTable({
    documents,
    totalRecords,
    // ทุกแถวที่โหลดมาอยู่ใน "หน้าเดียว" — เลขลำดับนับต่อเนื่อง ไม่บวก offset ของหน้า
    params: { ...params, page: 1, perpage: Math.max(documents.length, 1) },
    tableConfig,
    onOpen: setOpenDoc,
    onDelete: setDeleteTarget,
    rowSelection,
    onRowSelectionChange,
    containerWidth: gridBoxWidth == null ? undefined : gridBoxWidth - 2,
  });

  const bulkCount = allMatching ? totalRecords : selectedTokens.length;
  const bulkSize = allMatching ? matchingSize : selectedSize;
  const showSelectionBar =
    !isMobile &&
    !deleteGate.deleteDenied &&
    (selectedTokens.length > 0 || allMatching);

  const bulkVariables = () =>
    allMatching
      ? {
          filter: documentListParamsToBulkFilter(listParams),
          expected_count: totalRecords,
        }
      : { file_tokens: selectedTokens };

  // ทั้งสองโหมดใช้ผล dry-run (นับครอบคลุมไฟล์ที่เลือกข้ามหน้าด้วย) — null = lookup ล้มเหลว
  const bulkInUse = dryRunResult?.in_use;
  const bulkPlatformBlocked = dryRunResult?.platform_blocked;

  const openBulkDelete = () => {
    if (dryRun.isPending) return;
    setBulkError(undefined);
    setDryRunResult(undefined);
    // นับก่อนเปิดกล่อง (ทั้งโหมดตัวกรองและเลือกทีละไฟล์) เพื่อบอกว่ากี่ไฟล์ยังถูกใช้/จะถูกข้าม
    dryRun.mutate(bulkVariables(), {
      onSuccess: (r) => {
        setDryRunResult(r);
        setBulkDialogOpen(true);
      },
      // 409/422 ฯลฯ: เปิดกล่องพร้อมข้อความ ให้ผู้ใช้เห็นเหตุผลเดียวกับลบจริง
      onError: (err) => {
        setBulkError(
          err instanceof ApiError
            ? getUserErrorMessage(err, terr)
            : t("bulkDeleteFailed"),
        );
        setBulkDialogOpen(true);
      },
    });
  };

  const confirmBulkDelete = () => {
    // โหมดตัวกรองส่ง expected_count เสมอ (server บังคับ) = จำนวนที่ผู้ใช้เห็นในกล่องตอนกดยืนยัน
    const variables = bulkVariables();
    setBulkError(undefined);
    bulkDelete.mutate(variables, {
      onSuccess: (result) => {
        setBulkDialogOpen(false);
        clearSelection();
        if (result.failed.length === 0) {
          toast.success(t("bulkDeleteSuccess", { count: result.deleted }));
          return;
        }
        const shown = result.failed.slice(0, 5);
        toast.warning(
          t("bulkDeletePartial", {
            deleted: result.deleted,
            failed: result.failed.length,
          }),
          {
            description: (
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {shown.map((f) => (
                  <li key={f.fileToken}>
                    <span className="font-medium">{f.fileName}</span>
                    {" — "}
                    {t.has(`bulkReason.${f.reason}`)
                      ? t(`bulkReason.${f.reason}`)
                      : t("bulkDeleteFailed")}
                  </li>
                ))}
                {result.failed.length > shown.length && (
                  <li>
                    {t("bulkDeleteMore", {
                      count: result.failed.length - shown.length,
                    })}
                  </li>
                )}
              </ul>
            ),
            duration: 15000,
          },
        );
      },
      // 409 (จำนวนเปลี่ยน) / 422 (เกินเพดาน): คงกล่องไว้ + แสดงข้อความ — onSettled ของ hook
      // refetch รายการแล้ว totalRecords จึงเป็นจำนวนใหม่ที่จะถูกส่งเป็น expected_count รอบหน้า
      onError: (err) => {
        setBulkError(
          err instanceof ApiError
            ? getUserErrorMessage(err, terr)
            : t("bulkDeleteFailed"),
        );
      },
    });
  };

  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_SIZE) {
      toast.warning(t("fileSizeLimit"));
      e.target.value = "";
      return;
    }
    uploadDocument.mutate(file, {
      onSuccess: () => toast.success(t("uploadSuccess")),
    });
    e.target.value = "";
  };

  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      count={totalRecords}
      actions={
        <div className="flex w-full items-center gap-2 *:flex-1 sm:w-auto sm:*:flex-initial">
          <Input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
            onChange={handleUpload}
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
          />
          {can(PERMISSIONS.system_admin.view) && (
            // key ตาม BU: สถานะ "เพิ่งวัดไป" (429) เป็นของ BU ที่กด — สลับ BU แล้วปุ่มต้องกลับมากดได้
            <DocumentMeasureButton key={buCode} />
          )}
          <Button
            size="sm"
            // ด่านของหน้าจอ: `POST documents/upload` ใช้ร่วมกับไฟล์แนบของเอกสารบัญชี gateway จึงไม่ผูกสิทธิ์
            // หน้านี้เป็นคลังกลางของ BU — ถือแค่ view ต้องไม่ได้เพิ่มไฟล์เข้าคลัง
            {...uploadGate.fade("create")}
            onClick={() => {
              if (uploadDocument.isPending) return;
              if (uploadGate.pass("create")) fileInputRef.current?.click();
            }}
            // ไม่ใช้ disabled — ปุ่มที่โฟกัสอยู่ถูกปิดแล้วโฟกัสหลุดระหว่างอัปโหลด
            aria-disabled={uploadDocument.isPending || undefined}
          >
            <Upload />
            {uploadDocument.isPending ? t("uploading") : t("upload")}
          </Button>
        </div>
      }
      toolbar={
        <>
          <DocumentStorageBar
            usage={usage}
            isUsageLoading={isUsageLoading}
            summary={summary}
            isSummaryLoading={isSummaryLoading}
            onViewAll={() => setSummarySheetOpen(true)}
          />

          <ListToolbar
            search={search}
            onSearch={setSearch}
            lf={lf}
            fields={DOCUMENT_FILTER_FIELDS}
            onSaveViewClick={() => setSaveViewDialogOpen(true)}
            trailing={
              !isMobile && (
                <DisplayModeToggle
                  value={displayMode}
                  onChange={setDisplayMode}
                  modes={DOCUMENT_DISPLAY_MODES}
                />
              )
            }
          />

          {showSelectionBar && (
            <DocumentSelectionBar
              selectedCount={selectedTokens.length}
              selectedSize={selectedSize}
              matchingCount={totalRecords}
              matchingSize={matchingSize}
              allMatching={allMatching}
              onSelectAllMatching={() =>
                setSel({ key: filterKey, sizes: selSizes, allMatching: true })
              }
              onClear={() => {
                // แถบนี้หายไปหลังล้าง — โฟกัสกลับไปที่ช่องติ๊กแรกของรายการ
                listRef.current
                  ?.querySelector<HTMLElement>(
                    '[role="checkbox"]:not(:disabled)',
                  )
                  ?.focus({ preventScroll: true });
                clearSelection();
              }}
              onDelete={openBulkDelete}
              deleteDisabled={deleteGate.writeDisabled}
              isChecking={dryRun.isPending}
              deleteDisabledTitle={deleteGate.writeDisabledTitle}
            />
          )}
        </>
      }
    >
      {/* ค้นหา/กรองแล้วไม่มีอะไรย้ายโฟกัส — บอก screen reader ว่าเหลือกี่ไฟล์ */}
      <p role="status" className="sr-only">
        {!isLoading && (search || lf.activeFilters.length > 0)
          ? t("resultCount", { count: totalRecords })
          : ""}
      </p>
      <div ref={listRef}>
        {isMobile ? (
          isLoading ? (
            <CardSkeletonGrid />
          ) : documents.length > 0 ? (
            <>
              <ul aria-label={t("title")} className="grid grid-cols-1 gap-3">
                {documents.map((doc, i) => (
                  <li key={doc.fileToken}>
                    <DocumentCard
                      item={doc}
                      rowNo={rowNumber(undefined, i)}
                      onOpen={setOpenDoc}
                      onDelete={
                        deleteGate.deleteDenied ? undefined : setDeleteTarget
                      }
                    />
                  </li>
                ))}
              </ul>
              {loadMore}
            </>
          ) : (
            <EmptyComponent />
          )
        ) : displayMode === "list" ? (
          <div ref={setGridBox}>
            <DataGrid
              table={table}
              recordCount={totalRecords}
              ariaLabel={t("title")}
              isLoading={isLoading}
              // checkbox: true จำเป็น — DataGridTable ซ่อนคอลัมน์ id "select" ถ้าไม่เปิด (bulk delete ใช้ไม่ได้)
              tableLayout={{ headerSticky: true, checkbox: true }}
              emptyMessage={<EmptyComponent />}
            >
              <DataGridContainer
                className={cn(
                  "flex flex-col",
                  // กล่องพื้นที่สองแถวสูง 78px + ช่องไฟ = ประมาณ 6.75rem (ทั้ง skeleton ตอนโหลดและ
                  // กล่องจริง) เผื่อเต็มสองแถวเสมอแม้เหลือแถวเดียว — สี่เคสตามว่ากล่องมีของ
                  // (storageSlotVisible: กำลังโหลดหรือมีข้อมูลแล้ว) และมี active filter หรือไม่
                  // ใช้ storageSlotVisible ไม่ใช่ hasSummary เพราะถ้ารอข้อมูลจริงก่อนค่อยเผื่อพื้นที่
                  // ตารางจะกระตุกตอน skeleton สลับเป็นกล่องจริง
                  storageSlotVisible
                    ? lf.activeFilters.length > 0
                      ? "max-h-[calc(100vh-19.75rem-3rem)]"
                      : "max-h-[calc(100vh-16.75rem-3rem)]"
                    : listGridMaxH(lf.activeFilters.length > 0),
                )}
              >
                <DataGridScrollArea>
                  <DataGridTable />
                  {documents.length > 0 && loadMore}
                </DataGridScrollArea>
              </DataGridContainer>
            </DataGrid>
          </div>
        ) : documents.length === 0 && !isLoading ? (
          <EmptyComponent />
        ) : (
          <DataGrid
            table={table}
            recordCount={totalRecords}
            isLoading={isLoading}
          >
            <div className="flex flex-col gap-3">
              {displayMode === "grid" ? (
                <DocumentIconGrid
                  table={table}
                  isLoading={isLoading}
                  selectable={!deleteGate.deleteDenied}
                  perpage={DOCUMENT_PAGE_SIZE}
                  onOpen={setOpenDoc}
                />
              ) : (
                <DocumentPreviewView
                  table={table}
                  isLoading={isLoading}
                  selectable={!deleteGate.deleteDenied}
                  activeToken={previewToken}
                  onActiveChange={setPreviewToken}
                  onDelete={setDeleteTarget}
                  deleteDisabled={deleteGate.writeDisabled}
                  deleteDisabledTitle={deleteGate.writeDisabledTitle}
                  footer={loadMore}
                  className={
                    lf.activeFilters.length > 0
                      ? "h-[calc(100vh-19.75rem-3rem)]"
                      : "h-[calc(100vh-16.75rem-3rem)]"
                  }
                />
              )}
              {displayMode === "grid" && loadMore}
            </div>
          </DataGrid>
        )}
      </div>

      <DocumentPreviewDialog
        doc={openDoc}
        onClose={() => setOpenDoc(null)}
        // กล่องยืนยันซ้อนบนไฟล์ที่ดูอยู่ — กดยกเลิกแล้วกลับมาที่ไฟล์เดิม
        onDelete={setDeleteTarget}
        canDelete={!deleteGate.deleteDenied}
        deleteDisabled={deleteGate.writeDisabled}
        deleteDisabledTitle={deleteGate.writeDisabledTitle}
      />

      <DeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) =>
          !open && !deleteDocument.isPending && setDeleteTarget(null)
        }
        title={t("deleteTitle")}
        description={
          <>
            {t("deleteConfirm", { name: deleteTarget?.originalName ?? "" })}
            {!!deleteTarget?.usages?.length && (
              <span className="mt-3 block">
                <span className="text-foreground block font-medium">
                  {t("usedIn")}
                </span>
                <DocumentUsageList usages={deleteTarget.usages} />
                <span className="text-warning-ink mt-2 block">
                  {t("deleteInUseWarning")}
                </span>
              </span>
            )}
          </>
        }
        isPending={deleteDocument.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteDocument.mutate(deleteTarget.fileToken, {
            onSuccess: () => {
              toast.success(tt("deleteSuccess", { entity: t("entity") }));
              setDeleteTarget(null);
              setOpenDoc(null);
            },
          });
        }}
      />

      <DocumentBulkDeleteDialog
        open={bulkDialogOpen}
        onOpenChange={setBulkDialogOpen}
        count={bulkCount}
        size={bulkSize}
        isPending={bulkDelete.isPending}
        confirmDisabled={isFetching}
        error={bulkError}
        inUse={bulkInUse}
        platformBlocked={bulkPlatformBlocked}
        onConfirm={confirmBulkDelete}
      />

      {hasSummary && (
        <DocumentSummarySheet
          open={summarySheetOpen}
          onOpenChange={setSummarySheetOpen}
          summary={summary}
          onSelect={(type) => {
            lf.setValue("module", type ?? DIRECT_UPLOAD_VALUE);
            setSummarySheetOpen(false);
          }}
        />
      )}

      <SaveViewDialog
        open={saveViewDialogOpen}
        onOpenChange={setSaveViewDialogOpen}
        canManageBu={lf.view.canManageBu}
        existingNames={lf.view.existingNames}
        onSave={lf.view.saveOrUpdate}
      />
    </ListPageShell>
  );
}
