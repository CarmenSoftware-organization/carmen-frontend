import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { listReturnState } from "@/hooks/use-list-return";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import {
  DataGrid,
  DataGridContainer,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { DataGridPagination } from "@/components/ui/data-grid/data-grid-pagination";
import {
  useProduct,
  useDeleteProduct,
  useExportProduct,
} from "@/hooks/use-product";
import { useCategory } from "@/hooks/use-category";
import { useSubCategory } from "@/hooks/use-sub-category";
import { useItemGroup } from "@/hooks/use-item-group";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { useIsMobile } from "@/hooks/use-mobile";
import { useCan } from "@/hooks/use-can";
import { PERMISSIONS } from "@/constant/permissions";
import { dispatchPermissionDenied } from "@/components/permission-denied-dialog";
import { useGridPagination } from "@/hooks/use-grid-pagination";
import { cn } from "@/lib/utils";
import type { Product, ProductDetail } from "@/types/product";
import { getProductStatusLabel } from "@/constant/product-status";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { ListResultStatus } from "@/components/share/list-result-status";
import { ErrorState } from "@/components/ui/error-state";
import { defineEntitySource } from "@/components/filter/entity-filter-source";
import type {
  CategoryDto,
  ItemGroupDto,
  SubCategoryDto,
} from "@/types/category";
import { ListPageShell } from "@/components/share/list-page-shell";
import { listGridMaxH } from "@/components/share/list-grid-max-h";
import { DocumentListActions } from "@/components/share/document-list-actions";
import { CardSkeletonGrid } from "@/components/loader/card-skeleton";
import { useProductTable } from "./use-product-table";
import EmptyComponent from "@/components/empty-component";
import ProductCard from "./pd-card";
import { useListFilters } from "@/hooks/use-list-filters";
import { ListToolbar } from "@/components/list-filter/list-toolbar";
import { SaveViewDialog } from "@/components/list-filter/save-view-dialog";
import { LIST_PAGE_KEYS } from "@/constant/list-page-keys";
import type { FilterFieldDef } from "@/types/list-filter";
import { useExportErrorToast } from "@/hooks/use-export-error-toast";
import { useElementWidth } from "@/hooks/use-element-width";
import { rowNumber } from "@/lib/row-number";

const CATEGORY_ENTITY = defineEntitySource<CategoryDto>({
  fieldKey: "product_category_id",
  useListHook: useCategory,
  getLabel: (c) => c.name,
});
const SUB_CATEGORY_ENTITY = defineEntitySource<SubCategoryDto>({
  fieldKey: "product_sub_category_id",
  useListHook: useSubCategory,
  getLabel: (c) => c.name,
});
const ITEM_GROUP_ENTITY = defineEntitySource<ItemGroupDto>({
  fieldKey: "product_item_group_id",
  useListHook: useItemGroup,
  getLabel: (c) => c.name,
});

export default function ProductComponent() {
  const t = useTranslations("productManagement.product");
  const tc = useTranslations("common");
  const exportErrorToast = useExportErrorToast();
  const tt = useTranslations("toast");
  const ts = useTranslations("status");
  const tfl = useTranslations("field");
  const navigate = useNavigate();
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [displayMode, setDisplayMode] = useState<"list" | "grid">("list");
  const [saveViewDialogOpen, setSaveViewDialogOpen] = useState(false);
  const isMobile = useIsMobile();
  const { can } = useCan();
  const deleteProduct = useDeleteProduct();
  const { exportProduct, isExporting } = useExportProduct();
  const { params, search, setSearch, tableConfig } = useDataGridState();

  const isGridMode = isMobile || displayMode === "grid";

  // category/sub_category/item_group เป็น 3 filter อิสระต่อกัน (ไม่มี cascade) —
  // control "entity" ค้นที่ server โหลดทีละหน้าตอนเปิด และ chip ดึงชื่อตาม id เอง
  const productFilterFields = useMemo<FilterFieldDef[]>(
    () => [
      {
        key: "filter",
        control: "status",
        labelKey: "common.status",
        options: [
          {
            labelKey: "status.active",
            value: "product_status_type|str:active",
          },
          {
            labelKey: "status.inactive",
            value: "product_status_type|str:inactive",
          },
        ],
      },
      {
        key: "category",
        control: "entity",
        entity: CATEGORY_ENTITY,
        labelKey: "field.category",
        section: "listView.sectionCategory",
      },
      {
        key: "sub_category",
        control: "entity",
        entity: SUB_CATEGORY_ENTITY,
        labelKey: "field.subCategory",
        section: "listView.sectionCategory",
      },
      {
        key: "item_group",
        control: "entity",
        entity: ITEM_GROUP_ENTITY,
        labelKey: "field.itemGroup",
        section: "listView.sectionCategory",
      },
    ],
    [],
  );

  const lf = useListFilters({
    pageKey: LIST_PAGE_KEYS.PRODUCT,
    fields: productFilterFields,
  });

  const combinedParams = { ...params, filter: lf.filterParam };

  const listQuery = useProduct(combinedParams, {
    enabled: !isGridMode,
    keepPrevious: true,
  });
  const { data, error, refetch, isPlaceholderData } = listQuery;

  const grid = useGridPagination<ProductDetail>({
    useListHook: useProduct,
    params: combinedParams,
    enabled: isGridMode,
  });

  const products = isGridMode ? grid.items : (data?.data ?? []);
  const totalRecords = isGridMode
    ? grid.totalRecords
    : (data?.paginate?.total ?? 0);
  // ผลเดิมว่างแล้วกำลังโหลดชุดใหม่ — โชว์ skeleton ไม่ใช่ข้อความว่างของเงื่อนไขเก่า
  const isLoading =
    listQuery.isLoading || (isPlaceholderData && products.length === 0);

  const handleExport = async () => {
    try {
      const count = await exportProduct({
        params: combinedParams,
        columns: [
          { header: tfl("code"), value: (r) => r.code, width: 14 },
          { header: tfl("name"), value: (r) => r.name, width: 32 },
          {
            header: tfl("localName"),
            value: (r) => r.local_name ?? "",
            width: 28,
          },
          {
            header: tfl("unit"),
            value: (r) => r.inventory_unit?.name ?? "",
            width: 12,
          },
          {
            header: tfl("category"),
            value: (r) => r.product_category?.name ?? "",
            width: 18,
          },
          {
            header: tfl("subCategory"),
            value: (r) => r.product_sub_category?.name ?? "",
            width: 18,
          },
          {
            header: tfl("itemGroup"),
            value: (r) => r.product_item_group?.name ?? "",
            width: 18,
          },
          {
            header: tfl("status"),
            value: (r) => getProductStatusLabel(ts, r.product_status_type),
            width: 10,
          },
        ],
      });
      if (count === 0) {
        toast.warning(tc("exportNoData"));
        return;
      }
      toast.success(tc("exportSuccess", { count }));
    } catch (err) {
      exportErrorToast(err);
    }
  };

  const [setGridBox, gridBoxWidth] = useElementWidth();
  const table = useProductTable({
    products,
    totalRecords,
    params,
    tableConfig,
    onEdit: (product) =>
      navigate(`/product-management/product/${product.id}`, listReturnState()),
    onDelete: setDeleteTarget,
    // ลบเส้นขอบ 1px สองข้างของ DataGridContainer
    containerWidth: gridBoxWidth == null ? undefined : gridBoxWidth - 2,
  });

  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;

  // ไม่มีสิทธิ์สร้าง: ปุ่มจาง + เด้ง dialog แทนการพาไปหน้า /new ที่บันทึกไม่ได้อยู่ดี
  const createPermission = PERMISSIONS.product_management.product.create;
  const canCreate = can(createPermission);
  const handleAddItem = () => {
    if (!canCreate) return dispatchPermissionDenied(createPermission);
    navigate("/product-management/product/new", listReturnState());
  };

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      count={totalRecords}
      actions={
        <DocumentListActions
          onExport={handleExport}
          isExporting={isExporting}
          onAdd={handleAddItem}
          addDisabled={!canCreate}
          addLabel={t("add")}
        />
      }
      toolbar={
        <ListToolbar
          search={search}
          onSearch={setSearch}
          lf={lf}
          fields={productFilterFields}
          onSaveViewClick={() => setSaveViewDialogOpen(true)}
          table={table}
          displayMode={displayMode}
          onDisplayModeChange={setDisplayMode}
        />
      }
    >
      <ListResultStatus
        busy={
          isGridMode
            ? grid.isLoading || !!grid.error
            : isLoading || isPlaceholderData
        }
        total={totalRecords}
        filtered={!!search || !!lf.filterParam || lf.activeFilters.length > 0}
      />
      {/* Content */}
      {isGridMode && grid.isLoading && <CardSkeletonGrid />}
      {isGridMode && !grid.isLoading && grid.error && (
        <ErrorState
          message={grid.error.message}
          onRetry={() => grid.refetch?.()}
        />
      )}
      {isGridMode && !grid.isLoading && !grid.error && products.length > 0 && (
        <>
          {/* จำนวนการ์ดต่อแถวตามความกว้างกล่อง (ไม่ใช่ breakpoint ของจอ) — 4K ได้หลายคอลัมน์
              แทนการ์ดสามใบที่กว้างใบละพันกว่าพิกเซล */}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(18rem,100%),1fr))] gap-3">
            {products.map((item, i) => (
              <ProductCard
                rowNo={rowNumber(undefined, i)}
                key={item.id}
                item={item}
                onEdit={(p) =>
                  navigate(
                    `/product-management/product/${p.id}`,
                    listReturnState(),
                  )
                }
                onDelete={setDeleteTarget}
              />
            ))}
          </div>
          {grid.hasMore && (
            <div ref={grid.sentinelRef} className="flex justify-center py-4">
              {grid.isLoadingMore && (
                <Loader2 className="text-muted-foreground size-5 animate-spin" />
              )}
            </div>
          )}
        </>
      )}
      {isGridMode &&
        !grid.isLoading &&
        !grid.error &&
        products.length === 0 && <EmptyComponent />}
      {!isGridMode && (
        <div
          ref={setGridBox}
          aria-busy={isPlaceholderData || undefined}
          className={cn(
            "transition-opacity motion-reduce:transition-none",
            isPlaceholderData && "opacity-60",
          )}
        >
          <DataGrid
            table={table}
            ariaLabel={t("title")}
            recordCount={totalRecords}
            tableLayout={{ headerSticky: true }}
            isLoading={isLoading}
            emptyMessage={<EmptyComponent />}
          >
            <DataGridContainer
              className={cn(
                "flex flex-col",
                listGridMaxH(lf.activeFilters.length > 0),
              )}
            >
              <div className="flex-1 overflow-auto">
                {/* ไม่มีความกว้างขั้นต่ำตายตัว (เดิม min-w-240 = 960px ทำให้ tablet ต้องเลื่อนแนวนอน)
                  — useProductTable เลือกคอลัมน์และขนาดจากความกว้างกล่องนี้ */}
                <DataGridTable />
              </div>
              <DataGridPagination />
            </DataGridContainer>
          </DataGrid>
        </div>
      )}

      <DeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) =>
          !open && !deleteProduct.isPending && setDeleteTarget(null)
        }
        title={t("deleteTitle")}
        description={t("deleteConfirm", { name: deleteTarget?.name ?? "" })}
        isPending={deleteProduct.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteProduct.mutate(deleteTarget.id, {
            onSuccess: () => {
              toast.success(tt("deleteSuccess", { entity: t("entity") }));
              setDeleteTarget(null);
            },
          });
        }}
      />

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
