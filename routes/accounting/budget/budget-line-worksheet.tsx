import { useRef } from "react";
import { useTranslations } from "use-intl";
import { ArrowLeftToLine, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { MAX_BUDGET_REVISIONS } from "./budget-types";
import { AmountCell } from "./amount-cell";
import { useRevisionLabel } from "./use-revision-label";

const PERIODS = Array.from({ length: 12 }, (_, i) => i + 1);
const REVISIONS = Array.from({ length: MAX_BUDGET_REVISIONS + 1 }, (_, i) => i);
/** ลำดับ Tab ของช่องยอด — ไล่ลงตามคอลัมน์ (Annual งวด 1→12 แล้ว Rev 1 งวด 1→12 …) */
const TAB_ORDER = REVISIONS.flatMap((rev) => PERIODS.map((p) => [rev, p]));

/**
 * ย้าย focus ไปช่องยอดที่แก้ได้ช่องถัดไปตาม `TAB_ORDER` (ข้ามงวดที่ล็อก)
 * `from` = null คือหาช่องแรก · คืน false เมื่อไม่มีช่องถัดไป (ปล่อยให้ Tab ออกจากตาราง)
 */
export function focusBudgetCell(
  root: ParentNode | null,
  from: { rev: number; period: number } | null,
  backward = false,
): boolean {
  if (!root) return false;
  const order = backward ? [...TAB_ORDER].reverse() : TAB_ORDER;
  const start = from
    ? order.findIndex(([r, p]) => r === from.rev && p === from.period) + 1
    : 0;
  for (const [rev, period] of order.slice(start)) {
    const input = root.querySelector<HTMLInputElement>(
      `input[data-budget-rev="${rev}"][data-budget-period="${period}"]`,
    );
    if (input && !input.disabled) {
      input.focus();
      return true;
    }
  }
  return false;
}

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
  prevAmounts,
  periodEnd,
  isLocked,
  readOnly,
  onChange,
  onCopyFromLeft,
  onCopyFromPrevious,
}: {
  readonly amountsByRev: Record<number, number[]>;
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
  const tableRef = useRef<HTMLTableElement>(null);

  return (
    <div className="overflow-x-auto rounded-md border">
      <table
        ref={tableRef}
        className="w-full min-w-[48rem] border-collapse"
        aria-label={t("worksheetLabel")}
      >
        <thead>
          <tr className="bg-muted/40 text-muted-foreground border-b text-left">
            <th scope="col" className="w-20 px-3 py-2 align-bottom font-medium">
              {t("period")}
            </th>
            {hasPrev && (
              <th
                scope="col"
                className="border-l px-3 py-2 text-right align-bottom font-medium whitespace-nowrap"
              >
                <div>{t("previousYear")}</div>
                <div className="text-xs font-normal">{t("reference")}</div>
              </th>
            )}
            {REVISIONS.map((n) => {
              const canCopy = !readOnly && (n > 0 || hasPrev);
              const copyLabel =
                n === 0 ? t("copyFromPrevious") : t("copyFromLeft");
              return (
                <th
                  key={n}
                  scope="col"
                  className="border-l px-2 py-2 align-bottom font-medium"
                >
                  <div className="flex items-end justify-end gap-1">
                    <div className="text-foreground text-right whitespace-nowrap">
                      {revisionLabel(n)}
                    </div>
                    {(n > 0 || hasPrev) && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            // ปุ่มนี้มีทุกคอลัมน์ — ใส่ชื่อคอลัมน์ปลายทาง ไม่งั้น screen reader ได้ยินชื่อซ้ำ 4 ปุ่ม
                            aria-label={`${revisionLabel(n)}: ${copyLabel}`}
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
                <th
                  scope="row"
                  className="px-3 py-0.5 text-left font-normal tabular-nums"
                >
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
                </th>
                {hasPrev && (
                  <td className="text-muted-foreground border-l px-3 py-0.5 text-right tabular-nums">
                    {formatAmount(prevAmounts[p - 1] ?? 0)}
                  </td>
                )}
                {REVISIONS.map((n) => (
                  <td key={n} className="border-l px-2 py-0.5">
                    <AmountCell
                      rev={n}
                      period={p}
                      onTab={(backward) =>
                        focusBudgetCell(
                          tableRef.current,
                          { rev: n, period: p },
                          backward,
                        )
                      }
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
            <th scope="row" className="px-3 py-2 text-left font-medium">
              {t("total")}
            </th>
            {hasPrev && (
              <td className="text-muted-foreground border-l px-3 py-2 text-right tabular-nums">
                {formatAmount(sum(prevAmounts))}
              </td>
            )}
            {REVISIONS.map((n) => (
              <td
                key={n}
                className="border-l px-3 py-2 text-right tabular-nums"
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
