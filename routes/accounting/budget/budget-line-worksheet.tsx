import { useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { ArrowRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { MAX_BUDGET_REVISIONS } from "@/types/gl-budget";
import { AmountCell } from "./amount-cell";
import { useRevisionLabel } from "./use-revision-label";

const PERIODS = Array.from({ length: 12 }, (_, i) => i + 1);
const REVISIONS = Array.from({ length: MAX_BUDGET_REVISIONS + 1 }, (_, i) => i);
/** คีย์ช่องของคอลัมน์ "ปีถัดไป" ในแท็บ Annual — ต่อท้าย revision เพื่อใช้ลำดับ Tab ร่วมกัน */
const NEXT_YEAR_COL = MAX_BUDGET_REVISIONS + 1;
/** ลำดับ Tab ของช่องยอด — ไล่ลงตามคอลัมน์ (Annual งวด 1→12 แล้ว Rev 1 … แล้วปีถัดไป) */
const TAB_ORDER = [...REVISIONS, NEXT_YEAR_COL].flatMap((rev) =>
  PERIODS.map((p) => [rev, p]),
);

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

/** คอลัมน์ยอดที่แก้ได้หนึ่งคอลัมน์ */
interface AmountColumn {
  /** คีย์ช่องสำหรับลำดับ Tab (revision หรือ NEXT_YEAR_COL) */
  readonly key: number;
  readonly label: string;
  readonly amounts: readonly number[];
  readonly isLocked: (period: number) => boolean;
  readonly onChange: (idx: number, value: number) => void;
  /** ปุ่ม → หน้าชื่อคอลัมน์ — คัดลอกคอลัมน์ซ้ายมือมาใส่ */
  readonly onCopy: () => void;
  readonly copyLabel: string;
  readonly canCopy: boolean;
}

/**
 * ยอดของบรรทัดงบ แบ่งสองแท็บแบบ Carmen4
 * - Annual Budget: ปีก่อน (อ้างอิง) → Annual → ปีถัดไป (แก้ได้ บันทึกลง Annual ของปีถัดไป)
 * - Revision Budget: Annual (อ้างอิง) → Rev 1–4
 * งวดที่ปิด/ล็อกปิดช่องตามปีของคอลัมน์ · ปุ่ม → หน้าชื่อคอลัมน์ = คัดลอกคอลัมน์ซ้ายมือมาใส่
 * คอลัมน์อ้างอิงแสดงตลอด — ปีก่อนไม่มีบรรทัดนี้ = "—" และปุ่ม → ของ Annual ถูกปิด
 * แท็บที่ไม่ได้เปิดไม่ถูก render — Tab ระหว่างช่องจึงวนอยู่ในแท็บเดียว
 */
export function BudgetLineWorksheet({
  amountsByRev,
  prevYear,
  prevAmounts,
  nextAmounts,
  nextLoading,
  isLockedNext,
  onChangeNext,
  onCopyToNext,
  periodEnd,
  isLocked,
  readOnly,
  onChange,
  onCopyFromLeft,
  onCopyFromPrevious,
}: {
  readonly amountsByRev: Record<number, number[]>;
  readonly prevYear: number;
  /** ยอดปีก่อนของบรรทัดนี้ — undefined = ยังไม่ตรงบรรทัดปีก่อน (คอลัมน์ยังแสดง ช่องเป็น "—") */
  readonly prevAmounts: readonly number[] | undefined;
  /** ยอดปีถัดไปของบรรทัดนี้ (ที่กำลังแก้) */
  readonly nextAmounts: readonly number[];
  readonly nextLoading: boolean;
  readonly isLockedNext: (period: number) => boolean;
  readonly onChangeNext: (idx: number, value: number) => void;
  readonly onCopyToNext: () => void;
  readonly periodEnd: (period: number) => string | undefined;
  readonly isLocked: (period: number) => boolean;
  readonly readOnly: boolean;
  readonly onChange: (rev: number, idx: number, value: number) => void;
  readonly onCopyFromLeft: (rev: number) => void;
  readonly onCopyFromPrevious: () => void;
}) {
  const t = useTranslations("accounting.glBudget");
  const revisionLabel = useRevisionLabel();
  const [tab, setTab] = useState("annual");
  const nextYear = prevYear + 2;

  const revColumn = (n: number): AmountColumn => ({
    key: n,
    label: revisionLabel(n),
    amounts: amountsByRev[n] ?? [],
    isLocked,
    onChange: (idx, v) => onChange(n, idx, v),
    onCopy: n === 0 ? onCopyFromPrevious : () => onCopyFromLeft(n),
    copyLabel: n === 0 ? t("copyFromPrevious") : t("copyFromLeft"),
    canCopy: !readOnly && (n > 0 || prevAmounts !== undefined),
  });

  const annualColumns: AmountColumn[] = [
    revColumn(0),
    {
      key: NEXT_YEAR_COL,
      label: t("yearLabel", { year: nextYear }),
      amounts: nextAmounts,
      isLocked: isLockedNext,
      onChange: onChangeNext,
      onCopy: onCopyToNext,
      copyLabel: t("copyFromYear", { year: prevYear + 1 }),
      canCopy: !readOnly && !nextLoading,
    },
  ];

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList>
        <TabsTrigger value="annual">{t("tabAnnual")}</TabsTrigger>
        <TabsTrigger value="revision">{t("tabRevision")}</TabsTrigger>
      </TabsList>
      <TabsContent value="annual">
        <WorksheetTable
          label={t("tabAnnual")}
          reference={{
            title: t("yearLabel", { year: prevYear }),
            amounts: prevAmounts,
          }}
          columns={annualColumns}
          periodEnd={periodEnd}
          isLocked={isLocked}
          readOnly={readOnly || nextLoading}
          readOnlyKeys={readOnly ? undefined : [0]}
        />
      </TabsContent>
      <TabsContent value="revision">
        <WorksheetTable
          label={t("tabRevision")}
          reference={{ title: revisionLabel(0), amounts: amountsByRev[0] }}
          columns={REVISIONS.filter((n) => n > 0).map(revColumn)}
          periodEnd={periodEnd}
          isLocked={isLocked}
          readOnly={readOnly}
        />
      </TabsContent>
    </Tabs>
  );
}

function WorksheetTable({
  label,
  reference,
  columns,
  periodEnd,
  isLocked,
  readOnly,
  readOnlyKeys,
}: {
  readonly label: string;
  /** คอลัมน์อ้างอิงซ้ายสุด (อ่านอย่างเดียว) — amounts undefined = "—" */
  readonly reference: {
    readonly title: string;
    readonly amounts: readonly number[] | undefined;
  };
  readonly columns: readonly AmountColumn[];
  readonly periodEnd: (period: number) => string | undefined;
  /** งวดล็อกของปีนี้ — ไอคอนกุญแจหน้าแถว */
  readonly isLocked: (period: number) => boolean;
  readonly readOnly: boolean;
  /** คอลัมน์ที่ยังแก้ได้แม้ `readOnly` (เช่น Annual ระหว่างรอโหลดปีถัดไป) */
  readonly readOnlyKeys?: readonly number[];
}) {
  const t = useTranslations("accounting.glBudget");
  const formatAmount = useAmountFormatter();
  const refAmounts = reference.amounts;
  const tableRef = useRef<HTMLTableElement>(null);
  const colReadOnly = (key: number) =>
    readOnly && !(readOnlyKeys ?? []).includes(key);

  return (
    <div className="bg-card overflow-x-auto rounded-lg border">
      <table
        ref={tableRef}
        className="w-full min-w-[32rem] border-collapse"
        aria-label={`${t("worksheetLabel")} — ${label}`}
      >
        <thead>
          <tr className="bg-muted sticky top-0 z-10 text-muted-foreground border-b text-left">
            <th scope="col" className="w-20 px-3 py-2 align-bottom font-medium">
              {t("period")}
            </th>
            <th
              scope="col"
              className="border-l px-3 py-2 text-right align-bottom font-medium whitespace-nowrap"
            >
              <div>{reference.title}</div>
              <div className="text-xs font-normal">{t("reference")}</div>
            </th>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className="border-l px-2 py-2 align-bottom font-medium"
              >
                <div className="flex items-end justify-end gap-1">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        // ปุ่มนี้มีทุกคอลัมน์ — ใส่ชื่อคอลัมน์ปลายทาง ไม่งั้น screen reader ได้ยินชื่อซ้ำ
                        aria-label={`${c.label}: ${c.copyLabel}`}
                        disabled={!c.canCopy}
                        onClick={c.onCopy}
                      >
                        <ArrowRight />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{c.copyLabel}</TooltipContent>
                  </Tooltip>
                  <div className="text-foreground text-right whitespace-nowrap">
                    {c.label}
                  </div>
                </div>
              </th>
            ))}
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
                <td className="text-muted-foreground border-l px-3 py-0.5 text-right tabular-nums">
                  {refAmounts ? formatAmount(refAmounts[p - 1] ?? 0) : "—"}
                </td>
                {columns.map((c) => (
                  <td key={c.key} className="border-l px-2 py-0.5">
                    <AmountCell
                      rev={c.key}
                      period={p}
                      onTab={(backward) =>
                        focusBudgetCell(
                          tableRef.current,
                          { rev: c.key, period: p },
                          backward,
                        )
                      }
                      value={c.amounts[p - 1] ?? 0}
                      disabled={c.isLocked(p) || colReadOnly(c.key)}
                      ariaLabel={t("revisionPeriodLabel", {
                        rev: c.label,
                        n: p,
                      })}
                      onCommit={(v) => c.onChange(p - 1, v)}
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
            <td className="text-muted-foreground border-l px-3 py-2 text-right tabular-nums">
              {refAmounts ? formatAmount(sum(refAmounts)) : "—"}
            </td>
            {columns.map((c) => (
              <td
                key={c.key}
                className="border-l px-3 py-2 text-right tabular-nums"
              >
                {formatAmount(sum(c.amounts))}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
