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
import { ASSET_QUERY_KEYS } from "@/routes/accounting/asset/asset-query-keys";
import type {
  AssetCategoryLeg,
  AssetCategoryLegKey,
  AssetDepreciationMethod,
} from "@/types/accounting-master";
import type { DimensionPayload } from "@/types/gl-dimension";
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

const QUERY_KEY = ASSET_QUERY_KEYS.register;

/** ชิ้นสินทรัพย์ (Asset No.) — ว่างจนกว่าใบจะ post */
export interface AssetRegisterUnit {
  id: string;
  asset_no: string;
  unit_no: number;
  status: AssetUnitStatus;
  cost: Amount;
  accum_dep: Amount;
  /** จำนวนคงเหลือของชิ้น (ล็อตลดลงเมื่อจำหน่ายบางส่วน) */
  remain_qty?: number | string | null;
  serial_no?: string | null;
  asset_group?: AssetUnitGroup | null;
}

export interface AssetUnitGroup {
  id: string;
  code: string;
  name: string;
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
  /** unit = หนึ่งชิ้นหนึ่ง Asset No. · lot = ล็อตเดียวถือจำนวน (ตัดจำหน่ายบางส่วนได้) */
  asset_category_tracking_mode?: "unit" | "lot";
  currency_code: string;
  base_currency_code: string;
  total_amount: Amount;
  base_total_amount: Amount;
  source_doc_ref?: string | null;
  /** วันที่ได้มา (ISO) — ฐานของวันสิ้นอายุ */
  acquire_date?: string | null;
  /** อายุเป็นปีเต็มจากหมวด — null = ไม่ใช่ปีเต็มหรือไม่คิดค่าเสื่อม */
  useful_life_years?: number | null;
  holder_name?: string | null;
  /** วันที่โอนย้ายล่าสุด (ISO) — null/ไม่มี = ยังไม่เคยโอน */
  last_transfer_date?: string | null;
  /** snapshot รหัส/ชื่อของ Asset Location / Asset Department ตอนบันทึก */
  department_code?: string | null;
  department_name?: string | null;
  location_code?: string | null;
  location_name?: string | null;
  /** ธงคิดค่าเสื่อมของหมวด (ส่งมากับรายการเสมอ) */
  calc_depre?: boolean;
  /** NBV (base) ของชิ้นที่ยังไม่จำหน่าย — null = ใบยังไม่ post หรือ void */
  nbv?: number | null;
  /** กลุ่มของชิ้นในใบ ไม่ซ้ำ เรียงตาม unit_no แรกที่มีกลุ่ม */
  groups?: AssetRegisterGroupRef[];
  /** รูปหลักสำหรับรูปย่อใน list · url เป็น presigned (หมดอายุ 1 ชม.) null เมื่อ presign ไม่สำเร็จ */
  primary_photo?: { id: string; url: string | null } | null;
}

/** รูปของใบ Register — url เป็น presigned (หมดอายุ 1 ชม.) */
export interface AssetRegisterPhoto {
  id: string;
  url: string | null;
  is_primary: boolean;
  sort_order: number;
}

/** รายการใน manifest ตามลำดับที่จะแสดง: `{ id }` = เก็บรูปเดิม · `{ file_index }` = ไฟล์ใหม่ลำดับที่ n ใน `images` */
export type AssetRegisterPhotoManifestItem =
  | { id: string; is_primary?: boolean }
  | { file_index: number; is_primary?: boolean };

/** จำนวนรูปสูงสุดต่อใบ — ตรงกับ backend */
export const ASSET_REGISTER_MAX_PHOTOS = 10;

/**
 * บันทึกแกลเลอรีทั้งชุดทันที (ทุกสถานะยกเว้น void) — ไม่ผูกกับปุ่ม Save ของใบ
 * `gallery: []` = ลบรูปทั้งหมด
 */
export function useSyncAssetRegisterPhotos() {
  return useApiMutation<{
    id: string;
    gallery: AssetRegisterPhotoManifestItem[];
    files: File[];
  }>({
    mutationFn: ({ id, gallery, files }, bu) => {
      const body = new FormData();
      body.append("gallery", JSON.stringify(gallery));
      for (const file of files) body.append("images", file);
      return httpClient.put(
        `${API_ENDPOINTS.ASSET_REGISTER_LIST(bu)}/${encodeURIComponent(id)}/photos`,
        body,
      );
    },
    // ใบ (document) และรูปย่อใน list รีเฟรชพร้อมกัน
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to save asset photos",
    meta: { preferServerMessage: true },
  });
}

export interface AssetRegisterGroupRef {
  id: string;
  code: string;
}

/** ยอด KPI ของทุกใบ posted ที่ตรงตัวกรอง (ไม่ใช่เฉพาะหน้าที่เห็น) — สกุลฐาน */
export interface AssetRegisterSummary {
  active_units: number;
  fully_depreciated_units: number;
  total_cost: number;
  total_accum_dep: number;
  total_nbv: number;
}

export interface AssetRegisterListResponse extends PaginatedResponse<AssetRegisterRow> {
  summary?: AssetRegisterSummary;
}

export interface AssetRegisterDocument extends AssetRegisterRow {
  /** รูปทั้งหมดของใบ เรียงตาม sort_order · backend เก่ายังไม่ส่ง */
  photos?: AssetRegisterPhoto[];
  created_by_id?: string | null;
  doc_version?: number | null;
  description?: string | null;
  unit_id?: string | null;
  unit_name?: string | null;
  unit?: { id: string; name: string } | null;
  /** @deprecated ฝั่ง backend ยังส่งมาเพื่อความเข้ากันได้ — FE ใช้ `useful_life_years` */
  useful_life_months?: number | null;
  depreciation_method: AssetDepreciationMethod;
  /** ธงคิดค่าเสื่อมของหมวด — ถ้า backend ไม่ส่ง FE ใช้ `depreciation_method !== "none"` */
  calc_depre?: boolean;
  invoice_date?: string | null;
  invoice_no?: string | null;
  vendor_name?: string | null;
  barcode?: string | null;
  specification?: string | null;
  asset_location_id?: string | null;
  asset_department_id?: string | null;
  legs?: Record<AssetCategoryLegKey, AssetCategoryLeg>;
  currency_id: string;
  exchange_rate: Amount;
  base_currency_id: string;
  unit_cost: Amount;
  base_unit_cost: Amount;
  salvage_value: Amount;
  opening_accum_dep: Amount;
  opening_as_of_date?: string | null;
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
 * (`exchange_rate: null` = เรตล่าสุดของสกุลเงิน) · อายุ ซาก วิธีและวันเริ่มคิดค่าเสื่อมไม่รับจากผู้เรียก
 * backend คัดลอกจากหมวดเสมอ · `legs` ที่ส่งจะแทนที่ทั้งขานั้น
 */
export interface AssetRegisterPayload {
  doc_version?: number;
  register_type: AssetRegisterType;
  code?: string | null;
  doc_date: string;
  name: string;
  description?: string | null;
  /** หน่วยนับ — `null` = ล้าง · ไม่ส่ง = คงค่าเดิม */
  unit_id?: string | null;
  source_doc_ref?: string | null;
  asset_category_id: string;
  quantity: number;
  acquire_date: string;
  invoice_date?: string | null;
  invoice_no?: string | null;
  vendor_name?: string | null;
  holder_name?: string | null;
  barcode?: string | null;
  specification?: string | null;
  asset_location_id: string;
  asset_department_id: string;
  legs?: Record<
    AssetCategoryLegKey,
    { cost_center_id: string | null; dimensions: DimensionPayload[] }
  >;
  currency_id?: string | null;
  exchange_rate?: number | null;
  unit_cost: number;
  opening_accum_dep?: number | null;
  opening_as_of_date?: string | null;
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
): Promise<AssetRegisterListResponse> {
  const body = await readRegister(
    buildUrl(API_ENDPOINTS.ASSET_REGISTER_LIST(bu), params),
  );
  if (!Array.isArray(body.data) || typeof body.paginate?.total !== "number")
    throw new Error("Invalid asset register list response");
  return body;
}

export function useAssetRegisters(
  params: ParamsDto,
  options?: { readonly enabled?: boolean },
) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "list", params],
    enabled: !!bu && (options?.enabled ?? true),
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
    invalidateKeys: [
      QUERY_KEY,
      ASSET_QUERY_KEYS.preRegister,
      ASSET_QUERY_KEYS.group,
    ],
    errorMessage: "Unable to delete asset register",
    meta: { preferServerMessage: true },
  });
}

/** แถวปลายทางของการ Copy — หนึ่งแถว = ฉบับร่างใหม่หนึ่งใบ (backend รับ 1–50 แถว) */
export interface AssetRegisterCopyRow {
  asset_location_id: string;
  asset_department_id: string;
  holder_name?: string | null;
}

/** จำนวนใบสูงสุดต่อการ Copy หนึ่งครั้ง — ตรงกับ backend */
export const ASSET_REGISTER_MAX_COPIES = 50;

export function useCopyAssetRegister() {
  return useApiMutation<
    { id: string; copies: AssetRegisterCopyRow[] },
    { data: { id: string; code: string }[] }
  >({
    mutationFn: ({ id, copies }, bu) =>
      httpClient.post(
        `${API_ENDPOINTS.ASSET_REGISTER_LIST(bu)}/${encodeURIComponent(id)}/copy`,
        { copies },
      ),
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to copy asset register",
    meta: { preferServerMessage: true },
  });
}

/** ข้อมูลย่อ Asset Location / Department ในประวัติการโอน */
export interface AssetTransferMasterRef {
  id: string;
  code: string;
  name: string;
}

/** หนึ่งรายการโอนย้ายของใบ Register — ต้นทางเป็น null ได้เมื่อใบไม่เคยมีค่าเดิม */
export interface AssetRegisterTransfer {
  id: string;
  asset_register_id: string;
  transfer_date: string;
  from_asset_location: AssetTransferMasterRef | null;
  to_asset_location: AssetTransferMasterRef;
  from_asset_department: AssetTransferMasterRef | null;
  to_asset_department: AssetTransferMasterRef;
  from_holder_name: string | null;
  to_holder_name: string | null;
  reason: string;
  created_at?: string | null;
  created_by_id?: string | null;
}

/** body การโอน — ทั้งใบ (ทุกชิ้น) ย้ายไปที่ใหม่ที่เดียว · CC/dimension ไม่เปลี่ยน */
export interface AssetRegisterTransferPayload {
  transfer_date: string;
  asset_location_id: string;
  asset_department_id: string;
  holder_name?: string | null;
  reason: string;
  doc_version?: number;
}

export function useAssetRegisterTransfers(id: string | undefined) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "transfers", id],
    enabled: !!bu && !!id,
    queryFn: async (): Promise<AssetRegisterTransfer[]> => {
      const body = await readRegister(
        `${API_ENDPOINTS.ASSET_REGISTER_LIST(bu!)}/${encodeURIComponent(id!)}/transfers`,
      );
      if (!Array.isArray(body.data))
        throw new Error("Invalid asset register transfers response");
      return body.data;
    },
  });
}

export function useTransferAssetRegister() {
  return useApiMutation<AssetRegisterTransferPayload & { id: string }>({
    mutationFn: ({ id, ...body }, bu) =>
      httpClient.post(
        `${API_ENDPOINTS.ASSET_REGISTER_LIST(bu)}/${encodeURIComponent(id)}/transfer`,
        body,
      ),
    // key ร่วมของโมดูล — ใบ (document) และประวัติโอน (transfers) รีเฟรชพร้อมกัน
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to transfer asset register",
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
    invalidateKeys: [
      QUERY_KEY,
      ASSET_QUERY_KEYS.preRegister,
      ASSET_QUERY_KEYS.group,
    ],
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

/** ความยาวสูงสุดของ Serial No. — ตรงกับ backend */
export const ASSET_SERIAL_MAX_LENGTH = 50;

/** หนึ่งแถวค่าเสื่อมของใบ — สกุลฐาน, `period_code` = "YYYY-NN" */
export interface AssetRegisterDepreciationLine {
  id: string;
  period_code: string;
  run_id: string;
  run_status: "posted" | "void";
  asset_id: string;
  asset_no: string;
  amount: number;
  accum_dep_before: number;
  accum_dep_after: number;
}

export interface AssetRegisterDepreciationPage {
  data: AssetRegisterDepreciationLine[];
  paginate: { total: number; page: number; perpage: number; pages: number };
}

/** โหลดเฉพาะตอนแท็บ active (`enabled`) */
export function useAssetRegisterDepreciationLines(
  id: string | undefined,
  page: number,
  perpage: number,
  enabled: boolean,
) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "depreciation-lines", id, page, perpage],
    enabled: !!bu && !!id && enabled,
    queryFn: async (): Promise<AssetRegisterDepreciationPage> => {
      const body = await readRegister(
        buildUrl(
          `${API_ENDPOINTS.ASSET_REGISTER_LIST(bu!)}/${encodeURIComponent(id!)}/depreciation-lines`,
          { page, perpage },
        ),
      );
      if (!Array.isArray(body.data) || typeof body.paginate?.total !== "number")
        throw new Error("Invalid asset register depreciation response");
      return body;
    },
  });
}

/** ใบจำหน่ายที่เกี่ยวกับใบนี้ — ไม่แบ่งหน้า */
export interface AssetRegisterDisposal {
  id: string;
  doc_no: string;
  disposal_date: string;
  disposal_type: "sale" | "write_off";
  asset_id: string;
  asset_no: string;
  quantity: number;
  sale_price: number;
  gain_loss: number;
  doc_status: AssetRegisterStatus;
}

export function useAssetRegisterDisposals(
  id: string | undefined,
  enabled: boolean,
) {
  const bu = useBuCode();
  return useQuery({
    queryKey: [QUERY_KEY, bu, "disposals", id],
    enabled: !!bu && !!id && enabled,
    queryFn: async (): Promise<AssetRegisterDisposal[]> => {
      const body = await readRegister(
        `${API_ENDPOINTS.ASSET_REGISTER_LIST(bu!)}/${encodeURIComponent(id!)}/disposals`,
      );
      if (!Array.isArray(body.data))
        throw new Error("Invalid asset register disposals response");
      return body.data;
    },
  });
}

/** แก้ Serial No. ของชิ้นเดียว — `null`/ว่าง = ล้างค่า · ใช้ได้กับใบ posted เท่านั้น (void → IMMUTABLE) */
export function useUpdateAssetUnitSerial() {
  return useApiMutation<{
    registerId: string;
    assetId: string;
    serial_no: string | null;
  }>({
    mutationFn: ({ registerId, assetId, serial_no }, bu) =>
      httpClient.patch(
        `${API_ENDPOINTS.ASSET_REGISTER_LIST(bu)}/${encodeURIComponent(registerId)}/units/${encodeURIComponent(assetId)}`,
        { serial_no },
      ),
    // key ร่วมของโมดูล — document (units[]) รีเฟรชหลังบันทึก
    invalidateKeys: [QUERY_KEY],
    errorMessage: "Unable to update serial number",
    meta: { preferServerMessage: true },
  });
}
