import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { listReturnState } from "@/hooks/use-list-return";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import {
  DataGrid,
  DataGridContainer,
  DataGridScrollArea,
} from "@/components/ui/data-grid/data-grid";
import { cn } from "@/lib/utils";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { DataGridPagination } from "@/components/ui/data-grid/data-grid-pagination";
import {
  usePriceList,
  useVoidPriceList,
  useExportPriceList,
} from "@/hooks/use-price-list";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { useIsMobile } from "@/hooks/use-mobile";
import { useGridPagination } from "@/hooks/use-grid-pagination";
import { useCurrency } from "@/hooks/use-currency";
import { MultiSelectFilter } from "@/components/ui/multi-select-filter";
import type { PriceList, PriceListStatus } from "@/types/price-list";
import { defineEntitySource } from "@/components/filter/entity-filter-source";
import type { Currency } from "@/types/currency";
import { VoidDialog } from "@/components/share/void-dialog";
import { ErrorState } from "@/components/ui/error-state";
import EmptyComponent from "@/components/empty-component";
import { ListPageShell } from "@/components/share/list-page-shell";
import { listGridMaxH } from "@/components/share/list-grid-max-h";
import { DocumentListActions } from "@/components/share/document-list-actions";
import { useCan } from "@/hooks/use-can";
import { PERMISSIONS } from "@/constant/permissions";
import { dispatchPermissionDenied } from "@/components/permission-denied-dialog";
import { CardSkeletonGrid } from "@/components/loader/card-skeleton";
import { usePriceListTable } from "./use-pl-table";
import PriceListCard from "./pl-card";
import { useListFilters } from "@/hooks/use-list-filters";
import { ListToolbar } from "@/components/list-filter/list-toolbar";
import { SaveViewDialog } from "@/components/list-filter/save-view-dialog";
import { LIST_PAGE_KEYS } from "@/constant/list-page-keys";
import type { FilterFieldDef } from "@/types/list-filter";
import { useExportErrorToast } from "@/hooks/use-export-error-toast";
import { useElementWidth } from "@/hooks/use-element-width";
import { VENDOR_ENTITY } from "@/components/filter/entity-sources";
import { setURLParams, useURL } from "@/hooks/use-url";
import { encodeFilterParam, clauseTokens } from "@/lib/list-filter-encode";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format, subDays } from "date-fns";
import { rowNumber } from "@/lib/row-number";
import {
  productFilterField,
  productFilterParam,
} from "@/components/filter/product-filter-field";

// "current" ไม่ใช่ "active" — คำว่า active เป็นสถานะเอกสารอยู่แล้ว (ใบ DRAFT ก็ยังอยู่ในช่วงราคาได้)
const VALIDITY_TABS = ["current", "expired", "all"] as const;
type Validity = (typeof VALIDITY_TABS)[number];

// เรียงตามงานของแต่ละแท็บ: ใบที่ใกล้หมดขึ้นก่อน (ต้องต่อราคา) / ใบที่เพิ่งหมดขึ้นก่อน
const VALIDITY_DEFAULT_SORT: Record<Validity, string> = {
  current: "effective_to_date:asc",
  expired: "effective_to_date:desc",
  all: "pricelist_no:asc",
};

/**
 * แยกใบตามวันสิ้นสุดเทียบวันนี้ (ปฏิทินเครื่องผู้ใช้ ปลายช่วงนับรวม — นิยามเดียวกับ
 * periodValidity ในคอลัมน์ช่วงวันที่) กรองที่ server เพราะรายการแบ่งหน้า
 * · "ยังมีผล" รวมใบที่ยังไม่ถึงวันเริ่มด้วย — ยังไม่หมดอายุ ฝ่ายจัดซื้อต้องเห็นล่วงหน้า
 * · ขอบล่าง 0001 ไม่ใช่ 1970 — มีใบที่พิมพ์ปีผิด (เช่น 0302) ซึ่งต้องโผล่ในแท็บหมดอายุ
 */
function validityClause(validity: Validity, now: Date): string | undefined {
  if (validity === "current")
    return `effective_to_date|date_range:${format(now, "yyyy-MM-dd")},9999-12-31`;
  if (validity === "expired")
    return `effective_to_date|date_range:0001-01-01,${format(subDays(now, 1), "yyyy-MM-dd")}`;
  return undefined;
}

// สถานะที่ไม่ใช่โมฆะทั้งหมด (enum_pricelist_status ฝั่ง BE มี expired ด้วย)
const NON_VOIDED_STATUSES = [
  "draft",
  "submitted",
  "active",
  "inactive",
  "expired",
];

/**
 * รวม filter ที่ผู้ใช้เลือกกับแท็บแบบ AND — แท็บ "ยังมีผล"/"หมดช่วงแล้ว" ไม่แสดงใบโมฆะ
 * จึงต้องมี clause `status` ของตัวเอง ซึ่งชนคีย์กับสถานะที่ผู้ใช้เลือก (เขียนทับกัน)
 * จึงตัดกันที่ฝั่งนี้: สถานะที่ใช้จริง = ที่ผู้ใช้เลือก ลบ voided (ไม่เลือกเลย = ทุกสถานะ
 * ที่ไม่ใช่ voided) · ผู้ใช้เลือกแต่ voided บนแท็บเหล่านี้ = ไม่มีทางตรง → matchesNothing
 * (ผู้เรียกไม่ยิง request แล้วแสดงสถานะว่าง) · แท็บ "ทั้งหมด" ไม่แตะ status
 */
function buildListFilter(
  fields: readonly FilterFieldDef[],
  values: Record<string, string>,
  validity: Validity,
  now: Date,
): { filter: string | undefined; matchesNothing: boolean } {
  if (validity === "all") {
    return { filter: encodeFilterParam(fields, values), matchesNothing: false };
  }
  const picked = clauseTokens(values.filter ?? "");
  const statuses = picked.length
    ? picked.filter((s) => s !== "voided")
    : NON_VOIDED_STATUSES;
  const rest = encodeFilterParam(fields, { ...values, filter: "" });
  const filter = [
    rest,
    statuses.length ? `status|string:${statuses.join(",")}` : undefined,
    validityClause(validity, now),
  ]
    .filter(Boolean)
    .join(";");
  return { filter: filter || undefined, matchesNothing: statuses.length === 0 };
}

// ค่าที่ URL เก็บคือรหัสสกุล (`currency_code|string:THB,USD`) ไม่ใช่ id — ดึงชื่อตาม `code`
const CURRENCY_ENTITY = defineEntitySource<Currency>({
  fieldKey: "currency_code",
  useListHook: useCurrency,
  getId: (c) => c.code,
  getLabel: (c) => c.code,
  idFilterKey: "code",
});

export default function PriceListComponent() {
  const navigate = useNavigate();
  // ปุ่มเพิ่ม: ไม่มีสิทธิ์สร้าง → จาง + กล่องไม่มีสิทธิ์ ตั้งแต่หน้ารายการ (ไม่พาไปหน้าใหม่ที่ปุ่มสร้างถูกกันอยู่แล้ว)
  const { can } = useCan();
  const createPermission = PERMISSIONS.vendor_management.price_list.create;
  const canCreate = can(createPermission);
  const handleAdd = () => {
    if (!canCreate) return dispatchPermissionDenied(createPermission);
    navigate("/vendor-management/price-list/new", listReturnState());
  };
  const t = useTranslations("vendorManagement.priceList");
  const tc = useTranslations("common");
  const exportErrorToast = useExportErrorToast();
  const ts = useTranslations("status");
  const tfl = useTranslations("field");
  const [voidTarget, setVoidTarget] = useState<PriceList | null>(null);
  const [displayMode, setDisplayMode] = useState<"list" | "grid">("list");
  const [saveViewDialogOpen, setSaveViewDialogOpen] = useState(false);
  const isMobile = useIsMobile();
  const voidPriceList = useVoidPriceList();
  const { exportPriceList, isExporting } = useExportPriceList();
  const [validityParam] = useURL("validity", { defaultValue: "current" });
  const validity: Validity = (VALIDITY_TABS as readonly string[]).includes(
    validityParam,
  )
    ? (validityParam as Validity)
    : "current";
  const { params, search, setSearch, tableConfig } = useDataGridState({
    defaultSort: VALIDITY_DEFAULT_SORT[validity],
  });

  // ป้ายเป็น i18n (ไม่ใช่ createStatusFilterOptions ที่เป็นอังกฤษล้วน) ให้ตรงกับ
  // ป้ายในตาราง — ค่าเป็น clause เต็มต่อตัว MultiSelectFilter join เองเมื่อเลือกหลายตัว
  const statusOptions = useMemo(
    () =>
      (["draft", "submitted", "active", "inactive", "voided"] as const).map(
        (status) => ({
          label: ts(status),
          value: `status|string:${status}`,
        }),
      ),
    [ts],
  );

  const priceListFilterFields = useMemo<FilterFieldDef[]>(
    () => [
      {
        // MultiSelectFilter แทน control: "status" (Select ข้อความเปล่า) เพื่อให้
        // เมนูมีไอคอนสถานะชุดเดียวกับคอลัมน์ในตาราง — ไอคอนมาจากค่าท้าย value
        // (`status|string:draft` → draft) ผ่าน lookupIcon ไม่ต้องประกาศซ้ำ
        // ผลพลอยได้คือเลือกได้หลายสถานะเหมือนรายการเอกสารอื่น (PR/PO)
        key: "filter",
        section: "listView.sectionDocument",
        control: "custom",
        labelKey: "common.status",
        // custom control ไม่มี `options` ให้ chip ไปหา label เอง — ไม่ใส่ตัวนี้
        // chip จะกลายเป็นค่าดิบ ("draft") แทนป้ายภาษาไทย
        valueText: (value) => {
          const selected = new Set(value.split(","));
          const labels = statusOptions
            .filter((o) => selected.has(o.value))
            .map((o) => o.label);
          return labels.length > 1
            ? `${labels[0]} +${labels.length - 1}`
            : labels[0];
        },
        render: (value, onChange) => (
          <MultiSelectFilter
            value={value}
            onChange={onChange}
            options={statusOptions}
            className="w-full"
          />
        ),
      },
      {
        key: "currency",
        control: "entity",
        entity: CURRENCY_ENTITY,
        labelKey: "field.currency",
        section: "listView.sectionDocument",
      },
      productFilterField(),
      {
        // ทะเบียน vendor ใหญ่หลักร้อย KB — control "entity" ยิงรายการเองตอนเปิด
        // popover ทีละหน้า ส่วนชื่อบน chip ดึงเฉพาะ id ที่เลือก (EntityChipValue)
        key: "vendor",
        section: "listView.sectionPeople",
        control: "entity",
        entity: VENDOR_ENTITY,
        labelKey: "field.vendor",
      },
      {
        // กรองที่วันเริ่มมีผล (effective_from_date) — ความหมายเดียวกับคอลัมน์
        // ช่วงวันที่มีผลบน list ที่เรียงด้วยวันเริ่มเช่นกัน
        key: "effective_from",
        control: "date-range",
        labelKey: "field.effectivePeriod",
        fieldKey: "effective_from_date",
        section: "listView.sectionDate",
      },
    ],
    [statusOptions],
  );

  const lf = useListFilters({
    pageKey: LIST_PAGE_KEYS.PRICE_LIST,
    fields: priceListFilterFields,
    defaultSort: VALIDITY_DEFAULT_SORT[validity],
  });

  const { filter, matchesNothing } = buildListFilter(
    priceListFilterFields,
    lf.values,
    validity,
    new Date(),
  );
  const queryParams = { ...params, filter, ...productFilterParam(lf.values) };

  const isGridMode = isMobile || displayMode === "grid";

  const listQuery = usePriceList(queryParams, {
    enabled: !isGridMode && !matchesNothing,
  });

  const grid = useGridPagination<PriceList>({
    useListHook: usePriceList,
    params: queryParams,
    enabled: isGridMode && !matchesNothing,
  });
  // โหมดการ์ดใช้ query ของ grid — อ่าน error จาก query ที่ปิดอยู่จะไม่มีวันเห็นว่าโหลดพลาด
  const { data, isLoading } = listQuery;
  const { error, refetch } = isGridMode ? grid : listQuery;

  const priceLists = isGridMode ? grid.items : (data?.data ?? []);
  const totalRecords = isGridMode
    ? grid.totalRecords
    : (data?.paginate?.total ?? 0);

  const handleExport = async () => {
    // แท็บกรองแล้วไม่เหลือสถานะ (เลือกแต่ voided) — ไม่ยิง export ไม่งั้นได้ทั้งช่วงวันที่
    if (matchesNothing) {
      toast.warning(tc("exportNoData"));
      return;
    }
    try {
      const count = await exportPriceList({
        params: queryParams,
        columns: [
          { header: "No.", value: (r) => r.no, width: 18 },
          { header: tfl("name"), value: (r) => r.name, width: 28 },
          {
            header: tfl("vendor"),
            value: (r) => r.vendor?.name ?? "",
            width: 24,
          },
          {
            header: tfl("effectivePeriod"),
            value: (r) => r.effectivePeriod ?? "",
            width: 28,
          },
          {
            header: tfl("status"),
            value: (r) => ts(r.status as PriceListStatus),
            width: 12,
          },
          {
            header: tfl("description"),
            value: (r) => r.description ?? "",
            width: 40,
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

  // ตารางเลือกคอลัมน์จากความกว้างกล่องของมันเอง (ลบขอบ 1px สองข้างของ DataGridContainer)
  const [setGridBox, gridBoxWidth] = useElementWidth();

  const table = usePriceListTable({
    priceLists,
    totalRecords,
    params,
    tableConfig,
    onEdit: (priceList) =>
      navigate(
        `/vendor-management/price-list/${priceList.id}`,
        listReturnState(),
      ),
    onVoid: setVoidTarget,
    containerWidth: gridBoxWidth == null ? undefined : gridBoxWidth - 2,
    quietExpired: validity === "expired",
  });

  if (error) return <ErrorState error={error} onRetry={() => refetch?.()} />;

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      count={totalRecords}
      actions={
        <DocumentListActions
          onExport={handleExport}
          isExporting={isExporting}
          onAdd={handleAdd}
          addDisabled={!canCreate}
          addLabel={t("add")}
        />
      }
      toolbar={
        <div className="flex flex-col gap-2">
          {/* เลขหน้าค้างไว้อาจไม่มีจริงในอีกแท็บ — กลับหน้า 1 และคืน sort เริ่มต้นของแท็บ */}
          <Tabs
            value={validity}
            onValueChange={(next) =>
              setURLParams({ validity: next, page: "", sort: "" })
            }
          >
            {/* px-0: ให้เส้นใต้แท็บแรกชิดขอบเดียวกับช่องค้นหาด้านล่าง */}
            <TabsList
              variant="line"
              className="px-0"
              aria-label={t("validityAria")}
            >
              <TabsTrigger value="current">{t("validityCurrent")}</TabsTrigger>
              <TabsTrigger value="expired">{t("validityExpired")}</TabsTrigger>
              <TabsTrigger value="all">{t("validityAll")}</TabsTrigger>
            </TabsList>
          </Tabs>
          <ListToolbar
            search={search}
            onSearch={setSearch}
            lf={lf}
            fields={priceListFilterFields}
            onSaveViewClick={() => setSaveViewDialogOpen(true)}
            table={table}
            displayMode={displayMode}
            onDisplayModeChange={setDisplayMode}
          />
        </div>
      }
    >
      {isGridMode && grid.isLoading && <CardSkeletonGrid />}
      {isGridMode && !grid.isLoading && priceLists.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {priceLists.map((item, i) => (
              <PriceListCard
                rowNo={rowNumber(undefined, i)}
                key={item.id}
                item={item}
                onEdit={(pl) =>
                  navigate(
                    `/vendor-management/price-list/${pl.id}`,
                    listReturnState(),
                  )
                }
                onVoid={setVoidTarget}
                quietExpired={validity === "expired"}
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
      {isGridMode && !grid.isLoading && priceLists.length === 0 && (
        <EmptyComponent />
      )}

      {!isGridMode && (
        <div ref={setGridBox}>
          <DataGrid
            table={table}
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

      {/* key ตาม id: mount ใหม่ต่อใบ ช่องเหตุผลจะไม่ค้างค่าจากใบก่อนหน้า */}
      <VoidDialog
        key={voidTarget?.id}
        open={!!voidTarget}
        onOpenChange={(open) => !open && setVoidTarget(null)}
        title={t("voidTitle")}
        description={t("voidConfirm", { name: voidTarget?.name ?? "" })}
        isPending={voidPriceList.isPending}
        onConfirm={(reason) => {
          if (!voidTarget) return;
          voidPriceList.mutate(
            { id: voidTarget.id, reason },
            {
              onSuccess: () => {
                toast.success(t("voidSuccess"));
                setVoidTarget(null);
              },
            },
          );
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
