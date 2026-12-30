import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CirclePlus,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MultiSelectFilter } from "@/components/ui/multi-select-filter";
import { Skeleton } from "@/components/ui/skeleton";
import SearchInput from "@/components/search-input";
import { PERMISSIONS } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import {
  poolKey,
  rowKey,
  useDocBudget,
  type BudgetDocKind,
  type DocBudget,
  type DocBudgetRow,
  type DocBudgetStatus,
} from "./use-doc-budget";
import { DocBudgetDialog, DocBudgetRemoveDialog } from "./doc-budget-dialog";

// หัวคอลัมน์ตัดบรรทัดได้เหมือน design ("Hard / Commitment") — ตารางจึงพอดีกล่องที่ 1366 โดยไม่ต้องเลื่อน
const TH = "px-3 py-2 text-xs font-medium align-middle";
const TD = "px-3 py-2.5 text-sm align-middle";
const GL_BUDGET_PATH = "/general-ledger/budget";
const STATUSES: readonly DocBudgetStatus[] = [
  "over",
  "within",
  "no_budget",
  "unmapped",
];

const STATUS_VARIANT: Record<
  DocBudgetStatus,
  "destructive" | "success-light" | "invert-light" | "warning-light"
> = {
  over: "destructive",
  within: "success-light",
  no_budget: "invert-light",
  unmapped: "warning-light",
};

type SortKey =
  | "location"
  | "category"
  | "total_budget"
  | "hard"
  | "available"
  | "current_amount"
  | "status";
interface Sort {
  readonly key: SortKey;
  readonly desc: boolean;
}

/**
 * ข้อความที่พูดถึงตัวเอกสาร (หัวคอลัมน์ยอดของใบนี้, สรุป, ข้อความว่าง) — PR ใช้ key เดิม,
 * PO / GRN มีชุดของตัวเองใต้ `po.` / `grn.` ส่วนข้อความอื่นใช้ร่วมกัน
 */
const DOC_TEXT_PREFIX: Record<BudgetDocKind, string> = {
  purchase_request: "",
  purchase_order: "po.",
  good_received_note: "grn.",
};

type DocTextKey =
  | "subtitle"
  | "currentPr"
  | "noGlYear"
  | "empty"
  | "summaryLabel"
  | "totalRequest"
  | "remaining"
  | "unbudgetedNote";

type DocText = (key: DocTextKey, values?: Record<string, string>) => string;

function useDocText(kind: BudgetDocKind): DocText {
  const t = useTranslations("procurement.purchaseRequest.budget");
  return (key, values) => t(`${DOC_TEXT_PREFIX[kind]}${key}`, values);
}

function StatusBadge({ status }: { readonly status: DocBudgetStatus }) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  return (
    <Badge variant={STATUS_VARIANT[status]} size="lg">
      {t(`status.${status}`)}
    </Badge>
  );
}

function Money({ value }: { readonly value: number | null }) {
  const format = useAmountFormatter();
  return <>{value === null ? "—" : format(value)}</>;
}

const locationText = (row: DocBudgetRow): string => row.location_name ?? "";

/**
 * Budget Category = บัญชี GL + cost center ที่ location × สินค้านั้นลงบัญชี บรรทัดเดียว:
 * "รหัสบัญชี ชื่อบัญชี · cost center" (ส่วนที่ไม่มีค่าถูกข้าม · หาบัญชีไม่ได้ = ว่าง)
 */
const categoryText = (row: DocBudgetRow): string => {
  const account = [row.account_code, row.account_name]
    .filter(Boolean)
    .join(" ");
  if (!account) return "";
  const costCenter = row.cost_center_code || row.cost_center_name;
  return costCenter ? `${account} · ${costCenter}` : account;
};

function sortValue(row: DocBudgetRow, key: SortKey): string | number | null {
  if (key === "location") return locationText(row).toLowerCase();
  if (key === "category") return categoryText(row).toLowerCase();
  if (key === "status") return STATUSES.indexOf(row.status);
  return row[key];
}

/** เรียงแถวตามคอลัมน์ · ค่าว่าง (ไม่มีงบ) อยู่ท้ายเสมอไม่ว่าทิศไหน */
function sortRows(
  rows: readonly DocBudgetRow[],
  sort: Sort | null,
): readonly DocBudgetRow[] {
  if (!sort) return rows;
  const dir = sort.desc ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = sortValue(a, sort.key);
    const y = sortValue(b, sort.key);
    if (x === y) return 0;
    if (x === null || x === "") return 1;
    if (y === null || y === "") return -1;
    return (x < y ? -1 : 1) * dir;
  });
}

function matches(row: DocBudgetRow, search: string, statuses: string): boolean {
  if (statuses && !statuses.split(",").includes(row.status)) return false;
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return [locationText(row), categoryText(row)].some((v) =>
    v?.toLowerCase().includes(q),
  );
}

function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
  align = "left",
}: {
  readonly label: string;
  readonly sortKey: SortKey;
  readonly sort: Sort | null;
  readonly onSort: (key: SortKey) => void;
  readonly align?: "left" | "right";
}) {
  const active = sort?.key === sortKey;
  let Icon = ArrowUpDown;
  if (active) Icon = sort.desc ? ArrowDown : ArrowUp;
  let ariaSort: "none" | "ascending" | "descending" = "none";
  if (active) ariaSort = sort.desc ? "descending" : "ascending";
  return (
    <th
      className={`${TH} ${align === "right" ? "text-right" : ""}`}
      rowSpan={2}
      aria-sort={ariaSort}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`hover:text-foreground inline-flex items-center gap-1 ${align === "right" ? "text-right" : "text-left"}`}
      >
        {label}
        <Icon
          aria-hidden
          className={`size-3.5 shrink-0 ${active ? "" : "text-muted-foreground"}`}
        />
      </button>
    </th>
  );
}

interface RowActions {
  readonly onEdit: (row: DocBudgetRow) => void;
  readonly onRemove: (row: DocBudgetRow) => void;
}

function BudgetRow({
  row,
  hasActionsColumn,
  actions,
}: {
  readonly row: DocBudgetRow;
  readonly hasActionsColumn: boolean;
  /** ไม่มี = ไม่มีชุดงบ active ให้เขียน: ช่อง Actions ว่าง */
  readonly actions?: RowActions;
}) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  const num = `${TD} text-right whitespace-nowrap tabular-nums`;
  const hasBudget = row.total_budget !== null;
  return (
    <tr className="border-b last:border-b-0">
      <td className={`${TD} font-medium`}>{locationText(row) || "—"}</td>
      <td className={TD}>{categoryText(row) || "—"}</td>
      <td className={`${num} font-medium`}>
        <Money value={row.total_budget} />
      </td>
      <td className={num}>
        <Money value={row.soft_pr} />
      </td>
      <td className={num}>
        <Money value={row.soft_po} />
      </td>
      <td className={num}>
        <Money value={row.hard} />
      </td>
      <td className={`${num} font-medium`}>
        <Money value={row.available} />
      </td>
      <td className={`${num} font-medium`}>
        <Money value={row.current_amount} />
      </td>
      <td className={`${TD} whitespace-nowrap`}>
        <StatusBadge status={row.status} />
      </td>
      {hasActionsColumn && (
        <td className={`${TD} text-center`}>
          {/* แถวที่หาบัญชีไม่ได้ไม่มีก้อนงบให้ตั้ง */}
          {actions && row.chart_of_accounts_id && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label={t("actions")}
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => actions.onEdit(row)}>
                  {hasBudget ? (
                    <Pencil className="size-4" />
                  ) : (
                    <CirclePlus className="size-4" />
                  )}
                  {hasBudget ? t("editBudget") : t("addBudget")}
                </DropdownMenuItem>
                {hasBudget && (
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => actions.onRemove(row)}
                  >
                    <Trash2 className="size-4" />
                    {t("removeBudget")}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </td>
      )}
    </tr>
  );
}

function SummaryFigure({
  label,
  value,
}: {
  readonly label: string;
  readonly value: number;
}) {
  return (
    <div>
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className="text-base font-semibold tabular-nums">
        <Money value={value} />
      </div>
    </div>
  );
}

/**
 * แท็บ Budgets ของ PR / PO / GRN (design "Budget Allocation") — งบมาจากชุดงบ GL ที่ active ของปี
 * แถว = Location × Budget Category (ชื่อบัญชี GL ที่ location นั้นลงบัญชี) · ทุกยอดนับในงวด GL ของวันที่เอกสาร
 * Soft = PR ที่ส่งอนุมัติแล้วจนกว่าจะถูกหยิบไปทำ PO + PO ที่ยังไม่รับของ · Hard = AP ที่ posted หักด้วย credit note
 * ยอดของใบนี้ = ทั้งใบ และ backend ไม่นับใบนี้ซ้ำใน Soft / Hard (PO: ไม่อยู่ใน Soft (PO), AP จากการรับของของใบนี้ไม่อยู่ใน Hard ·
 * GRN: AP ของใบนี้ไม่อยู่ใน Hard และก่อน commit จำนวนของใบนี้ถูกหักออกจาก Soft (PO))
 * Add Budget และเมนู ⋯ แก้งบของงวดนั้นได้ในแท็บ (เขียนลง GL Budget) จึงมีเฉพาะผู้ที่แก้ GL Budget ได้ —
 * การเพิ่มบรรทัดลงชุดที่มีอยู่เป็น PATCH ฝั่ง backend จึงใช้สิทธิ์ update ทั้ง Add / Edit / Remove
 */
export function DocBudgetTab({
  kind,
  docId,
}: {
  readonly kind: BudgetDocKind;
  readonly docId: string;
}) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  const { can, canWrite } = useCan();
  const { data, isLoading, isError } = useDocBudget(kind, docId);

  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (isError || !data)
    return <p className="text-destructive py-6 text-sm">{t("loadError")}</p>;
  return (
    <DocBudgetView
      kind={kind}
      data={data}
      glBudgetHref={
        can(PERMISSIONS.accounting.gl_budget.view) ? GL_BUDGET_PATH : undefined
      }
      canEditBudget={canWrite && can(PERMISSIONS.accounting.gl_budget.update)}
    />
  );
}

type Editing =
  | { readonly mode: "add" }
  | { readonly mode: "edit" | "remove"; readonly row: DocBudgetRow };

/** ตัววาดของแท็บ — แยกจากการโหลดข้อมูลและการเช็คสิทธิ์ */
export function DocBudgetView({
  kind,
  data,
  glBudgetHref,
  canEditBudget = false,
}: {
  readonly kind: BudgetDocKind;
  readonly data: DocBudget;
  readonly glBudgetHref?: string;
  readonly canEditBudget?: boolean;
}) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  const td = useDocText(kind);
  const [search, setSearch] = useState("");
  const [statuses, setStatuses] = useState("");
  const [sort, setSort] = useState<Sort | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const rows = useMemo(
    () =>
      sortRows(
        data.rows.filter((r) => matches(r, search, statuses)),
        sort,
      ),
    [data.rows, search, statuses, sort],
  );

  if (data.is_hidden)
    return <p className="text-muted-foreground py-6 text-sm">{t("hidden")}</p>;

  // กดซ้ำคอลัมน์เดิม: น้อย→มาก → มาก→น้อย → เลิกเรียง
  const onSort = (key: SortKey) =>
    setSort((cur) => {
      if (cur?.key !== key) return { key, desc: false };
      return cur.desc ? null : { key, desc: true };
    });
  const head = { sort, onSort };
  const columns = canEditBudget ? 10 : 9;
  // แถวที่ยังไม่มีงบ หนึ่งแถวต่อก้อนงบ — ตัวเลือกของ Add Budget
  const seen = new Set<string>();
  const candidates = data.rows.filter((r) => {
    if (!r.chart_of_accounts_id || r.total_budget !== null) return false;
    if (seen.has(poolKey(r))) return false;
    seen.add(poolKey(r));
    return true;
  });
  // ไม่มีชุดงบ active = ไม่มีที่ให้เขียน
  const hasBudgetSet = data.budget_id !== null && data.period_no !== null;
  const actions: RowActions | undefined =
    canEditBudget && hasBudgetSet
      ? {
          onEdit: (row: DocBudgetRow) => setEditing({ mode: "edit", row }),
          onRemove: (row: DocBudgetRow) => setEditing({ mode: "remove", row }),
        }
      : undefined;

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 className="text-base font-semibold">{t("title")}</h2>
          <p className="text-muted-foreground text-sm">{td("subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            defaultValue={search}
            onSearch={setSearch}
            onInputChange={setSearch}
            placeholder={t("searchPlaceholder")}
            containerClassName="w-full sm:w-64"
          />
          <MultiSelectFilter
            value={statuses}
            onChange={setStatuses}
            placeholder={t("filter")}
            options={STATUSES.map((s) => ({
              value: s,
              label: t(`status.${s}`),
            }))}
          />
          {canEditBudget && (
            <Button
              size="sm"
              disabled={!hasBudgetSet || candidates.length === 0}
              title={
                hasBudgetSet && candidates.length === 0
                  ? t("allRowsBudgeted")
                  : undefined
              }
              onClick={() => setEditing({ mode: "add" })}
            >
              <CirclePlus className="size-4" />
              {t("addBudget")}
            </Button>
          )}
        </div>
      </header>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[54rem] text-left">
          <thead>
            <tr className="border-b">
              <SortHeader label={t("location")} sortKey="location" {...head} />
              <SortHeader
                label={t("budgetCategory")}
                sortKey="category"
                {...head}
              />
              <SortHeader
                label={t("totalBudget")}
                sortKey="total_budget"
                align="right"
                {...head}
              />
              <th
                className={`${TH} pb-0 text-center whitespace-nowrap`}
                colSpan={2}
              >
                {t("softCommitment")}
              </th>
              <SortHeader
                label={t("hardCommitment")}
                sortKey="hard"
                align="right"
                {...head}
              />
              <SortHeader
                label={t("available")}
                sortKey="available"
                align="right"
                {...head}
              />
              <SortHeader
                label={td("currentPr")}
                sortKey="current_amount"
                align="right"
                {...head}
              />
              <SortHeader
                label={t("statusHeader")}
                sortKey="status"
                {...head}
              />
              {canEditBudget && (
                <th className={`${TH} text-center`} rowSpan={2}>
                  {t("actions")}
                </th>
              )}
            </tr>
            <tr className="border-b">
              <th
                className={`${TH} text-muted-foreground pt-0 text-right font-normal whitespace-nowrap`}
              >
                {t("softPr")}
              </th>
              <th
                className={`${TH} text-muted-foreground pt-0 text-right font-normal whitespace-nowrap`}
              >
                {t("softPo")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns}
                  className="text-muted-foreground px-3 py-8 text-center text-sm"
                >
                  {data.rows.length === 0 ? td("empty") : t("noMatch")}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <BudgetRow
                  key={rowKey(row)}
                  row={row}
                  hasActionsColumn={canEditBudget}
                  actions={actions}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 rounded-lg border px-4 py-3">
        <p className="text-muted-foreground text-sm">{td("summaryLabel")}</p>
        <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
          <SummaryFigure
            label={td("totalRequest")}
            value={data.summary.total_request}
          />
          <SummaryFigure
            label={t("totalAvailable")}
            value={data.summary.total_available}
          />
          <SummaryFigure
            label={td("remaining")}
            value={data.summary.remaining}
          />
          <div>
            <div className="text-muted-foreground text-xs">
              {t("statusHeader")}
            </div>
            <StatusBadge status={data.summary.status} />
          </div>
        </div>
      </div>
      <p className="text-muted-foreground text-xs">
        {budgetSource(t, td, data)}
        {data.fiscal_year !== null && !hasBudgetSet && glBudgetHref && (
          <>
            {" "}
            <Link to={glBudgetHref} className="underline">
              {t("openGlBudget")}
            </Link>
          </>
        )}
        {data.summary.unbudgeted_request > 0 && (
          <>
            {" "}
            <UnbudgetedNote
              kind={kind}
              value={data.summary.unbudgeted_request}
            />
          </>
        )}
      </p>

      {canEditBudget && hasBudgetSet && (
        <>
          <DocBudgetDialog
            open={editing?.mode === "add" || editing?.mode === "edit"}
            onOpenChange={(open) => {
              if (!open) setEditing(null);
            }}
            data={data}
            row={editing?.mode === "edit" ? editing.row : null}
            candidates={candidates}
            glBudgetHref={glBudgetHref}
          />
          <DocBudgetRemoveDialog
            row={editing?.mode === "remove" ? editing.row : null}
            onClose={() => setEditing(null)}
            data={data}
          />
        </>
      )}
    </section>
  );
}

function UnbudgetedNote({
  kind,
  value,
}: {
  readonly kind: BudgetDocKind;
  readonly value: number;
}) {
  const td = useDocText(kind);
  const format = useAmountFormatter();
  return <>{td("unbudgetedNote", { amount: format(value) })}</>;
}

/** บรรทัดใต้ตาราง: ยอดในตารางเป็นของงวดไหน เทียบกับชุดงบไหน หรือไม่มีงบเพราะอะไร */
function budgetSource(
  t: ReturnType<typeof useTranslations>,
  td: DocText,
  data: DocBudget,
): string {
  if (data.fiscal_year === null || data.period_no === null)
    return td("noGlYear");
  const period = {
    period: data.period_no,
    year: data.fiscal_year,
    start: data.period_start ?? "",
    end: data.period_end ?? "",
  };
  if (data.budget_id === null) return t("noActiveBudget", period);
  return t("source", { ...period, name: data.budget_name ?? "" });
}
