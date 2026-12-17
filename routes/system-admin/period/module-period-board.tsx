import { useMemo } from "react";
import { ErrorState } from "@/components/ui/error-state";
import { useGlPeriods } from "@/hooks/use-accounting-master";
import { ledgerStatus } from "@/lib/accounting-period/period-sequence";
import type {
  AccountingPeriodModule,
  GlPeriodMaster,
} from "@/types/accounting-master";
import {
  PeriodBoard,
  PeriodBoardSkeleton,
  type BoardPeriod,
} from "./period-board";
import { todayDateInput } from "./period-phase";

/**
 * วันที่ของงวดบัญชีเป็น `YYYY-MM-DD` (ไม่มีเวลา) — `new Date("2026-01-01")` ถูกตีเป็น UTC
 * เที่ยงคืน ซึ่งบนเครื่องที่อยู่ซีกตะวันตกของ UTC จะถอยไปเป็นวันก่อนหน้า จึงต่อ `T00:00:00`
 * ให้ตีเป็นเวลาท้องถิ่น กระดานจะได้ได้วัน/ชื่อเดือนตรงกับที่เก็บไว้ทุกเขตเวลา
 */
const dateOnlyToLocal = (d: string) => `${d.slice(0, 10)}T00:00:00`;

/** แปลงงวดบัญชีเป็น `BoardPeriod` ของโมดูล — เฉพาะงวด 1–12 ที่โมดูลมีสถานะ (งวด 13 ข้าม) */
export function glToBoardPeriods(
  rows: GlPeriodMaster[],
  ledger: AccountingPeriodModule,
): BoardPeriod[] {
  const out: BoardPeriod[] = [];
  for (const p of rows) {
    if (p.period_number < 1 || p.period_number > 12) continue;
    const status = ledgerStatus(p, ledger);
    if (status === null) continue;
    out.push({
      id: p.id,
      fiscalYear: p.fiscal_year,
      fiscalMonth: p.period_number,
      code: `P${p.period_number}`,
      startAt: dateOnlyToLocal(p.start_date),
      endAt: dateOnlyToLocal(p.end_date),
      status,
    });
  }
  return out;
}

/** กระดานงวดบัญชีของโมดูล AP/AR/Asset — query เดียวกับแผงปิดงวด (cache key เดียวกัน) */
export function ModulePeriodBoard({
  ledger,
}: {
  readonly ledger: AccountingPeriodModule;
}) {
  const { data, isLoading, error, refetch } = useGlPeriods();
  const periods = useMemo(
    () => glToBoardPeriods(data ?? [], ledger),
    [data, ledger],
  );

  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (isLoading) return <PeriodBoardSkeleton />;
  if (periods.length === 0) return null;
  return <PeriodBoard periods={periods} today={todayDateInput()} />;
}
