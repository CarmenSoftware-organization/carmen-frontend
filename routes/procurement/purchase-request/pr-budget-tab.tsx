import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CirclePlus,
  ExternalLink,
  MoreHorizontal,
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
  usePrBudget,
  type PrBudget,
  type PrBudgetRow,
  type PrBudgetStatus,
} from "./use-pr-budget";

// หัวคอลัมน์ตัดบรรทัดได้เหมือน design ("Hard / Commitment") — ตารางจึงพอดีกล่องที่ 1366 โดยไม่ต้องเลื่อน
const TH = "px-3 py-2 text-xs font-medium align-middle";
const TD = "px-3 py-2.5 text-sm align-middle";
const GL_BUDGET_PATH = "/general-ledger/budget";
const STATUSES: readonly PrBudgetStatus[] = [
  "over",
  "within",
  "no_budget",
  "unmapped",
];

const STATUS_VARIANT: Record<
  PrBudgetStatus,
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

function StatusBadge({ status }: { readonly status: PrBudgetStatus }) {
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

/** ชื่อ location ของบรรทัดในใบที่ตกแถวนี้ · ไม่มี = ใช้ชื่อ cost center */
function locationText(row: PrBudgetRow): string {
  return (
    row.locations?.join(", ") ||
    row.cost_center_name ||
    row.cost_center_code ||
    ""
  );
}

/** ชื่อหมวดสินค้าของบรรทัดในใบที่ตกแถวนี้ · ไม่มี = ใช้ชื่อบัญชี */
function categoryText(row: PrBudgetRow): string {
  return row.categories?.join(", ") || row.account_name || "";
}

function accountText(row: PrBudgetRow): string {
  if (!row.account_code) return "";
  return row.account_name
    ? `${row.account_code} · ${row.account_name}`
    : row.account_code;
}

function sortValue(row: PrBudgetRow, key: SortKey): string | number | null {
  if (key === "location") return locationText(row).toLowerCase();
  if (key === "category") return categoryText(row).toLowerCase();
  if (key === "status") return STATUSES.indexOf(row.status);
  return row[key];
}

/** เรียงแถวตามคอลัมน์ · ค่าว่าง (ไม่มีงบ) อยู่ท้ายเสมอไม่ว่าทิศไหน */
function sortRows(
  rows: readonly PrBudgetRow[],
  sort: Sort | null,
): readonly PrBudgetRow[] {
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

function matches(row: PrBudgetRow, search: string, statuses: string): boolean {
  if (statuses && !statuses.split(",").includes(row.status)) return false;
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return [
    locationText(row),
    categoryText(row),
    row.cost_center_code,
    row.cost_center_name,
    accountText(row),
  ].some((v) => v?.toLowerCase().includes(q));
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

function BudgetRow({
  row,
  glBudgetHref,
}: {
  readonly row: PrBudgetRow;
  readonly glBudgetHref?: string;
}) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  const num = `${TD} text-right whitespace-nowrap tabular-nums`;
  const location = locationText(row);
  const category = categoryText(row);
  const costCenter = row.cost_center_name ?? row.cost_center_code;
  const account = accountText(row);
  return (
    <tr className="border-b last:border-b-0">
      <td className={TD}>
        <div className="font-medium">{location || t("noCostCenter")}</div>
        {/* cost center ที่งบผูกอยู่ — บอกไว้ใต้ชื่อ location เมื่อเป็นคนละชื่อ */}
        {location && location !== costCenter && (
          <div className="text-muted-foreground text-xs">
            {costCenter ?? t("noCostCenter")}
          </div>
        )}
      </td>
      <td className={TD}>
        <div>{category || account || t("noAccount")}</div>
        {category && category !== row.account_name && (
          <div className="text-muted-foreground text-xs tabular-nums">
            {account || t("noAccount")}
          </div>
        )}
        {!category && account && row.account_name && (
          <div className="text-muted-foreground text-xs tabular-nums">
            {row.account_code}
          </div>
        )}
      </td>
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
      {glBudgetHref && (
        <td className={`${TD} text-center`}>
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
              <DropdownMenuItem asChild>
                <Link to={glBudgetHref}>
                  <ExternalLink className="size-4" />
                  {t("openGlBudget")}
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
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
 * แท็บ Budgets ของใบขอซื้อ (design "Budget Allocation") — งบมาจาก GL Budget (ตั้งที่หน้า GL Budget)
 * แถว = cost center × บัญชี GL ที่บรรทัดของใบจะลงบัญชี แสดงเป็น Location / Budget Category ของบรรทัดในใบ
 * Soft = PR ที่ส่งอนุมัติแล้วจนกว่าจะถูกหยิบไปทำ PO + PO ที่ยังไม่รับของ · Hard = AP ทั้งหมดหักด้วย credit note
 * Add Budget และเมนู Actions พาไปหน้า GL Budget (แท็บนี้ไม่แก้งบเอง) จึงมีเฉพาะผู้ที่มีสิทธิ์หน้านั้น
 */
export function PrBudgetTab({ prId }: { readonly prId: string }) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  const { can } = useCan();
  const { data, isLoading, isError } = usePrBudget(prId);

  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (isError || !data)
    return <p className="text-destructive py-6 text-sm">{t("loadError")}</p>;
  return (
    <PrBudgetView
      data={data}
      glBudgetHref={
        can(PERMISSIONS.accounting.gl_budget.view) ? GL_BUDGET_PATH : undefined
      }
      canAddBudget={can(PERMISSIONS.accounting.gl_budget.create)}
    />
  );
}

/** ตัววาดของแท็บ — แยกจากการโหลดข้อมูลและการเช็คสิทธิ์ */
export function PrBudgetView({
  data,
  glBudgetHref,
  canAddBudget = false,
}: {
  readonly data: PrBudget;
  readonly glBudgetHref?: string;
  readonly canAddBudget?: boolean;
}) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  const [search, setSearch] = useState("");
  const [statuses, setStatuses] = useState("");
  const [sort, setSort] = useState<Sort | null>(null);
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
  const columns = glBudgetHref ? 10 : 9;

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 className="text-base font-semibold">{t("title")}</h2>
          <p className="text-muted-foreground text-sm">{t("subtitle")}</p>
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
          {glBudgetHref && canAddBudget && (
            <Button asChild size="sm">
              <Link to={glBudgetHref}>
                <CirclePlus className="size-4" />
                {t("addBudget")}
              </Link>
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
                label={t("currentPr")}
                sortKey="current_amount"
                align="right"
                {...head}
              />
              <SortHeader
                label={t("statusHeader")}
                sortKey="status"
                {...head}
              />
              {glBudgetHref && (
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
                  {data.rows.length === 0 ? t("empty") : t("noMatch")}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <BudgetRow
                  key={`${row.account_code}|${row.cost_center_id}`}
                  row={row}
                  glBudgetHref={glBudgetHref}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 rounded-lg border px-4 py-3">
        <p className="text-muted-foreground text-sm">{t("summaryLabel")}</p>
        <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
          <SummaryFigure
            label={t("totalRequest")}
            value={data.summary.total_request}
          />
          <SummaryFigure
            label={t("totalAvailable")}
            value={data.summary.total_available}
          />
          <SummaryFigure
            label={t("remaining")}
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
        {budgetSource(t, data.fiscal_year, data.revision)}
        {data.summary.unbudgeted_request > 0 && (
          <>
            {" "}
            <UnbudgetedNote value={data.summary.unbudgeted_request} />
          </>
        )}
      </p>
    </section>
  );
}

function UnbudgetedNote({ value }: { readonly value: number }) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  const format = useAmountFormatter();
  return <>{t("unbudgetedNote", { amount: format(value) })}</>;
}

/** บรรทัดใต้ตาราง: งบที่ใช้เทียบมาจากปีไหน revision ไหน หรือไม่มีเพราะอะไร */
function budgetSource(
  t: ReturnType<typeof useTranslations>,
  fiscalYear: number | null,
  revision: number | null,
): string {
  if (fiscalYear === null) return t("noGlYear");
  if (revision === null) return t("noBudgetForYear", { year: fiscalYear });
  return revision === 0
    ? t("sourceAnnual", { year: fiscalYear })
    : t("sourceRevision", { year: fiscalYear, revision });
}
