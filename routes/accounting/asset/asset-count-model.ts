import type { ApAttachment } from "@/types/accounts-payable";

export type AssetCountResult =
  "pending" | "matched" | "wrong_location" | "not_found";
export type AssetCountStatus = "draft" | "completed" | "void";

export const ASSET_COUNT_RESULTS: readonly AssetCountResult[] = [
  "pending",
  "matched",
  "wrong_location",
  "not_found",
];

export const ASSET_COUNT_PATH = "/asset/counting";

export interface AssetCountRef {
  id: string;
  code: string;
  name: string;
}

export interface AssetCountSummary {
  line_count: number;
  pending: number;
  matched: number;
  wrong_location: number;
  not_found: number;
}

export interface AssetCountLine {
  id: string;
  asset_id: string;
  asset_no: string;
  name: string;
  unit_no: number;
  asset_register_id: string;
  register_code: string | null;
  expected_location_id: string | null;
  expected_location_name: string | null;
  result: AssetCountResult;
  verified_location_id: string | null;
  verified_location_name: string | null;
  note: string | null;
  added_by_scan: boolean;
  counted_at: string | null;
  counted_by_id: string | null;
}

export interface AssetCount {
  id: string;
  doc_version: number;
  doc_no: string;
  count_date: string;
  audit_cycle: string | null;
  status: AssetCountStatus;
  remark: string | null;
  void_reason: string | null;
  asset_location_id: string;
  asset_location?: AssetCountRef | null;
  asset_category_id: string | null;
  asset_category?: AssetCountRef | null;
  asset_department_id: string | null;
  asset_department?: AssetCountRef | null;
  completed_at: string | null;
  completed_by_id: string | null;
  /** ไฟล์แนบ · ที่ลบแล้วมาเป็น tombstone */
  attachments?: ApAttachment[] | null;
  summary: AssetCountSummary;
  /** เฉพาะ get */
  lines?: AssetCountLine[];
  created_at?: string;
  created_by_id?: string;
  updated_at?: string;
  updated_by_id?: string;
}

/** KPI ของทุกใบที่ตรงตัวกรอง — `not_found` นับเป็นบรรทัดในใบที่ไม่ void */
export interface AssetCountKpi {
  total_counts: number;
  draft: number;
  completed: number;
  not_found: number;
}

/** แถวประวัติการนับของ Register (เฉพาะใบ completed) */
export interface RegisterCountRow {
  asset_count_id: string;
  doc_no: string;
  count_date: string;
  audit_cycle: string | null;
  asset_id: string;
  asset_no: string;
  unit_no: number;
  result: AssetCountResult;
  /** verified ?? expected */
  location_name: string | null;
  note: string | null;
  counted_by_id: string | null;
  counted_by_name: string | null;
}

export interface RegisterCountResponse {
  last_count_date: string | null;
  lines: RegisterCountRow[];
}

/** ข้อมูลในฟอร์มสร้างใบ — ช่องเลือกที่ว่างเป็น "" */
export interface AssetCountForm {
  id: string;
  version: number | null;
  countDate: string;
  auditCycle: string;
  locationId: string;
  categoryId: string;
  departmentId: string;
  remark: string;
}

export function newAssetCount(today: string): AssetCountForm {
  return {
    id: "",
    version: null,
    countDate: today,
    auditCycle: "",
    locationId: "",
    categoryId: "",
    departmentId: "",
    remark: "",
  };
}

/** สีป้ายผลนับ — พื้นเป็นสถานะ (จาง) ตัวอักษรใช้ ink ให้ผ่าน WCAG AA ทั้งสองธีม */
export const RESULT_BADGE: Record<AssetCountResult, string> = {
  pending: "bg-[var(--status-draft)]/20 text-foreground",
  matched: "bg-[var(--status-approved)]/15 text-positive-ink",
  wrong_location: "bg-[var(--status-save)]/20 text-warning-ink",
  not_found: "bg-[var(--status-rejected)]/15 text-negative-ink",
};
