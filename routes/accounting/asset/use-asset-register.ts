import { useQuery } from "@tanstack/react-query";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { QUERY_KEYS } from "@/constant/query-keys";
import { useBuCode } from "@/hooks/use-bu-code";
import { useApiMutation } from "@/hooks/use-api-mutation";
import { useXlsxExport, type XlsxColumn } from "@/hooks/use-xlsx-export";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { ApiError } from "@/lib/api-error";
import { buildUrl } from "@/lib/build-query-string";
import { httpClient } from "@/lib/http-client";
import type { AssetDepreciationMethod } from "@/types/accounting-master";
import type { PaginatedResponse, ParamsDto } from "@/types/params";

/** สถานะใบ Register — ชุดเดียวกับ AP/AR (`enum_asset_register_status`) */
export const ASSET_REGISTER_STATUS = [
  "draft",
  "in_review",
  "posted",
  "void",
] as const;
export type AssetRegisterStatus = (typeof ASSET_REGISTER_STATUS)[number];

/** normal = ซื้อใหม่ (post ลง JV) · opening = ยอดยกมาจากระบบเดิม ไม่ลง JV */
export const ASSET_REGISTER_TYPES = ["normal", "opening"] as const;
export type AssetRegisterType = (typeof ASSET_REGISTER_TYPES)[number];

export const ASSET_UNIT_STATUS = [
  "active",
  "fully_depreciated",
  "disposed",
] as const;
export type AssetUnitStatus = (typeof ASSET_UNIT_STATUS)[number];

export type AssetRegisterWorkflowAction = "approve" | "reject" | "sendback";

/** เงินจาก backend มาเป็น number (zod coerce) — รับ string ไว้ด้วยกันเผื่อ proxy */
type Amount = number | string;

const QUERY_KEY = "asset-register";

/** ชิ้นสินทรัพย์ (Asset No.) — ว่างจนกว่าใบจะ post */
export interface AssetRegisterUnit {
  id: string;
  asset_no: string;
  unit_no: number;
  status: AssetUnitStatus;
  cost: Amount;
  accum_dep: Amount;
}

/** แถวในรายการ — response เดียวกับหน้า detail แต่ไม่มี units */
export interface AssetRegisterRow {
  id: string;
  code: string;
  register_type: AssetRegisterType;
  doc_status: AssetRegisterStatus;
  doc_date: string;
  name: string;
  asset_category_id: string;
  asset_category_code?: string;
  asset_category_name?: string;
  quantity: number;
  currency_code: string;
  base_currency_code: string;
  total_amount: Amount;
  base_total_amount: Amount;
  source_doc_ref?: string | null;
}

export interface AssetRegisterDocument extends AssetRegisterRow {
  created_by_id?: string | null;
  doc_version?: number | null;
  description?: string | null;
  useful_life_months?: number | null;
  depreciation_method: AssetDepreciationMethod;
  depreciation_start_date?: string | null;
  currency_id: string;
  exchange_rate: Amount;
  base_currency_id: string;
  unit_cost: Amount;
  base_unit_cost: Amount;
  salvage_value: Amount;
  opening_accum_dep: Amount;
  opening_as_of_date?: string | null;
  department_id?: string | null;
  department_code?: string | null;
  department_name?: string | null;
  location_id?: string | null;
  location_code?: string | null;
  location_name?: string | null;
  gl_jv_id?: string | null;
  gl_jv_no?: string | null;
  posted_at?: string | null;
  void_at?: string | null;
  void_reason?: string | null;
  void_gl_jv_id?: string | null;
  workflow_id?: string | null;
  workflow_name?: string | null;
  workflow_current_stage?: string | null;
  workflow_previous_stage?: string | null;
  workflow_next_stage?: string | null;
  workflow_history?: unknown;
  last_action?: string | null;
  allowed_actions?: AssetRegisterWorkflowAction[];
  info?: Record<string, unknown> | null;
  units?: AssetRegisterUnit[];
}

/**
 * body ของ create / update — `undefined` = คงค่าเดิม · `null` = ล้างค่า / ให้ backend คิดค่าเริ่มต้น
 * (`salvage_value: null` = ใช้ salvage_rate ของหมวด · `exchange_rate: null` = เรตล่าสุดของสกุลเงิน)
 */
export interface AssetRegisterPayload {
  doc_version?: number;
  register_type: AssetRegisterType;
  code?: string | null;
  doc_date: string;
  name: string;
  description?: string | null;
  source_doc_ref?: string | null;
  asset_category_id: string;
  quantity: number;
  useful_life_months?: number | null;
  depreciation_method?: AssetDepreciationMethod;
  depreciation_start_date?: string | null;
  currency_id?: string | null;
  exchange_rate?: number | null;
  unit_cost: number;
  salvage_value?: number | null;
  opening_accum_dep?: number | null;
  opening_as_of_date?: string | null;
  department_id?: string | null;
  location_id?: string | null;
}

async function readRegister(url: string) {
  const response = await httpClient.get(url);
  if (!response.ok)
    throw await ApiError.from(response, "Unable to load asset registers");
  return response.json();
}

async function fetchAssetRegisters(
  bu: string,
  params: ParamsDto,
): Promise<PaginatedResponse<AssetRegisterRow>> {
  const body = await readRegister(
    buildUrl(API_ENDPOINTS.ASSET_REGISTER_LIST(bu), params),
  );
  if (!Array.isArray(body.data) || typeof body.paginate?.total !== "number")
    throw new Error("Invalid asset register list response");
  return body;
}

export function useAssetRegisters(params: ParamsDto) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "list", params],
    enabled: !!bu,
    queryFn: () => fetchAssetRegisters(bu!, params),
  });
}

export function useExportAssetRegisters() {
  const bu = useBuCode();
  const { exportToXlsx, isExporting } = useXlsxExport();
  return {
    isExporting,
    exportRegisters: (
      params: ParamsDto,
      columns: XlsxColumn<AssetRegisterRow>[],
    ) =>
      exportToXlsx({
        fetch: () =>
          fetchAllPages((page, perpage) =>
            fetchAssetRegisters(bu!, { ...params, page, perpage }),
          ),
        columns,
        sheetName: "Asset Registers",
        fileNamePrefix: "asset-register",
      }),
  };
}

export function useAssetRegisterDocument(id?: string) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "document", id],
    enabled: !!bu && !!id,
    queryFn: async (): Promise<AssetRegisterDocument> => {
      const body = await readRegister(
        `${API_ENDPOINTS.ASSET_REGISTER_LIST(bu!)}/${encodeURIComponent(id!)}`,
      );
      if (body.data?.id !== id)
        throw new Error("Invalid asset register response");
      return body.data;
    },
  });
}

export function useCreateAssetRegister() {
  return useApiMutation<AssetRegisterPayload, { data: { id: string } }>({
    mutationFn: (body, bu) =>
      httpClient.post(API_ENDPOINTS.ASSET_REGISTER_LIST(bu), body),
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to create asset register",
    meta: { preferServerMessage: true },
  });
}

export function useUpdateAssetRegister() {
  return useApiMutation<AssetRegisterPayload & { id: string }>({
    mutationFn: ({ id, ...body }, bu) =>
      httpClient.put(
        `${API_ENDPOINTS.ASSET_REGISTER_LIST(bu)}/${encodeURIComponent(id)}`,
        body,
      ),
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to update asset register",
    meta: { preferServerMessage: true },
  });
}

export function useDeleteAssetRegister() {
  return useApiMutation<string>({
    mutationFn: (id, bu) =>
      httpClient.delete(
        `${API_ENDPOINTS.ASSET_REGISTER_LIST(bu)}/${encodeURIComponent(id)}`,
      ),
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to delete asset register",
    meta: { preferServerMessage: true },
  });
}

export type AssetRegisterAction =
  "submit" | "void" | "approve" | "review" | "reject";

export function useAssetRegisterAction() {
  return useApiMutation<{
    id: string;
    action: AssetRegisterAction;
    doc_version?: number;
    reason?: string;
    /** review (send back) only: target workflow stage name */
    stage?: string;
  }>({
    mutationFn: ({ id, action, ...body }, bu) =>
      httpClient.post(
        `${API_ENDPOINTS.ASSET_REGISTER_LIST(bu)}/${encodeURIComponent(id)}/${action}`,
        body,
      ),
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to update asset register status",
    meta: { preferServerMessage: true },
  });
}

/** stage ที่ส่งกลับได้ — โหลดเฉพาะตอนเปิด dialog ส่งกลับ */
export function useAssetRegisterPreviousStages(
  id: string | undefined,
  enabled: boolean,
) {
  const bu = useBuCode();
  return useQuery<{ key: string; name: string }[]>({
    queryKey: [QUERY_KEYS.ASSET_REGISTER_PREVIOUS_STAGES, bu, id],
    queryFn: async () => {
      const body = await readRegister(
        API_ENDPOINTS.ASSET_REGISTER_PREVIOUS_STAGES(bu!, id!),
      );
      return Object.entries(body.data ?? {}).map(([key, name]) => ({
        key,
        name: name as string,
      }));
    },
    enabled: !!bu && !!id && enabled,
  });
}
