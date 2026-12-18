import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { useBuCode } from "@/hooks/use-bu-code";
import { useApiMutation } from "@/hooks/use-api-mutation";
import { ApiError } from "@/lib/api-error";
import { buildUrl } from "@/lib/build-query-string";
import { httpClient } from "@/lib/http-client";
import { ASSET_QUERY_KEYS } from "@/routes/accounting/asset/asset-query-keys";
import type { ApAttachment } from "@/types/accounts-payable";
import type { PaginatedResponse, ParamsDto } from "@/types/params";
import type {
  AssetCount,
  AssetCountKpi,
  AssetCountLine,
  AssetCountResult,
  AssetCountStatus,
  AssetCountSummary,
  RegisterCountResponse,
} from "./asset-count-model";

const QUERY_KEY = ASSET_QUERY_KEYS.count;
const BY_REGISTER_KEY = ASSET_QUERY_KEYS.countByRegister;
const INVALIDATE = [QUERY_KEY, BY_REGISTER_KEY];

export interface AssetCountListResponse extends PaginatedResponse<AssetCount> {
  summary?: AssetCountKpi;
}

export interface AssetCountCreatePayload {
  count_date: string;
  audit_cycle?: string | null;
  asset_location_id: string;
  asset_category_id?: string | null;
  asset_department_id?: string | null;
  remark?: string | null;
}

export interface AssetCountUpdatePayload {
  id: string;
  doc_version: number;
  count_date?: string;
  audit_cycle?: string | null;
  remark?: string | null;
}

export interface AssetCountResultLine {
  line_id: string;
  result: AssetCountResult;
  verified_location_id?: string | null;
  /** backend เขียนทับ note เป็น null เมื่อไม่ส่ง — หน้าต้องส่ง note ปัจจุบันเสมอ */
  note: string | null;
}

export interface AssetCountScanOutcome {
  id: string;
  doc_version: number;
  outcome:
    | "matched"
    | "wrong_location"
    | "already_counted"
    | "added_matched"
    | "added_wrong_location";
  line: AssetCountLine;
  summary: AssetCountSummary;
}

export type { AssetCountStatus };

async function readCount(url: string) {
  const response = await httpClient.get(url);
  if (!response.ok)
    throw await ApiError.from(response, "Unable to load asset counts");
  return response.json();
}

export function useAssetCounts(params: ParamsDto) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "list", params],
    enabled: !!bu,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<AssetCountListResponse> => {
      const body = await readCount(
        buildUrl(API_ENDPOINTS.ASSET_COUNT(bu!), params),
      );
      if (!Array.isArray(body.data) || typeof body.paginate?.total !== "number")
        throw new Error("Invalid asset count list response");
      return body;
    },
  });
}

export function useAssetCount(id?: string) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "document", id],
    enabled: !!bu && !!id,
    queryFn: async (): Promise<AssetCount> => {
      const body = await readCount(
        `${API_ENDPOINTS.ASSET_COUNT(bu!)}/${encodeURIComponent(id!)}`,
      );
      if (body.data?.id !== id) throw new Error("Invalid asset count response");
      return body.data;
    },
  });
}

/** ประวัติการนับของใบ Register เดียว (ใบ completed เท่านั้น) */
export function useAssetCountsByRegister(registerId?: string) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [BY_REGISTER_KEY, bu, registerId],
    enabled: !!bu && !!registerId,
    queryFn: async (): Promise<RegisterCountResponse> => {
      const body = await readCount(
        `${API_ENDPOINTS.ASSET_COUNT(bu!)}/by-register/${encodeURIComponent(registerId!)}`,
      );
      if (!Array.isArray(body.data?.lines))
        throw new Error("Invalid asset count by register response");
      return body.data;
    },
  });
}

export function useCreateAssetCount() {
  return useApiMutation<
    AssetCountCreatePayload,
    {
      data: {
        id: string;
        doc_no: string;
        doc_version: number;
        line_count: number;
      };
    }
  >({
    mutationFn: (body, bu) =>
      httpClient.post(API_ENDPOINTS.ASSET_COUNT(bu), body),
    invalidateKeys: INVALIDATE,
    errorMessage: "Unable to create asset count",
    meta: { preferServerMessage: true },
  });
}

export function useUpdateAssetCount() {
  return useApiMutation<
    AssetCountUpdatePayload,
    { data: { id: string; doc_version: number } }
  >({
    mutationFn: ({ id, ...body }, bu) =>
      httpClient.put(
        `${API_ENDPOINTS.ASSET_COUNT(bu)}/${encodeURIComponent(id)}`,
        body,
      ),
    invalidateKeys: INVALIDATE,
    errorMessage: "Unable to update asset count",
    meta: { preferServerMessage: true },
  });
}

/** ดึงรายการใหม่ — เติมเฉพาะชิ้นใหม่ ไม่แตะบรรทัดที่มีผลแล้ว */
export function useRefreshAssetCountLines() {
  return useApiMutation<
    { id: string; doc_version: number },
    { data: { id: string; doc_version: number; added: number } }
  >({
    mutationFn: ({ id, doc_version }, bu) =>
      httpClient.post(
        `${API_ENDPOINTS.ASSET_COUNT(bu)}/${encodeURIComponent(id)}/refresh-lines`,
        { doc_version },
      ),
    invalidateKeys: INVALIDATE,
    errorMessage: "Unable to refresh asset count lines",
    meta: { preferServerMessage: true },
  });
}

export function useSetAssetCountResults() {
  return useApiMutation<
    { id: string; doc_version: number; lines: AssetCountResultLine[] },
    {
      data: {
        id: string;
        doc_version: number;
        updated: number;
        summary: AssetCountSummary;
      };
    }
  >({
    mutationFn: ({ id, doc_version, lines }, bu) =>
      httpClient.put(
        `${API_ENDPOINTS.ASSET_COUNT(bu)}/${encodeURIComponent(id)}/results`,
        { doc_version, lines },
      ),
    invalidateKeys: INVALIDATE,
    errorMessage: "Unable to save count results",
    meta: { preferServerMessage: true },
  });
}

/** สแกนรหัสทรัพย์สิน — ไม่ส่ง doc_version และ backend ไม่เพิ่มเวอร์ชัน */
export function useScanAssetCount() {
  return useApiMutation<
    { id: string; asset_no: string },
    { data: AssetCountScanOutcome }
  >({
    mutationFn: ({ id, asset_no }, bu) =>
      httpClient.post(
        `${API_ENDPOINTS.ASSET_COUNT(bu)}/${encodeURIComponent(id)}/scan`,
        { asset_no },
      ),
    invalidateKeys: INVALIDATE,
    errorMessage: "Unable to scan asset",
    meta: { preferServerMessage: true },
  });
}

export function useCompleteAssetCount() {
  return useApiMutation<
    { id: string; doc_version: number },
    {
      data: {
        id: string;
        doc_no: string;
        doc_version: number;
        status: "completed";
      };
    }
  >({
    mutationFn: ({ id, doc_version }, bu) =>
      httpClient.post(
        `${API_ENDPOINTS.ASSET_COUNT(bu)}/${encodeURIComponent(id)}/complete`,
        { doc_version },
      ),
    invalidateKeys: INVALIDATE,
    errorMessage: "Unable to complete asset count",
    meta: { preferServerMessage: true },
  });
}

export function useVoidAssetCount() {
  return useApiMutation<
    { id: string; doc_version: number; reason: string },
    { data: { id: string; doc_version: number; status: "void" } }
  >({
    mutationFn: ({ id, doc_version, reason }, bu) =>
      httpClient.post(
        `${API_ENDPOINTS.ASSET_COUNT(bu)}/${encodeURIComponent(id)}/void`,
        { doc_version, reason },
      ),
    invalidateKeys: INVALIDATE,
    errorMessage: "Unable to void asset count",
    meta: { preferServerMessage: true },
  });
}

/** บันทึกไฟล์แนบทันที (ลิสต์เต็ม) — ไม่เพิ่ม doc_version · ใช้ได้ทุกสถานะยกเว้น void */
export function useSyncAssetCountAttachments() {
  return useApiMutation<{ id: string; attachments: ApAttachment[] }>({
    mutationFn: ({ id, attachments }, bu) =>
      httpClient.put(
        `${API_ENDPOINTS.ASSET_COUNT(bu)}/${encodeURIComponent(id)}/attachments`,
        { attachments },
      ),
    invalidateKeys: INVALIDATE,
    errorMessage: "Unable to save attachments",
    meta: { preferServerMessage: true },
  });
}
