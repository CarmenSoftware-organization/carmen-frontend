import { useQuery } from "@tanstack/react-query";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { useBuCode } from "@/hooks/use-bu-code";
import { useApiMutation } from "@/hooks/use-api-mutation";
import { ApiError } from "@/lib/api-error";
import { buildUrl } from "@/lib/build-query-string";
import { httpClient } from "@/lib/http-client";
import { ASSET_QUERY_KEYS } from "@/routes/accounting/asset/asset-query-keys";
import type { PaginatedResponse, ParamsDto } from "@/types/params";
import type { AssetUnitStatus } from "./use-asset-register";

/** สถานะรอบคิดค่าเสื่อม (`enum_asset_depreciation_run_status`) — post ทันที ไม่มีร่าง */
export const DEPRECIATION_RUN_STATUS = ["posted", "void"] as const;
export type DepreciationRunStatus = (typeof DEPRECIATION_RUN_STATUS)[number];

/** สถานะงวดของโมดูลสินทรัพย์ที่ backend คืนใน preview */
export type DepreciationPeriodState = "open" | "gl_closed" | "module_closed";

const QUERY_KEY = ASSET_QUERY_KEYS.depreciation;

/** หัวรอบ — ยอดเป็นสกุลเงินฐาน */
export interface DepreciationRun {
  id: string;
  doc_version: number;
  gl_period_id: string;
  fiscal_year: number;
  period_no: number;
  /** `YYYY-MM` ของงวด */
  period_label: string;
  /** วันที่ของ JV = วันสุดท้ายของงวด */
  run_date: string;
  status: DepreciationRunStatus;
  asset_count: number;
  total_amount: number;
  gl_jv_id?: string | null;
  gl_jv_no?: string | null;
  posted_at?: string | null;
  void_at?: string | null;
  void_reason?: string | null;
  void_gl_jv_id?: string | null;
  void_gl_jv_no?: string | null;
  note?: string | null;
}

export interface DepreciationCostCenter {
  id: string;
  code: string;
  name: string;
}

/** ค่าเสื่อมของชิ้นหนึ่ง — ใช้ทั้งใน preview และในรอบที่ post แล้ว */
export interface DepreciationLine {
  asset_id: string;
  asset_no: string;
  name: string;
  category_code: string;
  category_name: string;
  department_name?: string | null;
  cost: number;
  accum_dep_before: number;
  amount: number;
  accum_dep_after: number;
  /** preview เท่านั้น: จำนวนเดือนที่คิด มากกว่า 1 = คิดย้อนเดือนที่ตกหล่น */
  months?: number;
  status_after: AssetUnitStatus;
  /** CC ของขา Dep Expense (Department > Register > หมวด) */
  expense_cost_center?: DepreciationCostCenter | null;
  /** CC ของขา Accum. Dep */
  accum_cost_center?: DepreciationCostCenter | null;
}

export interface DepreciationRunDetail extends DepreciationRun {
  lines: DepreciationLine[];
}

/** ชิ้นที่รอบข้าม — อายุใช้งานไม่เป็นปีเต็ม (แก้ที่หมวด) */
export interface DepreciationSkipped {
  asset_id: string;
  asset_no: string;
  reason: "invalid_life";
}

export interface DepreciationCategoryTotal {
  asset_category_id: string;
  category_code: string;
  category_name: string;
  dep_expense_account_id: string | null;
  accum_dep_account_id: string | null;
  amount: number;
}

/** ผล preview — สิ่งที่บล็อกการ post มาเป็นฟิลด์ ไม่ใช่ error */
export interface DepreciationPreview {
  period: {
    id: string;
    fiscal_year: number;
    period_no: number;
    start_date: string;
    end_date: string;
    label: string;
  };
  period_state: DepreciationPeriodState;
  existing_run: DepreciationRun | null;
  later_run: DepreciationRun | null;
  missing_account_categories: readonly string[];
  asset_count: number;
  total_amount: number;
  skipped?: DepreciationSkipped[];
  category_totals: DepreciationCategoryTotal[];
  lines: DepreciationLine[];
}

async function readJson(url: string, message: string) {
  const response = await httpClient.get(url);
  if (!response.ok) throw await ApiError.from(response, message);
  return response.json();
}

export function useDepreciationRuns(params: ParamsDto) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "list", params],
    enabled: !!bu,
    queryFn: async (): Promise<PaginatedResponse<DepreciationRun>> => {
      const body = await readJson(
        buildUrl(API_ENDPOINTS.ASSET_DEPRECIATION(bu!), params),
        "Unable to load depreciation runs",
      );
      if (!Array.isArray(body.data) || typeof body.paginate?.total !== "number")
        throw new Error("Invalid depreciation run list response");
      return body;
    },
  });
}

export function useDepreciationRun(id?: string) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "run", id],
    enabled: !!bu && !!id,
    queryFn: async (): Promise<DepreciationRunDetail> => {
      const body = await readJson(
        `${API_ENDPOINTS.ASSET_DEPRECIATION(bu!)}/${encodeURIComponent(id!)}`,
        "Unable to load depreciation run",
      );
      if (body.data?.id !== id)
        throw new Error("Invalid depreciation run response");
      return body.data;
    },
  });
}

export function useDepreciationPreview(glPeriodId?: string) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "preview", glPeriodId],
    enabled: !!bu && !!glPeriodId,
    // preview เปลี่ยนตามข้อมูลสด (ชิ้นใหม่ งวดปิด) — ไม่เก็บ cache ข้ามการเปิดหน้า
    gcTime: 0,
    queryFn: async (): Promise<DepreciationPreview> => {
      const body = await readJson(
        buildUrl(`${API_ENDPOINTS.ASSET_DEPRECIATION(bu!)}/preview`, {
          gl_period_id: glPeriodId,
        }),
        "Unable to preview depreciation",
      );
      if (body.data?.period?.id !== glPeriodId)
        throw new Error("Invalid depreciation preview response");
      return body.data;
    },
  });
}

export function usePostDepreciation() {
  return useApiMutation<
    { gl_period_id: string; note?: string | null },
    {
      data: {
        id: string;
        gl_jv_no: string | null;
        skipped?: DepreciationSkipped[];
      };
    }
  >({
    mutationFn: (body, bu) =>
      httpClient.post(API_ENDPOINTS.ASSET_DEPRECIATION(bu), body),
    invalidateKeys: [
      QUERY_KEY,
      ASSET_QUERY_KEYS.register,
      ASSET_QUERY_KEYS.group,
      ASSET_QUERY_KEYS.disposal,
    ],
    errorMessage: "Unable to post depreciation",
    meta: { preferServerMessage: true },
  });
}

export function useVoidDepreciation() {
  return useApiMutation<{ id: string; reason: string; doc_version?: number }>({
    mutationFn: ({ id, ...body }, bu) =>
      httpClient.post(
        `${API_ENDPOINTS.ASSET_DEPRECIATION(bu)}/${encodeURIComponent(id)}/void`,
        body,
      ),
    invalidateKeys: [
      QUERY_KEY,
      ASSET_QUERY_KEYS.register,
      ASSET_QUERY_KEYS.group,
      ASSET_QUERY_KEYS.disposal,
    ],
    errorMessage: "Unable to void depreciation run",
    meta: { preferServerMessage: true },
  });
}
