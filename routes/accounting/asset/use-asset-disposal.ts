import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { QUERY_KEYS } from "@/constant/query-keys";
import { useBuCode } from "@/hooks/use-bu-code";
import { useApiMutation } from "@/hooks/use-api-mutation";
import { ApiError } from "@/lib/api-error";
import { buildUrl } from "@/lib/build-query-string";
import { httpClient } from "@/lib/http-client";
import { ASSET_QUERY_KEYS } from "@/routes/accounting/asset/asset-query-keys";
import type { ApAttachment } from "@/types/accounts-payable";
import type { PaginatedResponse, ParamsDto } from "@/types/params";
import type {
  AssetRegisterStatus,
  AssetRegisterWorkflowAction,
} from "./use-asset-register";

/** sale = ขาย (มีราคา/VAT/เงินรับ) · write_off = ตัดจำหน่าย (ไม่มีรายรับ) */
export const ASSET_DISPOSAL_TYPES = ["sale", "write_off"] as const;
export type AssetDisposalType = (typeof ASSET_DISPOSAL_TYPES)[number];

/** สถานะใบจำหน่าย — ชุดเดียวกับใบ Register (`enum_asset_register_status`) */
export type AssetDisposalStatus = AssetRegisterStatus;

/** เงินจาก backend มาเป็น number (zod coerce) — รับ string ไว้ด้วยกันเผื่อ proxy */
type Amount = number | string;

const QUERY_KEY = ASSET_QUERY_KEYS.disposal;

/** ข้อมูลทรัพย์สินที่ใบจำหน่ายแสดง — ค่าปัจจุบันของชิ้น (ตามการโอนย้าย) ไม่ใช่ snapshot · backend เก่ายังไม่ส่ง */
export interface AssetDisposalAssetFields {
  asset_name?: string;
  asset_category_code?: string;
  asset_category_name?: string;
  asset_register_id?: string | null;
  asset_register_code?: string | null;
  asset_unit_name?: string | null;
  asset_serial_no?: string | null;
  asset_acquire_date?: string | null;
  asset_holder_name?: string | null;
  asset_location_code?: string | null;
  asset_location_name?: string | null;
  asset_department_code?: string | null;
  asset_department_name?: string | null;
}

/** ใบจำหน่าย — response เดียวกันทั้ง list และ get (get เพิ่ม `allowed_actions`) */
export interface AssetDisposalDocument extends AssetDisposalAssetFields {
  id: string;
  doc_version?: number | null;
  created_by_id?: string | null;
  doc_no: string;
  doc_status: AssetDisposalStatus;
  doc_date: string;
  disposal_date: string;
  disposal_type: AssetDisposalType;
  asset_id: string;
  asset_no?: string;
  asset_name?: string;
  asset_category_code?: string;
  asset_category_name?: string;
  asset_category_tracking_mode?: "unit" | "lot";
  /** จำนวนที่สินทรัพย์ยังมีอยู่ตอนนี้ */
  asset_remain_qty?: number;
  quantity: number;
  description?: string | null;
  /** ราคาขายก่อน VAT สกุลฐาน */
  sale_amount: Amount;
  vat_rate: Amount;
  vat_amount: Amount;
  cash_account_id?: string | null;
  gain_loss_account_id?: string | null;
  cost_out: Amount;
  accum_dep_out: Amount;
  depreciation_to_date: Amount;
  nbv: Amount;
  /** ราคาขายก่อน VAT − NBV · ติดลบ = ขาดทุน */
  gain_loss: Amount;
  gl_jv_id?: string | null;
  gl_jv_no?: string | null;
  posted_at?: string | null;
  void_at?: string | null;
  /** ไฟล์แนบ · ที่ลบแล้วมาเป็น tombstone `{ deleted: true, ... }` */
  attachments?: ApAttachment[] | null;
  void_reason?: string | null;
  void_gl_jv_id?: string | null;
  void_gl_jv_no?: string | null;
  workflow_current_stage?: string | null;
  workflow_history?: unknown;
  last_action?: string | null;
  allowed_actions?: AssetRegisterWorkflowAction[];
}

/**
 * body ของ preview — ค่าที่กำหนดยอด · backend ไม่เขียนข้อมูล
 * `quantity` ไม่ส่ง = ทั้งจำนวนที่เหลือ (ชิ้นเดี่ยวต้องจำหน่ายทั้งชิ้น)
 */
export interface AssetDisposalPreviewPayload {
  disposal_date: string;
  disposal_type: AssetDisposalType;
  asset_id: string;
  quantity?: number | null;
  sale_amount?: number | null;
  vat_rate?: number | null;
  cash_account_id?: string | null;
  gain_loss_account_id?: string | null;
}

/** body ของ create / update — update ต้องส่ง `doc_version` ที่อ่านมา ฟิลด์ที่ไม่ส่งคงค่าเดิม */
export interface AssetDisposalPayload extends AssetDisposalPreviewPayload {
  doc_version?: number;
  doc_date: string;
  description?: string | null;
}

/** บรรทัด JV ที่จะเกิด — เป็น null ทั้งก้อนเมื่อบัญชียังไม่ครบ (ดู `lines_error`) */
export interface AssetDisposalPreviewLine {
  sequence_no: number;
  chart_of_accounts_id: string;
  cost_center_id: string | null;
  debit: Amount;
  credit: Amount;
  description: string | null;
}

export interface AssetDisposalPreview extends AssetDisposalAssetFields {
  asset_id: string;
  asset_no: string;
  quantity: number;
  remain_qty: number;
  /** จำหน่ายทั้งจำนวนที่เหลือ */
  is_full: boolean;
  sale_amount: Amount;
  vat_amount: Amount;
  cost_out: Amount;
  accum_before_out: Amount;
  /** ค่าเสื่อมของเดือนก่อนหน้าที่ยังไม่ถูกคิด */
  catch_up: Amount;
  /** ค่าเสื่อมของเดือนที่จำหน่าย ถึงวันก่อนวันขาย */
  partial_month: Amount;
  depreciation_to_date: Amount;
  accum_dep_out: Amount;
  nbv: Amount;
  gain_loss: Amount;
  lines: AssetDisposalPreviewLine[] | null;
  lines_error: string | null;
  /** รหัส catalog ของ `lines_error` — backend เก่ายังไม่ส่ง */
  lines_error_code?: string | null;
  /** `account_key` บอกว่าบัญชีไหนขาด (dep_expense · accum_dep · asset_cost · cash · gain_loss · output_vat) */
  lines_error_params?: Record<string, string | number> | null;
}

async function readDisposal(url: string) {
  const response = await httpClient.get(url);
  if (!response.ok)
    throw await ApiError.from(response, "Unable to load asset disposals");
  return response.json();
}

export function useAssetDisposals(params: ParamsDto) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "list", params],
    enabled: !!bu,
    queryFn: async (): Promise<PaginatedResponse<AssetDisposalDocument>> => {
      const body = await readDisposal(
        buildUrl(API_ENDPOINTS.ASSET_DISPOSAL(bu!), params),
      );
      if (!Array.isArray(body.data) || typeof body.paginate?.total !== "number")
        throw new Error("Invalid asset disposal list response");
      return body;
    },
  });
}

export function useAssetDisposalDocument(id?: string) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "document", id],
    enabled: !!bu && !!id,
    queryFn: async (): Promise<AssetDisposalDocument> => {
      const body = await readDisposal(
        `${API_ENDPOINTS.ASSET_DISPOSAL(bu!)}/${encodeURIComponent(id!)}`,
      );
      if (body.data?.id !== id)
        throw new Error("Invalid asset disposal response");
      return body.data;
    },
  });
}

/**
 * ยอด + บรรทัด JV ที่จะเกิด โดยไม่บันทึก · `body` = null ปิดการยิง
 * ผู้เรียกต้อง debounce `body` เอง · error 409 (มี Depreciation Run ของเดือนนั้นหรือหลังจากนั้นที่ post แล้ว)
 * ถูกโยนเป็น `ApiError` ที่ `serverMessage` บอกให้ void Run ก่อน — หน้าจอต้องโชว์ข้อความนี้
 */
export function useAssetDisposalPreview(
  body: AssetDisposalPreviewPayload | null,
) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "preview", body],
    enabled: !!bu && !!body,
    retry: false,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<AssetDisposalPreview> => {
      const response = await httpClient.post(
        `${API_ENDPOINTS.ASSET_DISPOSAL(bu!)}/preview`,
        body,
      );
      if (!response.ok)
        throw await ApiError.from(response, "Unable to preview the disposal");
      const json = await response.json();
      if (!json.data) throw new Error("Invalid asset disposal preview");
      return json.data;
    },
  });
}

export function useCreateAssetDisposal() {
  return useApiMutation<AssetDisposalPayload, { data: { id: string } }>({
    mutationFn: (body, bu) =>
      httpClient.post(API_ENDPOINTS.ASSET_DISPOSAL(bu), body),
    invalidateKeys: [
      QUERY_KEY,
      ASSET_QUERY_KEYS.register,
      ASSET_QUERY_KEYS.group,
    ],
    errorMessage: "Unable to create asset disposal",
    meta: { preferServerMessage: true },
  });
}

export function useUpdateAssetDisposal() {
  return useApiMutation<AssetDisposalPayload & { id: string }>({
    mutationFn: ({ id, ...body }, bu) =>
      httpClient.put(
        `${API_ENDPOINTS.ASSET_DISPOSAL(bu)}/${encodeURIComponent(id)}`,
        body,
      ),
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to update asset disposal",
    meta: { preferServerMessage: true },
  });
}

/**
 * บันทึกไฟล์แนบทันที (ลิสต์เต็ม) แยกจากปุ่ม Save — ใช้ได้ทุกสถานะยกเว้น void
 * ไม่เพิ่ม doc_version ฝั่ง backend ฟอร์ม draft ที่เปิดค้างจึงยังกด Save ได้
 */
export function useSyncAssetDisposalAttachments() {
  return useApiMutation<{ id: string; attachments: ApAttachment[] }>({
    mutationFn: ({ id, attachments }, bu) =>
      httpClient.put(
        `${API_ENDPOINTS.ASSET_DISPOSAL(bu)}/${encodeURIComponent(id)}/attachments`,
        { attachments },
      ),
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to save attachments",
    meta: { preferServerMessage: true },
  });
}

export function useDeleteAssetDisposal() {
  return useApiMutation<string>({
    mutationFn: (id, bu) =>
      httpClient.delete(
        `${API_ENDPOINTS.ASSET_DISPOSAL(bu)}/${encodeURIComponent(id)}`,
      ),
    invalidateKeys: [
      QUERY_KEY,
      ASSET_QUERY_KEYS.register,
      ASSET_QUERY_KEYS.group,
    ],
    errorMessage: "Unable to delete asset disposal",
    meta: { preferServerMessage: true },
  });
}

export type AssetDisposalAction =
  "submit" | "void" | "approve" | "review" | "reject";

export function useAssetDisposalAction() {
  return useApiMutation<{
    id: string;
    action: AssetDisposalAction;
    doc_version?: number;
    reason?: string;
    /** review (send back) only: target workflow stage name */
    stage?: string;
  }>({
    mutationFn: ({ id, action, ...body }, bu) =>
      httpClient.post(
        `${API_ENDPOINTS.ASSET_DISPOSAL(bu)}/${encodeURIComponent(id)}/${action}`,
        body,
      ),
    invalidateKeys: [
      QUERY_KEY,
      ASSET_QUERY_KEYS.register,
      ASSET_QUERY_KEYS.group,
    ],
    errorMessage: "Unable to update asset disposal status",
    meta: { preferServerMessage: true },
  });
}

/** stage ที่ส่งกลับได้ — โหลดเฉพาะตอนเปิด dialog ส่งกลับ */
export function useAssetDisposalPreviousStages(
  id: string | undefined,
  enabled: boolean,
) {
  const bu = useBuCode();
  return useQuery<{ key: string; name: string }[]>({
    queryKey: [QUERY_KEYS.ASSET_DISPOSAL_PREVIOUS_STAGES, bu, id],
    queryFn: async () => {
      const body = await readDisposal(
        API_ENDPOINTS.ASSET_DISPOSAL_PREVIOUS_STAGES(bu!, id!),
      );
      return Object.entries(body.data ?? {}).map(([key, name]) => ({
        key,
        name: name as string,
      }));
    },
    enabled: !!bu && !!id && enabled,
  });
}

/** ชิ้นที่หมดอายุแล้วและยังไม่มีใบจำหน่ายค้าง — แถวของ Batch Disposal */
export interface ExpiredDisposalCandidate {
  asset_id: string;
  asset_no: string;
  name: string;
  category_code: string | null;
  category_name: string | null;
  asset_group_name: string | null;
  /** YYYY-MM-DD = วันเริ่มคิดค่าเสื่อม (หรือวันที่ได้มา) + อายุใช้งาน */
  expired_date: string;
  remain_qty: number;
  cost: Amount;
  accum_dep: Amount;
  nbv: Amount;
}

/** ช่วงวันหมดอายุ (รวมปลายทั้งสองข้าง) · `from` ว่าง = ทุกชิ้นที่หมดอายุไม่เกิน `to` */
export interface ExpiredDisposalRange {
  from?: string;
  to: string;
}

export function useExpiredDisposalCandidates(
  range: ExpiredDisposalRange | null,
) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "expired-candidates", range],
    enabled: !!bu && !!range,
    queryFn: async (): Promise<ExpiredDisposalCandidate[]> => {
      const qs = new URLSearchParams({ to: range!.to });
      if (range!.from) qs.set("from", range!.from);
      const body = await readDisposal(
        `${API_ENDPOINTS.ASSET_DISPOSAL(bu!)}/expired-candidates?${qs.toString()}`,
      );
      // backend ห่อรายการไว้ที่ data.data (service คืน `{ data: [...] }` แล้ว gateway ห่ออีกชั้น)
      const list = Array.isArray(body.data) ? body.data : body.data?.data;
      if (!Array.isArray(list))
        throw new Error("Invalid expired asset response");
      return list;
    },
  });
}

/** body ของ Batch Disposal — ค่าร่วมทุกใบ · backend สร้าง draft ใบละชิ้น จำนวน = คงเหลือ ทั้งชุดหรือไม่สร้างเลย */
export interface AssetDisposalBatchPayload {
  asset_ids: string[];
  disposal_type: AssetDisposalType;
  doc_date: string;
  disposal_date: string;
  sale_amount: number;
  vat_rate: number;
  cash_account_id: string | null;
  gain_loss_account_id: string | null;
  description: string | null;
}

export interface AssetDisposalBatchResult {
  created: { id: string; doc_no: string; asset_id: string }[];
}

export function useCreateAssetDisposalBatch() {
  return useApiMutation<
    AssetDisposalBatchPayload,
    { data: AssetDisposalBatchResult }
  >({
    mutationFn: (body, bu) =>
      httpClient.post(`${API_ENDPOINTS.ASSET_DISPOSAL(bu)}/batch`, body),
    invalidateKeys: [
      QUERY_KEY,
      ASSET_QUERY_KEYS.register,
      ASSET_QUERY_KEYS.group,
    ],
    errorMessage: "Unable to create the disposal documents",
    meta: { preferServerMessage: true },
  });
}
