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
import {
  CalendarPlus,
  CheckCircle2,
  Copy,
  Loader2,
  Trash2,
} from "lucide-react";
import {
  DataGrid,
  DataGridContainer,
  DataGridScrollArea,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CellAction } from "@/components/ui/cell-action";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusChip } from "@/components/ui/status-chip";
import { ListPageShell } from "@/components/share/list-page-shell";
import { DocumentListActions } from "@/components/share/document-list-actions";
import { ListLoadMore } from "@/components/share/list-load-more";
import { PERMISSIONS } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import { useErrorToast } from "@/hooks/use-error-toast";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import {
  type BudgetGroup,
  groupBudgetLines,
  groupDelta,
} from "./budget-groups";
import {
  type Budget,
  MAX_BUDGET_LIVE_SETS,
  type BudgetCopyTarget,
  budgetChipStatus,
  type BudgetDetail,
} from "./budget-types";
import {
  useActivateBudget,
  useBudget,
  useBudgetsOfYear,
  useCopyBudget,
  useDeleteBudget,
  useUpdateBudget,
} from "./use-budget";
import { type GroupLabeled, useBudgetLabels } from "./use-budget-labels";
import { useRevisionLabel } from "./use-revision-label";
import { usePreviousYearGroups } from "./use-previous-year-groups";

const BASE_PATH = "/general-ledger/budget";
/** จำนวนแถวที่เรนเดอร์ต่อรอบ — ตารางยาวเรนเดอร์ทีเดียวแล้วเลื่อนหน่วง */
const PAGE_SIZE = 50;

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
  // ค่าตั้งต้น = active ถ้ามี ไม่งั้น revision ล่าสุด
  const selected =
    budgets.find((b) => b.revision === revParam) ??
    budgets.find((b) => b.status === "active") ??
    budgets[budgets.length - 1];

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
      onSelect={(rev) => setSelection(year, rev)}
      onSelectAfterCopy={setSelection}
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
  readonly onSelect: (rev: number) => void;
  readonly onSelectAfterCopy: (year: number, rev?: number) => void;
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
  onSelect,
  onSelectAfterCopy,
}: BodyProps) {
  const t = useTranslations("accounting.glBudget");
  const revisionLabel = useRevisionLabel();
  const tt = useTranslations("toast");
  const navigate = useNavigate();
  const errorToast = useErrorToast();
  const formatAmount = useAmountFormatter();
  const { can, canWrite } = useCan();
  const perms = PERMISSIONS.accounting.gl_budget;
  const { labelGroups, dimensionLabel } = useBudgetLabels();
  const prev = usePreviousYearGroups(year);

  const activate = useActivateBudget();
  const copy = useCopyBudget();
  const nextYearList = useBudgetsOfYear(year + 1);
  const remove = useDeleteBudget();
  const update = useUpdateBudget();
  const [confirm, setConfirm] = useState<"activate" | "delete" | null>(null);
  const [removing, setRemoving] = useState<BudgetGroup | null>(null);

  const selected = budgets.find((b) => b.id === selectedId);
  const isDraft = selected?.status === "draft";
  const canActivate = isDraft && canWrite && can(perms.activate);
  const canDeleteBudget = isDraft && canWrite && can(perms.delete);
  const canCopy = Boolean(selected) && canWrite && can(perms.create);
  const canEditLines = Boolean(selected) && canWrite && can(perms.update);
  // Add: ทุกสถานะ — ปีที่ยังไม่มีชุดสร้างตอน Save
  const canAdd = canWrite && can(perms.create);
  const revisionsFull = budgets.length >= MAX_BUDGET_LIVE_SETS;
  const nextYearFull =
    (nextYearList.data?.data.length ?? 0) >= MAX_BUDGET_LIVE_SETS;
  const maxRevision = budgets.reduce((m, b) => Math.max(m, b.revision), -1);

  const rows = useMemo<GroupLabeled[]>(
    () => (detail ? labelGroups(groupBudgetLines(detail.lines)) : []),
    [detail, labelGroups],
  );

  // แสดงทีละช่วงจากแถวที่โหลดครบแล้ว — รีเซ็ตเฉพาะตอนเปลี่ยนชุด (ปี/revision)
  // ลบ/แก้บรรทัดไม่รีเซ็ต ตารางจะได้ไม่เด้งกลับบนสุด
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [visibleFor, setVisibleFor] = useState(selectedId);
  if (visibleFor !== selectedId) {
    setVisibleFor(selectedId);
    setVisible(PAGE_SIZE);
  }
  const visibleRows = useMemo(() => rows.slice(0, visible), [rows, visible]);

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

  const doCopy = (target: BudgetCopyTarget) => {
    if (!selected) return;
    copy.mutate(
      { id: selected.id, target },
      {
        onSuccess: () => {
          toast.success(t("copied"));
          if (target === "next_revision")
            onSelectAfterCopy(year, maxRevision + 1);
          else onSelectAfterCopy(year + 1);
        },
        onError: errorToast,
      },
    );
  };

  const doActivate = () => {
    if (!selected) return;
    activate.mutate(selected.id, {
      onSuccess: () => {
        toast.success(t("activated"));
        setConfirm(null);
      },
      onError: (err) => {
        setConfirm(null);
        errorToast(err);
      },
    });
  };

  const doDelete = () => {
    if (!selected) return;
    remove.mutate(selected.id, {
      onSuccess: () => {
        toast.success(tt("deleteSuccess", { entity: t("entity") }));
        setConfirm(null);
        onSelectAfterCopy(year);
      },
      onError: (err) => {
        setConfirm(null);
        errorToast(err);
      },
    });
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
              id: "actions",
              header: () => (
                <span className="sr-only">{t("actionsColumn")}</span>
              ),
              cell: ({ row }) => (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("removeGroup")}
                    title={t("removeGroup")}
                    onClick={(e) => {
                      // แถวทั้งแถวคลิกเปิดฟอร์ม — กันไม่ให้ปุ่มลบเปิดฟอร์มไปด้วย
                      e.stopPropagation();
                      setRemoving(row.original.group);
                    }}
                  >
                    <Trash2 className="text-destructive" />
                  </Button>
                </div>
              ),
              size: 60,
              enableSorting: false,
              meta: { headerTitle: t("actionsColumn") },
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

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2">
        <span className="text-muted-foreground">{t("fiscalYear")}</span>
        <Input
          type="number"
          inputMode="numeric"
          className="w-28"
          value={yearDraft ?? String(year)}
          onChange={(e) => onYearDraft(e.target.value)}
          onBlur={onCommitYear}
          onKeyDown={(e) => {
            if (e.key === "Enter") onCommitYear();
          }}
        />
      </label>
      {budgets.length > 0 && (
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">{t("revision")}</span>
          <Select
            value={selected ? String(selected.revision) : undefined}
            onValueChange={(v) => onSelect(Number(v))}
          >
            <SelectTrigger className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {budgets.map((b) => (
                <SelectItem key={b.id} value={String(b.revision)}>
                  {revisionLabel(b.revision)} ·{" "}
                  {t(`status.${b.status}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      )}
      {selected && (
        <StatusChip
          status={budgetChipStatus(selected.status)}
          label={t(`status.${selected.status}`)}
        />
      )}
      {canCopy && (
        <>
          <span title={revisionsFull ? t("copyRevisionLimit") : undefined}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={copy.isPending || revisionsFull}
              onClick={() => doCopy("next_revision")}
            >
              {copy.isPending ? <Loader2 className="animate-spin" /> : <Copy />}
              {t("copyNextRevision")}
            </Button>
          </span>
          <span title={nextYearFull ? t("copyNextYearLimit") : undefined}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={copy.isPending || nextYearFull}
              onClick={() => doCopy("next_year")}
            >
              <CalendarPlus />
              {t("copyNextYear")}
            </Button>
          </span>
        </>
      )}
      {canActivate && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={activate.isPending}
          onClick={() => setConfirm("activate")}
        >
          <CheckCircle2 />
          {t("activate")}
        </Button>
      )}
      {canDeleteBudget && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setConfirm("delete")}
        >
          <Trash2 className="text-destructive" />
          {t("delete")}
        </Button>
      )}
    </div>
  );

  let body: React.ReactNode;
  if (detailError) {
    body = <ErrorState error={detailError} onRetry={onRetryDetail} />;
  } else {
    body = (
      <DataGrid
        table={table}
        recordCount={rows.length}
        isLoading={isLoading || detailLoading}
        emptyMessage={selected ? t("noGroups") : t("noBudgetsInYear", { year })}
        tableLayout={{ headerSticky: true }}
        onRowClick={(r) => navigate(lineUrl(r.group))}
      >
        <DataGridContainer className="flex flex-col">
          <DataGridScrollArea>
            <DataGridTable />
            {rows.length > 0 && (
              <ListLoadMore
                label={t("loadedOf", {
                  loaded: visibleRows.length,
                  total: rows.length,
                })}
                loaded={visibleRows.length}
                hasMore={visible < rows.length}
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
      count={rows.length}
      actions={
        <DocumentListActions
          hideExportPrint
          onAdd={addLine}
          addLabel={t("addGroup")}
          addDisabled={!canAdd}
        />
      }
      toolbar={toolbar}
    >
      {body}

      <ConfirmDialog
        open={confirm === "activate"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={t("activateTitle")}
        description={t("activateConfirm", { year })}
        confirmText={t("activate")}
        isPending={activate.isPending}
        onConfirm={doActivate}
      />
      <DeleteDialog
        open={confirm === "delete"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={t("deleteTitle")}
        description={t("deleteConfirm", { name: selected?.name ?? "" })}
        isPending={remove.isPending}
        onConfirm={doDelete}
      />
      <DeleteDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={t("removeGroupTitle")}
        description={t("removeGroupConfirm")}
        isPending={update.isPending}
        onConfirm={confirmRemoveLine}
      />
    </ListPageShell>
  );
}
