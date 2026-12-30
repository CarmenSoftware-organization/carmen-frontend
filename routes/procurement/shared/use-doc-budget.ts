import { useQuery } from "@tanstack/react-query";
import { useBuCode } from "@/hooks/use-bu-code";
import { httpClient } from "@/lib/http-client";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { QUERY_KEYS } from "@/constant/query-keys";
import { ApiError, ERROR_CODES } from "@/lib/api-error";

/**
 * สถานะของแถวงบเทียบกับเอกสาร (PR / PO / GRN) — `no_budget` = ไม่มีบรรทัดงบของบัญชี + cost center นั้น ·
 * `unmapped` = บรรทัดของใบหาบัญชี GL ไม่ได้ จึงเทียบไม่ได้
 */
export type DocBudgetStatus = "within" | "over" | "no_budget" | "unmapped";

/**
 * หนึ่งแถว = หนึ่ง location กับบัญชี GL ที่บรรทัดของ location นั้นลงบัญชี (design: Location × Budget Category)
 * งบและยอดผูกพันเป็นของ "ก้อนงบ" (บัญชี + cost center) — location ที่ใช้ก้อนเดียวกันจึงเห็นตัวเลขชุดเดียวกัน
 * มีแค่ `current_amount` ที่เป็นของแถวเอง
 */
export interface DocBudgetRow {
  readonly location_id: string | null;
  readonly location_name: string | null;
  readonly account_code: string | null;
  /** id ของบัญชี — ใช้ตอนเขียนบรรทัดงบของแถวนี้ */
  readonly chart_of_accounts_id: string | null;
  /** แสดงเป็น Budget Category */
  readonly account_name: string | null;
  readonly cost_center_id: string | null;
  readonly cost_center_code: string | null;
  readonly cost_center_name: string | null;
  readonly total_budget: number | null;
  /** PR ใบอื่น ตั้งแต่ส่งอนุมัติจนกว่าจะถูกหยิบไปทำ PO */
  readonly soft_pr: number | null;
  /** PO อื่นที่ยังไม่ได้รับของ (เฉพาะจำนวนที่ยังไม่รับ) · หน้า GRN: หักจำนวนของใบนี้ถ้ายังไม่ commit */
  readonly soft_po: number | null;
  /** AP ที่ posted (คีย์เองและที่เกิดจากใบรับ) หักด้วย credit note · ไม่นับ AP ที่เกิดจากใบนี้ */
  readonly hard: number | null;
  readonly available: number | null;
  readonly current_amount: number;
  /** ยอดของใบนี้รวมทั้งก้อนงบ — ตัวที่สถานะใช้เทียบกับ available */
  readonly pool_current_amount: number;
  readonly status: DocBudgetStatus;
}

/** งบหนึ่งก้อน = บัญชี + cost center — แถวที่ key นี้เท่ากันใช้งบก้อนเดียวกัน */
export const poolKey = (row: DocBudgetRow): string =>
  `${row.account_code}|${row.cost_center_id}`;

export const rowKey = (row: DocBudgetRow): string =>
  `${row.location_id}|${poolKey(row)}`;

export interface DocBudget {
  /** ปีบัญชี GL ของวันที่เอกสาร · null = ไม่มีงวด GL ครอบวันนั้น */
  readonly fiscal_year: number | null;
  /** งวด GL (1–12) ของวันที่เอกสาร — ทุกยอดในแท็บนับในงวดนี้ */
  readonly period_no: number | null;
  readonly period_start: string | null;
  readonly period_end: string | null;
  /** ชุดงบ GL ที่ active ของปี · null = ยังไม่มีชุด active (แก้งบจากแท็บนี้ไม่ได้) */
  readonly budget_id: string | null;
  readonly budget_doc_version: number | null;
  readonly budget_name: string | null;
  readonly revision: number | null;
  /** ขั้นของผู้ใช้ซ่อนยอดรวม — backend ไม่ส่งตัวเลขมา */
  readonly is_hidden: boolean;
  readonly rows: readonly DocBudgetRow[];
  readonly summary: {
    /** ยอดทั้งใบ (ชื่อฟิลด์มาจาก PR ใช้กับทุกเอกสาร) */
    readonly total_request: number;
    /** ยอดของใบในแถวที่ไม่มีงบให้เทียบ */
    readonly unbudgeted_request: number;
    readonly total_available: number;
    readonly remaining: number;
    readonly status: DocBudgetStatus;
  };
}

/** เอกสารที่เปิดแท็บ Budgets ได้ — แถว/คอลัมน์เหมือนกัน ต่างแค่ว่า "ยอดของใบนี้" มาจากใบไหน */
export type BudgetDocKind =
  "purchase_request" | "purchase_order" | "good_received_note";

const BUDGET_ENDPOINT: Record<
  BudgetDocKind,
  (buCode: string, id: string) => string
> = {
  purchase_request: API_ENDPOINTS.PURCHASE_REQUEST_BUDGET,
  purchase_order: API_ENDPOINTS.PURCHASE_ORDER_BUDGET,
  good_received_note: API_ENDPOINTS.GOODS_RECEIVE_NOTE_BUDGET,
};

/**
 * ข้อมูลแท็บ Budgets ของ PR / PO / GRN — งบ GL / ยอดจอง soft / hard ของงวดของใบ ต่อ location + บัญชี
 * ใบที่เปิดอยู่นับทั้งใบเป็นยอดปัจจุบัน และ backend ไม่นับใบนี้ซ้ำในยอดจอง
 * โหลดเมื่อเปิดแท็บเท่านั้น (`enabled`) เพราะ query ฝั่ง backend กวาดเอกสารทั้งงวด
 */
export function useDocBudget(
  kind: BudgetDocKind,
  docId: string | undefined,
  enabled = true,
) {
  const buCode = useBuCode();

  return useQuery<DocBudget>({
    queryKey: [QUERY_KEYS.DOC_BUDGET, kind, buCode, docId],
    queryFn: async () => {
      const res = await httpClient.get(BUDGET_ENDPOINT[kind](buCode!, docId!));
      if (!res.ok) throw await ApiError.from(res, "Failed to fetch budget");
      const json = await res.json();
      return json.data as DocBudget;
    },
    enabled: !!buCode && !!docId && enabled,
    // หน้าใบที่มีหลายบรรทัดยิง request เกินเพดานฝั่ง client (50 ครั้ง/10 วินาที ใน http-client)
    // ตอนโหลด — เปิดแท็บเร็วจึงโดนปัดก่อนถึง server ทั้งที่รอไม่กี่วินาทีก็ผ่าน
    // ค่า default ของแอปไม่ retry 4xx จึงต้องบอกเองว่า 429 ตัวนี้รอแล้วลองใหม่ได้
    retry: (failureCount, error) =>
      error instanceof ApiError &&
      error.code === ERROR_CODES.RATE_LIMITED &&
      failureCount < 4,
    retryDelay: 3000,
  });
}
