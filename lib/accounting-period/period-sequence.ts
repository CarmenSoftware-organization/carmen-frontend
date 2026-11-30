import type {
  AccountingPeriodModule,
  GlPeriodMaster,
  PeriodLedger,
} from "@/types/accounting-master";

export type LedgerStatus = "open" | "closed" | "locked" | "passed";

/** เรียงงวดตามปีบัญชี แล้วเลขงวด (เก่า → ใหม่) */
export function sortPeriods(periods: GlPeriodMaster[]): GlPeriodMaster[] {
  return [...periods].sort(
    (a, b) =>
      a.fiscal_year - b.fiscal_year || a.period_number - b.period_number,
  );
}

/**
 * สถานะของงวดใน ledger ที่ระบุ
 * - GL: สถานะของงวดเอง
 * - โมดูล: งวด 13 ไม่มี → null · GL ไม่ open = "passed" (ผ่านไปแล้ว)
 */
export function ledgerStatus(
  p: GlPeriodMaster,
  ledger: PeriodLedger,
): LedgerStatus | null {
  if (ledger === "gl") return p.status;
  if (p.period_number > 12) return null;
  if (p.status !== "open") return "passed";
  return p.modules?.[ledger]?.status ?? null;
}

/** งวดถัดไปที่ต้องปิด = งวด open ตัวแรกตามลำดับ */
export function nextPeriodToClose(
  periods: GlPeriodMaster[],
  ledger: PeriodLedger,
): GlPeriodMaster | null {
  return (
    sortPeriods(periods).find((p) => ledgerStatus(p, ledger) === "open") ?? null
  );
}

/**
 * ประวัติงวดที่ปิดแล้ว เรียงใหม่ → เก่า
 * - GL: closed/locked
 * - โมดูล: งวด 1–12 ที่โมดูลปิดแล้ว ไม่ว่า GL จะปิดตามไปหรือยัง
 *   (งวดที่โมดูลยัง open แต่ GL ผ่านไปแล้ว = "passed" ไม่รวม)
 */
export function closedHistory(
  periods: GlPeriodMaster[],
  ledger: PeriodLedger,
): GlPeriodMaster[] {
  return sortPeriods(periods)
    .filter((p) => {
      if (ledger === "gl") {
        const s = ledgerStatus(p, ledger);
        return s === "closed" || s === "locked";
      }
      return p.period_number <= 12 && p.modules?.[ledger]?.status === "closed";
    })
    .reverse();
}

/** เปิดซ้ำได้เฉพาะงวดล่าสุดในประวัติ */
export function canReopen(
  p: GlPeriodMaster,
  history: GlPeriodMaster[],
  ledger: PeriodLedger,
): { ok: boolean; reason?: "notLatest" | "locked" | "glClosed" } {
  if (ledger === "gl") {
    if (p.status === "locked") return { ok: false, reason: "locked" };
  } else if (p.status !== "open") {
    return { ok: false, reason: "glClosed" };
  }
  if (history[0]?.id !== p.id) return { ok: false, reason: "notLatest" };
  return { ok: true };
}

/** โมดูลที่มี license แต่ยังไม่ปิด ซึ่งบล็อกการปิด GL ของงวดนั้น (งวด 1–12) */
export function blockingModules(
  p: GlPeriodMaster,
  licensed: AccountingPeriodModule[],
): AccountingPeriodModule[] {
  if (p.period_number > 12 || !p.modules) return [];
  const modules = p.modules;
  return licensed.filter((m) => modules[m]?.status !== "closed");
}

/** backend เก่าไม่ส่ง modules มา = false */
export function hasModuleData(periods: GlPeriodMaster[]): boolean {
  return periods.some((p) => !!p.modules);
}
