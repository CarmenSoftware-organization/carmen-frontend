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
  // backend ไม่ส่งชื่อผู้สร้าง/ผู้แก้
  created_by_name?: string | null;
  updated_by_name?: string | null;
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

export type BudgetCopyTarget = "next_revision" | "next_year";
