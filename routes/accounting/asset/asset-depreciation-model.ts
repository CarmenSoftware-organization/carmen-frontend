import type { GlPeriodMaster } from "@/types/accounting-master";
import type {
  DepreciationPreview,
  DepreciationRun,
} from "./use-asset-depreciation";

/** แสดง CC เป็น "code – name" หรือ "—" เมื่อไม่มี */
export function formatCostCenter(
  cc?: { code: string; name: string } | null,
): string {
  return cc ? `${cc.code} – ${cc.name}` : "—";
}

export const ASSET_DEPRECIATION_PATH = "/asset/depreciation";

/** งวดปกติ 1–12 เรียงจากเก่าไปใหม่ — งวด 13 (ปรับปรุง) ไม่มีรอบคิดค่าเสื่อม */
export function depreciationPeriods(
  periods: readonly GlPeriodMaster[] | undefined,
): GlPeriodMaster[] {
  return (periods ?? [])
    .filter((p) => p.period_number <= 12)
    .sort(
      (a, b) =>
        a.fiscal_year - b.fiscal_year || a.period_number - b.period_number,
    );
}

/**
 * งวดที่ควรรันต่อ: งวดถัดจากรอบล่าสุดที่ post แล้ว ถ้าไม่มีรอบเลยใช้งวดของวันนี้
 * (รอบต้องไปตามลำดับงวด — backend บล็อกถ้ามีรอบของงวดหลังอยู่แล้ว)
 */
export function suggestPeriod(
  periods: readonly GlPeriodMaster[],
  latestPosted: Pick<DepreciationRun, "run_date"> | undefined,
  today: string,
): GlPeriodMaster | undefined {
  if (latestPosted) {
    const next = periods.find(
      (p) => p.start_date.slice(0, 10) > latestPosted.run_date,
    );
    if (next) return next;
  }
  return (
    periods.find(
      (p) =>
        p.start_date.slice(0, 10) <= today && today <= p.end_date.slice(0, 10),
    ) ?? periods.at(-1)
  );
}

export type DepreciationBlocker =
  | "periodGlClosed"
  | "periodModuleClosed"
  | "alreadyRun"
  | "laterRun"
  | "missingAccounts"
  | "nothingDue";

/** เหตุผลแรกที่ยัง post รอบนี้ไม่ได้ ตามลำดับเดียวกับที่ backend ตรวจ — null = post ได้ */
export function depreciationBlocker(
  preview: DepreciationPreview,
): DepreciationBlocker | null {
  if (preview.period_state === "gl_closed") return "periodGlClosed";
  if (preview.period_state === "module_closed") return "periodModuleClosed";
  if (preview.existing_run) return "alreadyRun";
  if (preview.later_run) return "laterRun";
  if (preview.asset_count === 0) return "nothingDue";
  if (preview.missing_account_categories.length > 0) return "missingAccounts";
  return null;
}
