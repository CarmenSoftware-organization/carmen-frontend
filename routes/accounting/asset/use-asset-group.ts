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
import type { AssetUnitStatus } from "./use-asset-register";

export const ASSET_GROUP_STATUS = ["active", "inactive"] as const;
export type AssetGroupStatus = (typeof ASSET_GROUP_STATUS)[number];

const QUERY_KEY = ASSET_QUERY_KEYS.group;

export interface AssetGroupRef {
  id: string;
  code: string;
  name: string;
}

/** ยอดรวมของกลุ่ม — นับเฉพาะสมาชิกที่ยังไม่ถูกจำหน่าย (`active_count`) · `member_count` นับทุกสถานะ */
export interface AssetGroupSummary {
  member_count: number;
  active_count: number;
  total_cost: number;
  total_accum_dep: number;
  total_nbv: number;
}

export interface AssetGroupMember {
  /** `tb_asset.id` (ชิ้น ไม่ใช่ใบ Register) — ใช้กับ remove */
  id: string;
  asset_no: string;
  name: string;
  asset_register_id: string;
  asset_category_id: string;
  asset_category?: AssetGroupRef | null;
  status: AssetUnitStatus;
  acquisition_date: string;
  disposed_at: string | null;
  /** ค่าปัจจุบันของชิ้น — ว่างได้ถ้ายังไม่ระบุ */
  location_name?: string | null;
  department_name?: string | null;
  holder_name?: string | null;
  cost: number;
  accum_dep: number;
  nbv: number;
}

export interface AssetGroup {
  id: string;
  doc_version: number;
  code: string;
  name: string;
  main_asset_category_id: string;
  main_asset_category?: AssetGroupRef | null;
  asset_location_id: string;
  asset_location?: AssetGroupRef | null;
  asset_department_id: string;
  asset_department?: AssetGroupRef | null;
  status: AssetGroupStatus;
  remark: string | null;
  summary: AssetGroupSummary;
  /** เฉพาะ get — ทุกสถานะรวมที่ถูกจำหน่ายแล้ว */
  members?: AssetGroupMember[];
  /** ไฟล์แนบ · ที่ลบแล้วมาเป็น tombstone */
  attachments?: ApAttachment[] | null;
}

/** ยอด KPI ของทุกกลุ่มที่ตรงตัวกรอง (ไม่ใช่เฉพาะหน้าที่เห็น) */
export interface AssetGroupKpi {
  total_groups: number;
  total_members: number;
  total_cost: number;
  total_nbv: number;
}

export interface AssetGroupListResponse extends PaginatedResponse<AssetGroup> {
  summary?: AssetGroupKpi;
}

export interface AssetGroupAvailableUnit {
  id: string;
  asset_no: string;
  unit_no: number;
  name: string;
  serial_no: string | null;
  asset_register_id: string;
  register_code: string | null;
  register_name: string | null;
  asset_category_id: string;
  category_code: string | null;
  category_name: string | null;
  asset_location_id: string | null;
  location_name: string | null;
  status: AssetUnitStatus;
  cost: number;
  accum_dep: number;
  nbv: number;
}

export interface AssetGroupCreatePayload {
  name: string;
  main_asset_category_id: string;
  asset_location_id: string;
  asset_department_id: string;
  status: AssetGroupStatus;
  remark: string | null;
  attachments?: ApAttachment[];
}

/** update ไม่รับ `main_asset_category_id` (รหัสกลุ่มฝังหมวดไว้) */
export interface AssetGroupUpdatePayload {
  id: string;
  doc_version: number;
  name: string;
  asset_location_id: string;
  asset_department_id: string;
  status: AssetGroupStatus;
  remark: string | null;
  /** ลิสต์เต็ม (ของเดิมที่เก็บ + ไฟล์ใหม่) · ที่หายไปกลายเป็น tombstone ฝั่ง backend */
  attachments?: ApAttachment[];
}

async function readGroup(url: string) {
  const response = await httpClient.get(url);
  if (!response.ok)
    throw await ApiError.from(response, "Unable to load asset groups");
  return response.json();
}

export function useAssetGroups(params: ParamsDto) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "list", params],
    enabled: !!bu,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<AssetGroupListResponse> => {
      const body = await readGroup(
        buildUrl(API_ENDPOINTS.ASSET_GROUP(bu!), params),
      );
      if (!Array.isArray(body.data) || typeof body.paginate?.total !== "number")
        throw new Error("Invalid asset group list response");
      return body;
    },
  });
}

export function useAssetGroup(id?: string) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "document", id],
    enabled: !!bu && !!id,
    queryFn: async (): Promise<AssetGroup> => {
      const body = await readGroup(
        `${API_ENDPOINTS.ASSET_GROUP(bu!)}/${encodeURIComponent(id!)}`,
      );
      if (body.data?.id !== id) throw new Error("Invalid asset group response");
      return body.data;
    },
  });
}

export interface AvailableUnitsParams {
  search?: string;
  asset_category_id?: string;
  asset_location_id?: string;
  page: number;
  perpage: number;
}

/** ชิ้นที่ยังเพิ่มเข้ากลุ่มได้ (ไม่มีกลุ่ม ไม่ถูกจำหน่าย) — เปิดเมื่อ dialog เปิดเท่านั้น */
export function useAssetGroupAvailableUnits(
  params: AvailableUnitsParams,
  enabled: boolean,
) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "available-units", params],
    enabled: !!bu && enabled,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<PaginatedResponse<AssetGroupAvailableUnit>> => {
      const body = await readGroup(
        buildUrl(`${API_ENDPOINTS.ASSET_GROUP(bu!)}/available-units`, params),
      );
      if (!Array.isArray(body.data) || typeof body.paginate?.total !== "number")
        throw new Error("Invalid available units response");
      return body;
    },
  });
}

export function useCreateAssetGroup() {
  return useApiMutation<
    AssetGroupCreatePayload,
    { data: { id: string; code: string; doc_version: number } }
  >({
    mutationFn: (body, bu) =>
      httpClient.post(API_ENDPOINTS.ASSET_GROUP(bu), body),
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to create asset group",
    meta: { preferServerMessage: true },
  });
}

export function useUpdateAssetGroup() {
  return useApiMutation<AssetGroupUpdatePayload>({
    mutationFn: ({ id, ...body }, bu) =>
      httpClient.put(
        `${API_ENDPOINTS.ASSET_GROUP(bu)}/${encodeURIComponent(id)}`,
        body,
      ),
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to update asset group",
    meta: { preferServerMessage: true },
  });
}

export function useDeleteAssetGroup() {
  return useApiMutation<string>({
    mutationFn: (id, bu) =>
      httpClient.delete(
        `${API_ENDPOINTS.ASSET_GROUP(bu)}/${encodeURIComponent(id)}`,
      ),
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to delete asset group",
    meta: { preferServerMessage: true },
  });
}

export function useAddAssetGroupMembers() {
  return useApiMutation<
    { id: string; asset_ids: string[] },
    { data: { id: string; added: number; already_member: number } }
  >({
    mutationFn: ({ id, asset_ids }, bu) =>
      httpClient.post(
        `${API_ENDPOINTS.ASSET_GROUP(bu)}/${encodeURIComponent(id)}/members`,
        { asset_ids },
      ),
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to add members",
    meta: { preferServerMessage: true },
  });
}

export function useRemoveAssetGroupMember() {
  return useApiMutation<{ id: string; assetId: string }>({
    mutationFn: ({ id, assetId }, bu) =>
      httpClient.delete(
        `${API_ENDPOINTS.ASSET_GROUP(bu)}/${encodeURIComponent(id)}/members/${encodeURIComponent(assetId)}`,
      ),
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to remove member",
    meta: { preferServerMessage: true },
  });
}
