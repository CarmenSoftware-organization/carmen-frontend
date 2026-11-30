import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { cn } from "@/lib/utils";
import { MAX_BUDGET_REVISIONS, type BudgetStatus } from "./budget-types";
import { AmountCell } from "./amount-cell";
import { useRevisionLabel } from "./use-revision-label";

const PERIODS = Array.from({ length: 12 }, (_, i) => i + 1);
const REVISIONS = Array.from({ length: MAX_BUDGET_REVISIONS + 1 }, (_, i) => i);
const sum = (a: number[]) =>
  Math.round((a.reduce((s, v) => s + v, 0) + Number.EPSILON) * 100) / 100;

/**
 * ยอดของบรรทัดนี้ทุก revision ของปี (แบบ Carmen4: Annual อ้างอิง + Rev 1–4 แก้ได้ทุกคอลัมน์)
 * งวดที่ปิด/ล็อกปิดช่องทุกคอลัมน์ — ปุ่มคัดลอกในหัวคอลัมน์ = คัดลอกคอลัมน์ซ้ายมือมาใส่
 */
export function BudgetLineRevisions({
  amountsByRev,
  statusByRev,
  isLocked,
  readOnly,
  onChange,
  onCopyFromLeft,
}: {
  readonly amountsByRev: Record<number, number[]>;
  readonly statusByRev: Record<number, BudgetStatus | undefined>;
  readonly isLocked: (period: number) => boolean;
  readonly readOnly: boolean;
  readonly onChange: (rev: number, idx: number, value: number) => void;
  readonly onCopyFromLeft: (rev: number) => void;
}) {
  const t = useTranslations("accounting.glBudget");
  const revisionLabel = useRevisionLabel();
  const formatAmount = useAmountFormatter();

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="text-muted-foreground border-b text-left">
            <th className="px-2 py-1.5 font-medium">{t("period")}</th>
            {REVISIONS.map((n) => {
              const status = statusByRev[n];
              return (
                <th
                  key={n}
                  className={cn(
                    "px-2 py-1.5 text-right font-medium whitespace-nowrap",
                    status === "active" && "bg-primary/10",
                  )}
                >
                  {revisionLabel(n)}
                  {status && (
                    <div className="text-xs font-normal">
                      {t(`status.${status}`)}
                    </div>
                  )}
                  {n > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-1"
                      disabled={readOnly}
                      onClick={() => onCopyFromLeft(n)}
                    >
                      {t("copyFromLeft")}
                    </Button>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {PERIODS.map((p) => (
            <tr key={p} className="border-b last:border-b-0">
              <td className="px-2 py-1 tabular-nums">{p}</td>
              {REVISIONS.map((n) => (
                <td
                  key={n}
                  className={cn(
                    "px-2 py-1 text-right",
                    statusByRev[n] === "active" && "bg-primary/10",
                  )}
                >
                  {n === 0 ? (
                    <span className="text-muted-foreground tabular-nums">
                      {formatAmount(amountsByRev[0]?.[p - 1] ?? 0)}
                    </span>
                  ) : (
                    <AmountCell
                      value={amountsByRev[n]?.[p - 1] ?? 0}
                      disabled={isLocked(p) || readOnly}
                      ariaLabel={t("revisionPeriodLabel", {
                        rev: revisionLabel(n),
                        n: p,
                      })}
                      onCommit={(v) => onChange(n, p - 1, v)}
                    />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t font-medium">
            <td className="px-2 py-1.5">{t("total")}</td>
            {REVISIONS.map((n) => (
              <td key={n} className="px-2 py-1.5 text-right tabular-nums">
                {formatAmount(sum(amountsByRev[n] ?? []))}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
