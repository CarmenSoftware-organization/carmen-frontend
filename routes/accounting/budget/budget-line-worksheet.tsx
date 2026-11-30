import { useTranslations } from "use-intl";
import { ArrowLeftToLine, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { cn } from "@/lib/utils";
import { MAX_BUDGET_REVISIONS, type BudgetStatus } from "./budget-types";
import { AmountCell } from "./amount-cell";
import { useRevisionLabel } from "./use-revision-label";

const PERIODS = Array.from({ length: 12 }, (_, i) => i + 1);
const REVISIONS = Array.from({ length: MAX_BUDGET_REVISIONS + 1 }, (_, i) => i);
const sum = (a: readonly number[]) =>
  Math.round((a.reduce((s, v) => s + v, 0) + Number.EPSILON) * 100) / 100;

/**
 * ตารางยอดของบรรทัดงบ — งวด × (ปีก่อน · Annual · Rev 1–4) ในตารางเดียว แบบ Carmen4
 * ทุก revision แก้ได้ (งวดที่ปิด/ล็อกปิดช่องทุกคอลัมน์)
 * ปุ่ม ⇤ ในหัวคอลัมน์ = คัดลอกคอลัมน์ซ้ายมือมาใส่ — ของ Annual คือคัดลอกจากปีก่อน
 * คอลัมน์ปีก่อนแสดงเฉพาะเมื่อปีก่อนมีบรรทัดนี้
 */
export function BudgetLineWorksheet({
  amountsByRev,
  statusByRev,
  prevAmounts,
  periodEnd,
  isLocked,
  readOnly,
  onChange,
  onCopyFromLeft,
  onCopyFromPrevious,
}: {
  readonly amountsByRev: Record<number, number[]>;
  readonly statusByRev: Record<number, BudgetStatus | undefined>;
  /** ยอดปีก่อนของบรรทัดนี้ — undefined = ปีก่อนไม่มีบรรทัดนี้ (ซ่อนคอลัมน์) */
  readonly prevAmounts: readonly number[] | undefined;
  readonly periodEnd: (period: number) => string | undefined;
  readonly isLocked: (period: number) => boolean;
  readonly readOnly: boolean;
  readonly onChange: (rev: number, idx: number, value: number) => void;
  readonly onCopyFromLeft: (rev: number) => void;
  readonly onCopyFromPrevious: () => void;
}) {
  const t = useTranslations("accounting.glBudget");
  const revisionLabel = useRevisionLabel();
  const formatAmount = useAmountFormatter();
  const hasPrev = prevAmounts !== undefined;
  const activeCell = (rev: number) =>
    statusByRev[rev] === "active" && "bg-primary/8";

  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full min-w-[48rem] border-collapse">
        <thead>
          <tr className="bg-muted/40 text-muted-foreground border-b text-left">
            <th className="w-20 px-3 py-2 align-bottom font-medium">
              {t("period")}
            </th>
            {hasPrev && (
              <th className="border-l px-3 py-2 text-right align-bottom font-medium whitespace-nowrap">
                <div>{t("previousYear")}</div>
                <div className="text-xs font-normal">{t("reference")}</div>
              </th>
            )}
            {REVISIONS.map((n) => {
              const status = statusByRev[n];
              const canCopy = !readOnly && (n > 0 || hasPrev);
              const copyLabel =
                n === 0 ? t("copyFromPrevious") : t("copyFromLeft");
              return (
                <th
                  key={n}
                  className={cn(
                    "border-l px-2 py-2 align-bottom font-medium",
                    activeCell(n),
                  )}
                >
                  <div className="flex items-end justify-end gap-1">
                    <div className="text-right whitespace-nowrap">
                      <div className="text-foreground">{revisionLabel(n)}</div>
                      <div className="text-xs font-normal">
                        {status ? t(`status.${status}`) : "—"}
                      </div>
                    </div>
                    {(n > 0 || hasPrev) && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={copyLabel}
                            disabled={!canCopy}
                            onClick={() =>
                              n === 0 ? onCopyFromPrevious() : onCopyFromLeft(n)
                            }
                          >
                            <ArrowLeftToLine />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{copyLabel}</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {PERIODS.map((p) => {
            const locked = isLocked(p);
            const end = periodEnd(p);
            return (
              <tr key={p} className="hover:bg-muted/30 border-b">
                <td className="px-3 py-0.5 tabular-nums">
                  <div className="flex items-center gap-1.5">
                    <span>{p}</span>
                    {locked && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span
                            className="text-muted-foreground"
                            role="img"
                            aria-label={t("periodLocked")}
                          >
                            <Lock className="size-3.5" />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>{t("periodLocked")}</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                  {end && (
                    <div className="text-muted-foreground text-xs whitespace-nowrap">
                      {end.split("-").reverse().join("/")}
                    </div>
                  )}
                </td>
                {hasPrev && (
                  <td className="text-muted-foreground border-l px-3 py-0.5 text-right tabular-nums">
                    {formatAmount(prevAmounts[p - 1] ?? 0)}
                  </td>
                )}
                {REVISIONS.map((n) => (
                  <td
                    key={n}
                    className={cn("border-l px-2 py-0.5", activeCell(n))}
                  >
                    <AmountCell
                      value={amountsByRev[n]?.[p - 1] ?? 0}
                      disabled={locked || readOnly}
                      ariaLabel={t("revisionPeriodLabel", {
                        rev: revisionLabel(n),
                        n: p,
                      })}
                      onCommit={(v) => onChange(n, p - 1, v)}
                    />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="bg-muted/40 font-medium">
            <td className="px-3 py-2">{t("total")}</td>
            {hasPrev && (
              <td className="text-muted-foreground border-l px-3 py-2 text-right tabular-nums">
                {formatAmount(sum(prevAmounts))}
              </td>
            )}
            {REVISIONS.map((n) => (
              <td
                key={n}
                className={cn(
                  "border-l px-3 py-2 text-right tabular-nums",
                  activeCell(n),
                )}
              >
                {formatAmount(sum(amountsByRev[n] ?? []))}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
