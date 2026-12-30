"use no memo";

import { useCallback, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import {
  type ColumnDef,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Copy, Loader2 } from "lucide-react";
import {
  DataGrid,
  DataGridContainer,
  DataGridScrollArea,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { DataGridRowActions } from "@/components/ui/data-grid/data-grid-row-actions";
import { indexColumn } from "@/components/ui/data-grid/columns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CellAction } from "@/components/ui/cell-action";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { ListPageShell } from "@/components/share/list-page-shell";
import { DocumentListActions } from "@/components/share/document-list-actions";
import { ListLoadMore } from "@/components/share/list-load-more";
import { ListToolbar } from "@/components/list-filter/list-toolbar";
import { SaveViewDialog } from "@/components/list-filter/save-view-dialog";
import { MultiSelectFilter } from "@/components/ui/multi-select-filter";
import { LIST_PAGE_KEYS } from "@/constant/list-page-keys";
import { useListFilters } from "@/hooks/use-list-filters";
import type { FilterFieldDef } from "@/types/list-filter";
import type { DimensionRef } from "@/types/gl-dimension";
import { PERMISSIONS } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import { useErrorToast } from "@/hooks/use-error-toast";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import {
  type BudgetGroup,
  groupBudgetLines,
  groupDelta,
} from "./budget-groups";
import { type Budget, type BudgetDetail } from "@/types/gl-budget";
import {
  useBudget,
  useBudgetsOfYear,
  useCopyBudget,
  useUpdateBudget,
} from "@/hooks/use-gl-budget";
import { type GroupLabeled, useBudgetLabels } from "./use-budget-labels";
import { usePreviousYearGroups } from "./use-previous-year-groups";

const BASE_PATH = "/general-ledger/budget";
/** จำนวนแถวที่เรนเดอร์ต่อรอบ — ตารางยาวเรนเดอร์ทีเดียวแล้วเลื่อนหน่วง */
const PAGE_SIZE = 50;
/** ค่าตัวกรองของบรรทัดที่ไม่มี cost center */
const NO_COST_CENTER = "__none__";

/**
 * ค่าตัวเลือกของ dimension หนึ่งค่า — encode ส่วนค่าเพื่อไม่ให้ `,` ในค่าข้อความอิสระ
 * ไปชนตัวคั่น CSV ของตัวกรองหลายค่า
 */
const dimensionOptionValue = (d: DimensionRef) =>
  `${d.dimension_id}=${encodeURIComponent(String(d.dimension_value_id ?? d.value ?? ""))}`;

const csvSet = (v: string | undefined) =>
  v ? new Set(v.split(",").filter(Boolean)) : null;

/**
 * หน้ารายการบรรทัดงบ (แบบ Carmen4) — เลือกปี + revision แล้วแถว = บรรทัด
 * (cost center × บัญชี × dimension) คลิกแถวเปิดฟอร์มเต็มหน้าทีละบรรทัด
 */
export default function BudgetList() {
  const [params, setParams] = useSearchParams();
  const [yearDraft, setYearDraft] = useState<string | null>(null);

  const yearParam = Number(params.get("year"));
  const year =
    Number.isInteger(yearParam) && yearParam > 0
      ? yearParam
      : new Date().getFullYear();
  // 0 = งบประจำปี ใช้ได้ — ไม่มี param ต้องเป็น null ไม่ใช่ Number(null) = 0
  const revRaw = params.get("rev");
  const revParam = revRaw !== null && revRaw !== "" ? Number(revRaw) : null;

  const list = useBudgetsOfYear(year);
  const budgets = useMemo(
    () => [...(list.data?.data ?? [])].sort((a, b) => a.revision - b.revision),
    [list.data],
  );
  // ค่าตั้งต้น = งบประจำปี (Annual = revision 0) ไม่มีก็ revision ต่ำสุดที่มี
  // (budgets เรียง revision จากน้อยไปมากแล้ว)
  const selected =
    budgets.find((b) => b.revision === revParam) ??
    budgets.find((b) => b.revision === 0) ??
    budgets[0];

  const detail = useBudget(selected?.id);

  const setSelection = (nextYear: number, rev?: number) => {
    const sp = new URLSearchParams({ year: String(nextYear) });
    if (rev != null) sp.set("rev", String(rev));
    setParams(sp, { replace: true });
  };

  const commitYear = () => {
    const v = Number(yearDraft);
    if (yearDraft !== null && Number.isInteger(v) && v >= 1000 && v <= 9999) {
      if (v !== year) setSelection(v);
    }
    setYearDraft(null);
  };

  if (list.error) {
    return <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  }

  return (
    <BudgetListBody
      year={year}
      yearDraft={yearDraft}
      onYearDraft={setYearDraft}
      onCommitYear={commitYear}
      budgets={budgets}
      selectedId={selected?.id}
      isLoading={list.isLoading}
      detail={detail.data}
      detailLoading={Boolean(selected) && detail.isLoading}
      detailError={detail.error}
      onRetryDetail={() => detail.refetch()}
    />
  );
}

interface BodyProps {
  readonly year: number;
  readonly yearDraft: string | null;
  readonly onYearDraft: (v: string | null) => void;
  readonly onCommitYear: () => void;
  readonly budgets: Budget[];
  readonly selectedId: string | undefined;
  readonly isLoading: boolean;
  readonly detail: BudgetDetail | undefined;
  readonly detailLoading: boolean;
  readonly detailError: unknown;
  readonly onRetryDetail: () => void;
}

function BudgetListBody({
  year,
  yearDraft,
  onYearDraft,
  onCommitYear,
  budgets,
  selectedId,
  isLoading,
  detail,
  detailLoading,
  detailError,
  onRetryDetail,
}: BodyProps) {
  const t = useTranslations("accounting.glBudget");
  const tc = useTranslations("common");
  const navigate = useNavigate();
  const errorToast = useErrorToast();
  const formatAmount = useAmountFormatter();
  const { can, canWrite } = useCan();
  const perms = PERMISSIONS.accounting.gl_budget;
  const { labelGroups, dimensionLabel } = useBudgetLabels();
  const prev = usePreviousYearGroups(year);

  const update = useUpdateBudget();
  const copy = useCopyBudget();
  // คัดลอกทั้งปี = Annual ปีนี้ → ชุดใหม่ของปีถัดไป · backend ตั้งเลขชุดใหม่เป็น max+1
  // จึงยอมเฉพาะปีถัดไปที่ยังไม่มีชุดเลย ชุดที่ได้จะเป็น Annual (revision 0) ไม่ซ้อนกับของเดิม
  const nextYearSets = useBudgetsOfYear(year + 1);
  const annual = budgets.find((b) => b.revision === 0);
  const nextYearEmpty = nextYearSets.data?.data.length === 0;
  const canCopyYear = Boolean(annual) && canWrite && can(perms.create);
  const [copyOpen, setCopyOpen] = useState(false);
  const [removing, setRemoving] = useState<BudgetGroup | null>(null);
  const [search, setSearch] = useState("");
  const [saveViewOpen, setSaveViewOpen] = useState(false);

  const selected = budgets.find((b) => b.id === selectedId);
  const canEditLines = Boolean(selected) && canWrite && can(perms.update);
  // Add: ทุกสถานะ — ปีที่ยังไม่มีชุดสร้างตอน Save
  const canAdd = canWrite && can(perms.create);

  const rows = useMemo<GroupLabeled[]>(
    () => (detail ? labelGroups(groupBudgetLines(detail.lines)) : []),
    [detail, labelGroups],
  );

  // ตัวเลือกของตัวกรองมาจากบรรทัดของชุดที่เปิดอยู่ — โหลดมาครบแล้ว กรองฝั่ง FE
  // (ไม่มี endpoint กรองบรรทัดงบ) จึงโชว์เฉพาะค่าที่มีอยู่จริงในชุดนี้
  const filterFields = useMemo<FilterFieldDef[]>(() => {
    const costCenters = new Map<string, string>();
    const accounts = new Map<string, string>();
    const dims = new Map<string, string>();
    for (const r of rows) {
      costCenters.set(
        r.group.cost_center_id ?? NO_COST_CENTER,
        r.costCenter || "—",
      );
      accounts.set(r.group.chart_of_accounts_id, r.account);
      for (const d of r.group.dimensions) {
        dims.set(dimensionOptionValue(d), dimensionLabel(d));
      }
    }
    const toOptions = (m: Map<string, string>) =>
      [...m]
        .map(([value, label]) => ({ value, label }))
        .sort((a, b) => a.label.localeCompare(b.label));
    const field = (
      key: string,
      labelKey: string,
      m: Map<string, string>,
    ): FilterFieldDef => {
      const options = toOptions(m);
      return {
        key,
        control: "custom",
        labelKey,
        section: "listView.sectionDocument",
        valueText: (v) => {
          const labels = v
            .split(",")
            .map((x) => m.get(x))
            .filter(Boolean);
          if (labels.length === 0) return "";
          return (
            labels[0] + (labels.length > 1 ? ` +${labels.length - 1}` : "")
          );
        },
        render: (value, onChange) => (
          <MultiSelectFilter
            value={value}
            onChange={onChange}
            options={options}
            searchable
            className="w-full"
          />
        ),
      };
    };
    return [
      field("cost_center", "accounting.glBudget.costCenter", costCenters),
      field("account", "accounting.glBudget.account", accounts),
      field("dimension", "accounting.glBudget.dimensions", dims),
    ];
  }, [rows, dimensionLabel]);

  const lf = useListFilters({
    pageKey: LIST_PAGE_KEYS.GL_BUDGET,
    fields: filterFields,
  });

  const filteredRows = useMemo(() => {
    const cc = csvSet(lf.values.cost_center);
    const acc = csvSet(lf.values.account);
    const dim = csvSet(lf.values.dimension);
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (cc && !cc.has(r.group.cost_center_id ?? NO_COST_CENTER)) return false;
      if (acc && !acc.has(r.group.chart_of_accounts_id)) return false;
      if (
        dim &&
        !r.group.dimensions.some((d) => dim.has(dimensionOptionValue(d)))
      ) {
        return false;
      }
      if (!q) return true;
      const text = [
        r.costCenter,
        r.account,
        ...r.group.dimensions.map(dimensionLabel),
      ]
        .join(" ")
        .toLowerCase();
      return text.includes(q);
    });
  }, [
    rows,
    search,
    lf.values.cost_center,
    lf.values.account,
    lf.values.dimension,
    dimensionLabel,
  ]);
  const isFiltered = filteredRows.length !== rows.length;

  // แสดงทีละช่วงจากแถวที่โหลดครบแล้ว — รีเซ็ตตอนเปลี่ยนชุด (ปี/revision) หรือ
  // เปลี่ยนเงื่อนไขกรอง · ลบ/แก้บรรทัดไม่รีเซ็ต ตารางจะได้ไม่เด้งกลับบนสุด
  const resetKey = [
    selectedId,
    search,
    lf.values.cost_center,
    lf.values.account,
    lf.values.dimension,
  ].join("\u0000");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [visibleFor, setVisibleFor] = useState(resetKey);
  if (visibleFor !== resetKey) {
    setVisibleFor(resetKey);
    setVisible(PAGE_SIZE);
  }
  const visibleRows = useMemo(
    () => filteredRows.slice(0, visible),
    [filteredRows, visible],
  );

  const selectedRev = selected?.revision;
  const lineUrl = useCallback(
    (group: BudgetGroup) => {
      const sp = new URLSearchParams({ key: group.key, year: String(year) });
      if (selectedRev != null) sp.set("rev", String(selectedRev));
      return `${BASE_PATH}/${selectedId}/line?${sp.toString()}`;
    },
    [year, selectedRev, selectedId],
  );

  const addLine = () => {
    const sp = new URLSearchParams({ year: String(year) });
    if (selected) sp.set("budget", selected.id);
    navigate(`${BASE_PATH}/new?${sp.toString()}`);
  };

  const confirmCopyYear = () => {
    if (!annual) return;
    copy.mutate(
      { id: annual.id, target: "next_year", name: `Budget ${year + 1}` },
      {
        onSuccess: () => {
          setCopyOpen(false);
          toast.success(t("copiedToYear", { year: year + 1 }));
          navigate(`${BASE_PATH}?year=${year + 1}`);
        },
        onError: (err) => {
          setCopyOpen(false);
          errorToast(err);
        },
      },
    );
  };

  const confirmRemoveLine = () => {
    if (!removing || !detail) return;
    const group = removing;
    // ตัวระบุเปลี่ยน + ยอดศูนย์ทั้งหมด = remove ทุกแถวของบรรทัด ไม่ add อะไรเลย
    const details = groupDelta(
      group,
      {
        cost_center_id: group.cost_center_id,
        chart_of_accounts_id: group.chart_of_accounts_id,
        dimensions: group.dimensions,
        amounts: Array<number>(12).fill(0),
      },
      true,
    );
    update.mutate(
      { id: detail.id, doc_version: detail.doc_version, details },
      {
        onSuccess: () => {
          toast.success(t("groupRemoved"));
          setRemoving(null);
        },
        // งวดปิด (GL_BUDGET_PERIOD_CLOSED) ฯลฯ แสดงผ่าน error catalog
        onError: (err) => {
          setRemoving(null);
          errorToast(err);
        },
      },
    );
  };

  const columns = useMemo<ColumnDef<GroupLabeled>[]>(
    () => [
      indexColumn<GroupLabeled>(),
      {
        id: "cost_center",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={t("costCenter")} />
        ),
        cell: ({ row }) => (
          <CellAction
            className="block max-w-full truncate"
            onClick={() => navigate(lineUrl(row.original.group))}
          >
            {row.original.costCenter || "—"}
          </CellAction>
        ),
        size: 240,
        enableSorting: false,
        meta: { headerTitle: t("costCenter") },
      },
      {
        id: "account",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={t("account")} />
        ),
        cell: ({ row }) => (
          <span className="block truncate" title={row.original.account}>
            {row.original.account}
          </span>
        ),
        size: 260,
        enableSorting: false,
        meta: { headerTitle: t("account") },
      },
      {
        id: "dimensions",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={t("dimensions")} />
        ),
        cell: ({ row }) => {
          const dims = row.original.group.dimensions;
          if (dims.length === 0) {
            return <span className="text-muted-foreground">—</span>;
          }
          return (
            <div className="flex flex-wrap gap-1">
              {dims.map((d) => (
                <Badge
                  key={d.dimension_id}
                  variant="outline"
                  size="sm"
                  className="max-w-48 truncate"
                >
                  {dimensionLabel(d)}
                </Badge>
              ))}
            </div>
          );
        },
        size: 260,
        enableSorting: false,
        meta: { headerTitle: t("dimensions") },
      },
      {
        id: "previous",
        header: ({ column }) => (
          <DataGridColumnHeader
            column={column}
            title={t("previousYear")}
            className="justify-end"
          />
        ),
        cell: ({ row }) => {
          const p = prev.byKey.get(row.original.group.key);
          return (
            <span className="text-muted-foreground block text-right whitespace-nowrap tabular-nums">
              {p ? formatAmount(p.total) : "—"}
            </span>
          );
        },
        size: 150,
        enableSorting: false,
        meta: { headerTitle: t("previousYear"), cellClassName: "text-right" },
      },
      {
        id: "current",
        header: ({ column }) => (
          <DataGridColumnHeader
            column={column}
            title={t("thisYear")}
            className="justify-end"
          />
        ),
        cell: ({ row }) => (
          <span className="block text-right font-medium whitespace-nowrap tabular-nums">
            {formatAmount(row.original.group.total)}
          </span>
        ),
        size: 150,
        enableSorting: false,
        meta: { headerTitle: t("thisYear"), cellClassName: "text-right" },
      },
      ...(canEditLines
        ? [
            {
              id: "action",
              header: () => (
                <span className="sr-only">{t("actionsColumn")}</span>
              ),
              size: 60,
              enableSorting: false,
              // แถวคลิกเปิดฟอร์ม — event ของเมนู (รวม portal) bubble ถึงแถว ต้องกันไว้ที่เซลล์
              cell: ({ row }) => (
                <div
                  className="flex justify-end"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  <DataGridRowActions
                    onDelete={() => setRemoving(row.original.group)}
                    deleteLabel={t("removeGroup")}
                  />
                </div>
              ),
              meta: {
                headerTitle: t("actionsColumn"),
                headerClassName: "text-right",
                cellClassName: "text-right",
                skeleton: null,
              },
            } satisfies ColumnDef<GroupLabeled>,
          ]
        : []),
    ],
    [
      t,
      prev.byKey,
      formatAmount,
      canEditLines,
      dimensionLabel,
      navigate,
      lineUrl,
    ],
  );

  const table = useReactTable({
    data: visibleRows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  // ปีบัญชีอยู่แถวเดียวกับช่องค้น/View/Filter (แถบแคบ = ขึ้นบรรทัดแรกเอง)
  const toolbar = (
    <ListToolbar
      search={search}
      onSearch={setSearch}
      lf={lf}
      fields={filterFields}
      onSaveViewClick={() => setSaveViewOpen(true)}
      scope={
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground whitespace-nowrap">
            {t("fiscalYear")}
          </span>
          <Input
            type="number"
            inputMode="numeric"
            className="w-24"
            value={yearDraft ?? String(year)}
            onChange={(e) => onYearDraft(e.target.value)}
            onBlur={onCommitYear}
            onKeyDown={(e) => {
              if (e.key === "Enter") onCommitYear();
            }}
          />
        </label>
      }
    />
  );

  let body: React.ReactNode;
  if (detailError) {
    body = <ErrorState error={detailError} onRetry={onRetryDetail} />;
  } else {
    body = (
      <DataGrid
        table={table}
        recordCount={filteredRows.length}
        isLoading={isLoading || detailLoading}
        emptyMessage={
          !selected
            ? t("noBudgetsInYear", { year })
            : isFiltered
              ? tc("noSearchResult")
              : t("noGroups")
        }
        tableLayout={{ headerSticky: true }}
        onRowClick={(r) => navigate(lineUrl(r.group))}
      >
        <DataGridContainer className="flex flex-col">
          <DataGridScrollArea>
            <DataGridTable />
            {filteredRows.length > 0 && (
              <ListLoadMore
                label={t("loadedOf", {
                  loaded: visibleRows.length,
                  total: filteredRows.length,
                })}
                loaded={visibleRows.length}
                hasMore={visible < filteredRows.length}
                isLoadingMore={false}
                onLoadMore={() => setVisible((v) => v + PAGE_SIZE)}
              />
            )}
          </DataGridScrollArea>
        </DataGridContainer>
      </DataGrid>
    );
  }

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      count={filteredRows.length}
      actions={
        <DocumentListActions
          hideExportPrint
          extraActions={
            canCopyYear && (
              <span
                title={
                  nextYearSets.data && !nextYearEmpty
                    ? t("copyToYearTaken", { year: year + 1 })
                    : undefined
                }
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!nextYearEmpty || copy.isPending}
                  onClick={() => setCopyOpen(true)}
                >
                  {copy.isPending ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <Copy />
                  )}
                  {t("copyToYear", { year: year + 1 })}
                </Button>
              </span>
            )
          }
          onAdd={addLine}
          addLabel={t("addGroup")}
          addDisabled={!canAdd}
        />
      }
      toolbar={toolbar}
    >
      {body}

      <DeleteDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={t("removeGroupTitle")}
        description={t("removeGroupConfirm")}
        isPending={update.isPending}
        onConfirm={confirmRemoveLine}
      />
      <ConfirmDialog
        open={copyOpen}
        onOpenChange={setCopyOpen}
        title={t("copyToYearTitle", { year: year + 1 })}
        description={t("copyToYearDesc", { from: year, to: year + 1 })}
        confirmText={t("copyToYear", { year: year + 1 })}
        confirmIcon={<Copy />}
        isPending={copy.isPending}
        onConfirm={confirmCopyYear}
      />
      <SaveViewDialog
        open={saveViewOpen}
        onOpenChange={setSaveViewOpen}
        canManageBu={lf.view.canManageBu}
        existingNames={lf.view.existingNames}
        onSave={lf.view.saveOrUpdate}
      />
    </ListPageShell>
  );
}
