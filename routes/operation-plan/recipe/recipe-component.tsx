import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { listReturnState } from "@/hooks/use-list-return";
import { useCan } from "@/hooks/use-can";
import { PERMISSIONS } from "@/constant/permissions";
import { useTranslations } from "use-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  DataGrid,
  DataGridContainer,
  DataGridScrollArea,
} from "@/components/ui/data-grid/data-grid";
import { cn } from "@/lib/utils";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { DataGridPagination } from "@/components/ui/data-grid/data-grid-pagination";
import { defineEntitySource } from "@/components/filter/entity-filter-source";
import { useEntitiesByIds } from "@/hooks/use-entities-by-ids";
import type { Cuisine } from "@/types/cuisine";
import type { RecipeCategory } from "@/types/recipe-category";
import { useRecipe, useDeleteRecipe } from "./use-recipe";
import { useCuisine } from "@/hooks/use-cuisine";
import { useRecipeCategory } from "@/hooks/use-recipe-category";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { useIsMobile } from "@/hooks/use-mobile";
import { useGridPagination } from "@/hooks/use-grid-pagination";
import type { Recipe } from "@/types/recipe";
import {
  RECIPE_DIFFICULTY_OPTIONS,
  RECIPE_STATUS_OPTIONS,
} from "@/constant/recipe";
import { recipeStatusKey } from "./recipe-list-cells";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { ListResultStatus } from "@/components/share/list-result-status";
import { ErrorState } from "@/components/ui/error-state";
import EmptyComponent from "@/components/empty-component";
import { StatusFilter } from "@/components/ui/status-filter";
import { MultiSelectFilter } from "@/components/ui/multi-select-filter";
import { ListPageShell } from "@/components/share/list-page-shell";
import { listGridMaxH } from "@/components/share/list-grid-max-h";
import { DocumentListActions } from "@/components/share/document-list-actions";
import { dispatchPermissionDenied } from "@/components/permission-denied-dialog";
import { useRecipeTable } from "./use-recipe-table";
import { useElementWidth } from "@/hooks/use-element-width";
import RecipeCard, {
  RECIPE_CARD_GRID,
  RecipeCardSkeletonGrid,
} from "./recipe-card";
import { useListFilters } from "@/hooks/use-list-filters";
import { ListToolbar } from "@/components/list-filter/list-toolbar";
import { SaveViewDialog } from "@/components/list-filter/save-view-dialog";
import { LIST_PAGE_KEYS } from "@/constant/list-page-keys";
import type { FilterFieldDef } from "@/types/list-filter";
import { rowNumber } from "@/lib/row-number";

const CUISINE_ENTITY = defineEntitySource<Cuisine>({
  fieldKey: "cuisine_id",
  useListHook: useCuisine,
  getLabel: (c) => c.name,
});
const RECIPE_CATEGORY_ENTITY = defineEntitySource<RecipeCategory>({
  fieldKey: "category_id",
  useListHook: useRecipeCategory,
  getLabel: (c) => c.name,
});

export default function RecipeComponent() {
  const t = useTranslations("operationPlan.recipe");
  const tfl = useTranslations("field");
  const ts = useTranslations("status");
  const tt = useTranslations("toast");
  const navigate = useNavigate();
  const { can, canWrite } = useCan();
  const canEditRecipe =
    canWrite && can(PERMISSIONS.operation_plan.recipe.update);
  const [deleteTarget, setDeleteTarget] = useState<Recipe | null>(null);
  const [displayMode, setDisplayMode] = useState<"list" | "grid">("list");
  const [saveViewDialogOpen, setSaveViewDialogOpen] = useState(false);
  const isMobile = useIsMobile();
  const deleteRecipe = useDeleteRecipe();
  const { params, search, setSearch, tableConfig } = useDataGridState();

  const isGridMode = isMobile || displayMode === "grid";
  const difficultyFilterOptions = useMemo(
    () =>
      RECIPE_DIFFICULTY_OPTIONS.map((o) => ({
        label: o.label,
        value: `difficulty|string:${o.value}`,
      })),
    [],
  );

  const lifecycleFilterOptions = useMemo(
    () =>
      RECIPE_STATUS_OPTIONS.map((o) => ({
        label: ts(recipeStatusKey(o.value)),
        value: `status|string:${o.value}`,
      })),
    [ts],
  );

  const STATUS_OPTIONS = useMemo(
    () => [
      { label: ts("active"), value: "is_active|bool:true" },
      { label: ts("inactive"), value: "is_active|bool:false" },
    ],
    [ts],
  );

  // difficulty/status เป็น label literal จึงห่อ custom · cuisine/category เป็น
  // control "entity" (ค้นที่ server, chip ขึ้นชื่อ)
  const recipeFilterFields = useMemo<FilterFieldDef[]>(
    () => [
      {
        key: "filter",
        control: "custom",
        labelKey: "common.status",
        render: (value, onChange) => (
          <StatusFilter
            value={value}
            onChange={onChange}
            options={STATUS_OPTIONS}
            className="w-full"
          />
        ),
      },
      {
        key: "lifecycle",
        control: "custom",
        labelKey: "operationPlan.recipe.lifecycle",
        render: (value, onChange) => (
          <MultiSelectFilter
            value={value}
            onChange={onChange}
            placeholder={t("lifecycle")}
            options={lifecycleFilterOptions}
            className="w-full"
          />
        ),
      },
      {
        key: "difficulty",
        control: "custom",
        labelKey: "field.difficulty",
        render: (value, onChange) => (
          <MultiSelectFilter
            value={value}
            onChange={onChange}
            placeholder={tfl("difficulty")}
            options={difficultyFilterOptions}
            className="w-full"
          />
        ),
      },
      {
        key: "cuisine",
        control: "entity",
        entity: CUISINE_ENTITY,
        labelKey: "field.cuisine",
        section: "listView.sectionCategory",
      },
      {
        key: "category",
        control: "entity",
        entity: RECIPE_CATEGORY_ENTITY,
        labelKey: "field.category",
        section: "listView.sectionCategory",
      },
    ],
    [STATUS_OPTIONS, difficultyFilterOptions, lifecycleFilterOptions, t, tfl],
  );

  const lf = useListFilters({
    pageKey: LIST_PAGE_KEYS.RECIPE,
    fields: recipeFilterFields,
  });

  const combinedParams = { ...params, filter: lf.filterParam };

  const listQuery = useRecipe(combinedParams, {
    enabled: !isGridMode,
    keepPrevious: true,
  });
  const { data, error, refetch, isPlaceholderData } = listQuery;

  const grid = useGridPagination<Recipe>({
    useListHook: useRecipe,
    params: combinedParams,
    enabled: isGridMode,
  });

  const recipes = isGridMode ? grid.items : (data?.data ?? []);
  const totalRecords = isGridMode
    ? grid.totalRecords
    : (data?.paginate?.total ?? 0);
  // ผลเดิมว่างแล้วกำลังโหลดชุดใหม่ — โชว์ skeleton ไม่ใช่ข้อความว่างของเงื่อนไขเก่า
  const isLoading =
    listQuery.isLoading || (isPlaceholderData && recipes.length === 0);

  // ชื่อ cuisine/หมวดของแถวในหน้านี้เท่านั้น (ดึงตาม id) — ไม่ลากทะเบียนทั้ง BU
  const { items: cuisines } = useEntitiesByIds<Cuisine>({
    useListHook: useCuisine,
    ids: recipes.map((r) => r.cuisine_id),
  });
  const { items: recipeCategories } = useEntitiesByIds<RecipeCategory>({
    useListHook: useRecipeCategory,
    ids: recipes.map((r) => r.category_id),
  });

  // ชื่อ/รหัสในแถวและการ์ดเปิดหน้าแก้ไขก่อน (ผู้ใช้สั่ง 2026-11-16) — หน้าดูสูตร (โหมดทำอาหาร) เข้าจาก
  // ปุ่ม Preview บนหัวฟอร์ม · แก้ไม่ได้ (ไม่มีสิทธิ์/สัญญาหมดอายุ) = เปิดหน้าดูสูตรเหมือนเดิม
  const openRecipe = (recipe: Recipe) =>
    navigate(
      canEditRecipe
        ? `/operation-plan/recipe/${recipe.id}/edit`
        : `/operation-plan/recipe/${recipe.id}`,
      listReturnState(),
    );

  // เลือกคอลัมน์ตามความกว้างกล่องตาราง (ลบเส้นขอบ DataGridContainer ข้างละ 1px)
  const [setGridBox, gridBoxWidth] = useElementWidth();
  const table = useRecipeTable({
    containerWidth: gridBoxWidth == null ? undefined : gridBoxWidth - 2,
    recipes,
    cuisines,
    categories: recipeCategories,
    totalRecords,
    params,
    tableConfig,
    onEdit: openRecipe,
    onDelete: setDeleteTarget,
    // เมนู Edit ของแถว — สิทธิ์เดียวกับปุ่มแก้ในหน้าโหมดทำอาหาร: ไม่มีสิทธิ์หรือสัญญาหมดอายุ = ไม่มีเมนู
    onEditRecipe: canEditRecipe
      ? (recipe) =>
          navigate(
            `/operation-plan/recipe/${recipe.id}/edit`,
            listReturnState(),
          )
      : undefined,
  });

  // โหมดการ์ดใช้ query ของ grid — อ่าน error จาก query ที่ปิดอยู่จะไม่มีวันเห็นว่าโหลดพลาด
  const loadError = isGridMode ? grid.error : error;
  if (loadError)
    return (
      <ErrorState
        error={loadError}
        onRetry={() => (isGridMode ? grid.refetch?.() : refetch())}
      />
    );

  // ไม่มีสิทธิ์สร้าง: ปุ่มจาง + เด้ง dialog แทนการพาไปหน้า /new ที่บันทึกไม่ได้อยู่ดี
  const createPermission = PERMISSIONS.operation_plan.recipe.create;
  const canCreate = can(createPermission);
  const handleAdd = () => {
    if (!canCreate) return dispatchPermissionDenied(createPermission);
    navigate("/operation-plan/recipe/new", listReturnState());
  };

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      count={totalRecords}
      actions={
        <DocumentListActions
          onAdd={handleAdd}
          addDisabled={!canCreate}
          addLabel={t("add")}
          hideExportPrint
        />
      }
      toolbar={
        <ListToolbar
          search={search}
          onSearch={setSearch}
          lf={lf}
          fields={recipeFilterFields}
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
      {isGridMode && grid.isLoading && <RecipeCardSkeletonGrid />}
      {isGridMode && !grid.isLoading && recipes.length > 0 && (
        <>
          <div className={RECIPE_CARD_GRID}>
            {recipes.map((item, i) => (
              <RecipeCard
                rowNo={rowNumber(undefined, i)}
                key={item.id}
                item={item}
                cuisines={cuisines}
                categories={recipeCategories}
                onEdit={openRecipe}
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
      {isGridMode && !grid.isLoading && recipes.length === 0 && (
        <EmptyComponent />
      )}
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
            isLoading={isLoading}
            tableLayout={{ headerSticky: true }}
            emptyMessage={<EmptyComponent />}
          >
            <DataGridContainer
              className={cn(
                "flex flex-col",
                listGridMaxH(lf.activeFilters.length > 0),
              )}
            >
              <DataGridScrollArea>
                <DataGridTable />
              </DataGridScrollArea>
              <DataGridPagination />
            </DataGridContainer>
          </DataGrid>
        </div>
      )}

      <DeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) =>
          !open && !deleteRecipe.isPending && setDeleteTarget(null)
        }
        title={t("deleteTitle")}
        description={t("deleteConfirm", { name: deleteTarget?.name ?? "" })}
        isPending={deleteRecipe.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteRecipe.mutate(deleteTarget.id, {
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
