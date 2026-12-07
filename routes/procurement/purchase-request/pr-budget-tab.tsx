import { useTranslations } from "use-intl";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import {
  usePrBudget,
  type PrBudget,
  type PrBudgetRow,
  type PrBudgetStatus,
} from "./use-pr-budget";

const TH = "px-3 py-2 text-xs font-medium whitespace-nowrap";
const TD = "px-3 py-2.5 text-sm align-middle";

const STATUS_VARIANT: Record<
  PrBudgetStatus,
  "destructive" | "success-light" | "invert-light" | "warning-light"
> = {
  over: "destructive",
  within: "success-light",
  no_budget: "invert-light",
  unmapped: "warning-light",
};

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

function BudgetRow({ row }: { readonly row: PrBudgetRow }) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  const num = `${TD} text-right tabular-nums`;
  return (
    <tr className="border-b last:border-b-0">
      <td className={TD}>
        {row.cost_center_name ?? row.cost_center_code ?? t("noCostCenter")}
      </td>
      <td className={TD}>
        {row.account_code ? (
          <>
            <span className="tabular-nums">{row.account_code}</span>
            {row.account_name ? ` · ${row.account_name}` : ""}
          </>
        ) : (
          <span className="text-muted-foreground">{t("noAccount")}</span>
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
      <td className={num}>
        <Money value={row.actual} />
      </td>
      <td className={`${num} font-medium`}>
        <Money value={row.available} />
      </td>
      <td className={`${num} font-medium`}>
        <Money value={row.current_amount} />
      </td>
      <td className={TD}>
        <StatusBadge status={row.status} />
      </td>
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
 * แท็บ Budgets ของใบขอซื้อ (design "Budget Allocation") — ดูอย่างเดียว: งบมาจาก GL Budget
 * (ตั้งที่หน้า GL Budget) แถว = cost center × บัญชี GL ที่บรรทัดของใบจะลงบัญชี
 * ต่างจาก design: มีคอลัมน์ Actual เพราะงบคงเหลือหักยอดรับจริงด้วย และไม่มีปุ่ม Add Budget / Actions
 */
export function PrBudgetTab({ prId }: { readonly prId: string }) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  const { data, isLoading, isError } = usePrBudget(prId);

  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (isError || !data)
    return <p className="text-destructive py-6 text-sm">{t("loadError")}</p>;
  return <PrBudgetView data={data} />;
}

/** ตัววาดของแท็บ — แยกจากการโหลดข้อมูล */
export function PrBudgetView({ data }: { readonly data: PrBudget }) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  if (data.is_hidden)
    return <p className="text-muted-foreground py-6 text-sm">{t("hidden")}</p>;

  return (
    <section className="space-y-4">
      <header>
        <h2 className="text-base font-semibold">{t("title")}</h2>
        <p className="text-muted-foreground text-sm">
          {budgetSource(t, data.fiscal_year, data.revision)}
        </p>
      </header>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[60rem] text-left">
          <thead>
            <tr className="border-b">
              <th className={TH} rowSpan={2}>
                {t("costCenter")}
              </th>
              <th className={TH} rowSpan={2}>
                {t("account")}
              </th>
              <th className={`${TH} text-right`} rowSpan={2}>
                {t("totalBudget")}
              </th>
              <th className={`${TH} pb-0 text-center`} colSpan={2}>
                {t("softCommitment")}
              </th>
              <th className={`${TH} text-right`} rowSpan={2}>
                {t("hardCommitment")}
              </th>
              <th className={`${TH} text-right`} rowSpan={2}>
                {t("actual")}
              </th>
              <th className={`${TH} text-right`} rowSpan={2}>
                {t("available")}
              </th>
              <th className={`${TH} text-right`} rowSpan={2}>
                {t("currentPr")}
              </th>
              <th className={TH} rowSpan={2}>
                {t("statusHeader")}
              </th>
            </tr>
            <tr className="border-b">
              <th
                className={`${TH} text-muted-foreground pt-0 text-right font-normal`}
              >
                {t("softPr")}
              </th>
              <th
                className={`${TH} text-muted-foreground pt-0 text-right font-normal`}
              >
                {t("softPo")}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.rows.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  className="text-muted-foreground px-3 py-8 text-center text-sm"
                >
                  {t("empty")}
                </td>
              </tr>
            ) : (
              data.rows.map((row) => (
                <BudgetRow
                  key={`${row.account_code}|${row.cost_center_id}`}
                  row={row}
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
      {data.summary.unbudgeted_request > 0 && (
        <p className="text-muted-foreground text-xs">
          <UnbudgetedNote value={data.summary.unbudgeted_request} />
        </p>
      )}
    </section>
  );
}

function UnbudgetedNote({ value }: { readonly value: number }) {
  const t = useTranslations("procurement.purchaseRequest.budget");
  const format = useAmountFormatter();
  return <>{t("unbudgetedNote", { amount: format(value) })}</>;
}

/** บรรทัดใต้หัวข้อ: งบที่ใช้เทียบมาจากปีไหน revision ไหน หรือไม่มีเพราะอะไร */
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
