import type { DimensionRef } from "@/types/gl-dimension";

export type BudgetStatus = "draft" | "active" | "superseded";

export interface Budget {
  id: string;
  doc_version: number;
  fiscal_year: number;
  revision: number;
  name: string;
  note: string | null;
  status: BudgetStatus;
  /** backend ส่งเป็น string (Decimal) — แปลงเป็น number ที่ repository */
  total_amount: number;
  created_at: string;
  updated_at: string;
}

export interface BudgetLine {
  id: string;
  cost_center_id: string | null;
  chart_of_accounts_id: string;
  /** 1–12 */
  period_no: number;
  amount: number;
  dimension_key: string;
  dimensions: DimensionRef[];
}

/** `lines` = [] บนแถวของ list — มีเฉพาะตอน get รายตัว */
export type BudgetDetail = Budget & { lines: BudgetLine[] };

/** dimensions: ไม่ส่ง (undefined) = backend คงชุดเดิมของบรรทัด */
export type BudgetLineInput = Omit<
  BudgetLine,
  "id" | "dimension_key" | "dimensions"
> & { dimensions?: DimensionRef[] };

export interface BudgetLinesDelta {
  add: BudgetLineInput[];
  update: (BudgetLineInput & { id: string })[];
  remove: { id: string }[];
}

/** จำนวน revision ที่ใส่เลขได้ต่อปีบัญชี (เท่า Carmen4: Revision 1–4) — backend บังคับเท่ากัน */
export const MAX_BUDGET_REVISIONS = 4;
/** จำนวนชุดสูงสุดที่ยัง live ต่อปี = งบประจำปี (revision 0) + Revision 1–4 */
export const MAX_BUDGET_LIVE_SETS = MAX_BUDGET_REVISIONS + 1;

export type BudgetCopyTarget = "next_revision" | "next_year";

/** ชิปสถานะใช้สีจุดชุดเดียวกับเอกสารอื่น — superseded ใช้สีเทาของ inactive */
export function budgetChipStatus(status: BudgetStatus): string {
  return status === "superseded" ? "inactive" : status;
}
