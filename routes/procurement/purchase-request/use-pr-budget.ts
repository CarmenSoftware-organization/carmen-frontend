import { useQuery } from "@tanstack/react-query";
import { useBuCode } from "@/hooks/use-bu-code";
import { httpClient } from "@/lib/http-client";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { QUERY_KEYS } from "@/constant/query-keys";
import { ApiError } from "@/lib/api-error";

/**
 * สถานะของแถวงบเทียบกับใบขอซื้อ — `no_budget` = ไม่มีบรรทัดงบของบัญชี + cost center นั้น ·
 * `unmapped` = บรรทัดของใบหาบัญชี GL ไม่ได้ จึงเทียบไม่ได้
 */
export type PrBudgetStatus = "within" | "over" | "no_budget" | "unmapped";

export interface PrBudgetRow {
  readonly account_code: string | null;
  readonly account_name: string | null;
  readonly cost_center_id: string | null;
  readonly cost_center_code: string | null;
  readonly cost_center_name: string | null;
  readonly total_budget: number | null;
  /** PR ใบอื่นที่ยังรออนุมัติ */
  readonly soft_pr: number | null;
  /** PR ที่อนุมัติแล้วแต่ยังไม่ออก PO + PO ที่ยังไม่ส่งผู้ขาย */
  readonly soft_po: number | null;
  /** PO ที่ส่งผู้ขายแล้ว เฉพาะส่วนที่ยังไม่ได้รับของ */
  readonly hard: number | null;
  /** ยอดรับจริงในปีบัญชี (GRN + Stock In) */
  readonly actual: number | null;
  readonly available: number | null;
  readonly current_amount: number;
  readonly status: PrBudgetStatus;
}

export interface PrBudget {
  /** ปีบัญชี GL ของวันที่ใบขอซื้อ · null = ไม่มีงวด GL ครอบวันนั้น */
  readonly fiscal_year: number | null;
  /** revision ของงบที่ใช้ · null = ปีนั้นไม่มีงบ */
  readonly revision: number | null;
  /** ขั้นของผู้ใช้ซ่อนยอดรวม — backend ไม่ส่งตัวเลขมา */
  readonly is_hidden: boolean;
  readonly rows: readonly PrBudgetRow[];
  readonly summary: {
    readonly total_request: number;
    /** ยอดขอในแถวที่ไม่มีงบให้เทียบ */
    readonly unbudgeted_request: number;
    readonly total_available: number;
    readonly remaining: number;
    readonly status: PrBudgetStatus;
  };
}

/**
 * ข้อมูลแท็บ Budgets ของใบขอซื้อ — งบ GL / ยอดจอง / ยอดรับจริง ต่อบัญชี + cost center
 * โหลดเมื่อเปิดแท็บเท่านั้น (`enabled`) เพราะ query ฝั่ง backend กวาดเอกสารทั้งปี
 */
export function usePrBudget(prId: string | undefined, enabled = true) {
  const buCode = useBuCode();

  return useQuery<PrBudget>({
    queryKey: [QUERY_KEYS.PURCHASE_REQUEST_BUDGET, buCode, prId],
    queryFn: async () => {
      const res = await httpClient.get(
        API_ENDPOINTS.PURCHASE_REQUEST_BUDGET(buCode!, prId!),
      );
      if (!res.ok) throw await ApiError.from(res, "Failed to fetch budget");
      const json = await res.json();
      return json.data as PrBudget;
    },
    enabled: !!buCode && !!prId && enabled,
  });
}
