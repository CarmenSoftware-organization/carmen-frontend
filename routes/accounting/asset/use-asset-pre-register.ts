import { useQuery } from "@tanstack/react-query";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { useApiMutation } from "@/hooks/use-api-mutation";
import { useBuCode } from "@/hooks/use-bu-code";
import { ApiError } from "@/lib/api-error";
import { buildUrl } from "@/lib/build-query-string";
import { httpClient } from "@/lib/http-client";
import { ASSET_QUERY_KEYS } from "@/routes/accounting/asset/asset-query-keys";
import type { PaginatedResponse, ParamsDto } from "@/types/params";
import type { AssetRegisterStatus } from "./use-asset-register";

/** แหล่งของบรรทัด — ตรงกับ `enum_asset_pre_register_source` ของ backend */
export const ASSET_PRE_REGISTER_SOURCES = ["ap_invoice", "grn"] as const;
export type AssetPreRegisterSource =
  (typeof ASSET_PRE_REGISTER_SOURCES)[number];

/** pending = รอลงทะเบียน · registered = สร้างใบ Register แล้ว · void = ไม่ใช่ทรัพย์สิน */
export const ASSET_PRE_REGISTER_STATUS = [
  "pending",
  "registered",
  "void",
] as const;
export type AssetPreRegisterStatus = (typeof ASSET_PRE_REGISTER_STATUS)[number];

/** ตรงกับ `items` ที่ backend รับต่อครั้ง (1..50) */
export const ASSET_PRE_REGISTER_MAX_ITEMS = 50;

const QUERY_KEY = ASSET_QUERY_KEYS.preRegister;

type Amount = number | string;

/** ใบ Register ที่เกิดจากบรรทัดนี้ */
export interface AssetPreRegisterRegisterRef {
  id: string;
  code: string;
  name?: string | null;
  doc_status: AssetRegisterStatus;
  quantity?: number | null;
}

/** บรรทัด Pre-Register — ทั้ง list และ get */
export interface AssetPreRegisterLine {
  id: string;
  source_module: AssetPreRegisterSource;
  source_doc_id: string;
  source_line_id: string;
  source_doc_no: string;
  invoice_date: string;
  vendor_name?: string | null;
  product_name?: string | null;
  account_id: string;
  account_code?: string | null;
  account_name?: string | null;
  /** จำนวนเต็ม ≥ 1 (บรรทัดที่เศษถูกข้ามตอน import) */
  quantity: number;
  unit_cost: Amount;
  /** สกุลฐาน ก่อน VAT */
  total_amount: Amount;
  status: AssetPreRegisterStatus;
  void_reason?: string | null;
  registers?: AssetPreRegisterRegisterRef[];
}

export interface AssetPreRegisterImportPayload {
  from_date: string;
  to_date: string;
}

export interface AssetPreRegisterImportResult {
  imported: number;
  skipped_existing: number;
  skipped_non_integer_quantity: number;
}

/** รายการเดียวของ body `register` — ตรงกับ DTO ฝั่ง gateway */
export interface AssetPreRegisterItemPayload {
  quantity: number;
  name: string;
  asset_category_id: string;
  asset_location_id: string;
  asset_department_id: string;
  /** วันที่เอกสาร (Input date) `YYYY-MM-DD` */
  doc_date: string;
  /** วันที่ได้มา `YYYY-MM-DD` */
  acquire_date: string;
}

export type AssetPreRegisterMode = "single" | "multiple";

export interface AssetPreRegisterRegisterPayload {
  id: string;
  mode: AssetPreRegisterMode;
  items: AssetPreRegisterItemPayload[];
}

export interface AssetPreRegisterRegisterResult {
  id: string;
  status: "registered";
  registers: { id: string; code: string; doc_version?: number }[];
}

async function readLines(url: string) {
  const response = await httpClient.get(url);
  if (!response.ok)
    throw await ApiError.from(response, "Unable to load asset pre-register");
  return response.json();
}

export function useAssetPreRegisterLines(params: ParamsDto) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "list", params],
    enabled: !!bu,
    queryFn: async (): Promise<PaginatedResponse<AssetPreRegisterLine>> => {
      const body = await readLines(
        buildUrl(API_ENDPOINTS.ASSET_PRE_REGISTER(bu!), params),
      );
      if (!Array.isArray(body.data) || typeof body.paginate?.total !== "number")
        throw new Error("Invalid asset pre-register list response");
      return body;
    },
  });
}

/** สรุป Pre-Register ทั้ง BU (ไม่ใช่เฉพาะหน้าที่เห็น) */
export interface AssetPreRegisterKpi {
  pending_count: number;
  pending_amount: Amount;
  registered_count: number;
  void_count: number;
  /** ISO · null เมื่อยังไม่เคย import */
  last_import_at: string | null;
}

const isKpi = (value: unknown): value is AssetPreRegisterKpi =>
  typeof value === "object" && value !== null && "pending_count" in value;

/** KPI ทั้ง BU — key อยู่ใต้ prefix เดียวกับ list จึงรีเฟรชตาม invalidate เดิม */
export function useAssetPreRegisterKpi() {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "kpi"],
    enabled: !!bu,
    queryFn: async (): Promise<AssetPreRegisterKpi> => {
      const body = await readLines(
        `${API_ENDPOINTS.ASSET_PRE_REGISTER(bu!)}/kpi`,
      );
      // gateway บางครั้งห่อซ้อน data.data
      const data = isKpi(body.data) ? body.data : body.data?.data;
      if (!isKpi(data)) throw new Error("Invalid asset pre-register KPI");
      return data;
    },
  });
}

/** ดึงบรรทัดจาก AP invoice / GRN ที่ commit แล้วในช่วงวันที่ (ตามแหล่งที่ตั้งไว้ใน BU) */
export function useImportAssetPreRegister() {
  return useApiMutation<
    AssetPreRegisterImportPayload,
    { data: AssetPreRegisterImportResult }
  >({
    mutationFn: (body, bu) =>
      httpClient.post(`${API_ENDPOINTS.ASSET_PRE_REGISTER(bu)}/import`, body),
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to import asset pre-register lines",
  });
}

/** ลงทะเบียนบรรทัดเป็นใบ Register ฉบับร่าง (สร้างทั้งหมดใน transaction เดียว) */
export function useRegisterAssetPreRegister() {
  return useApiMutation<
    AssetPreRegisterRegisterPayload,
    { data: AssetPreRegisterRegisterResult }
  >({
    mutationFn: ({ id, ...body }, bu) =>
      httpClient.post(
        `${API_ENDPOINTS.ASSET_PRE_REGISTER(bu)}/${encodeURIComponent(id)}/register`,
        body,
      ),
    invalidateKeys: [QUERY_KEY, ASSET_QUERY_KEYS.register],
    errorMessage: "Unable to register asset pre-register line",
  });
}

export type AssetPreRegisterLineAction = "void" | "unvoid";

/** void ทิ้งใบ Register ฉบับร่างที่เกิดจากบรรทัดด้วย · 409 เมื่อมีใบที่ post แล้ว */
export function useAssetPreRegisterAction() {
  return useApiMutation<{
    id: string;
    action: AssetPreRegisterLineAction;
    reason?: string;
  }>({
    mutationFn: ({ id, action, reason }, bu) =>
      httpClient.post(
        `${API_ENDPOINTS.ASSET_PRE_REGISTER(bu)}/${encodeURIComponent(id)}/${action}`,
        action === "void" ? { reason } : {},
      ),
    invalidateKeys: [QUERY_KEY, ASSET_QUERY_KEYS.register],
    errorMessage: "Unable to update asset pre-register line",
  });
}
