import { useQuery } from "@tanstack/react-query";
import { createCommentCrud } from "@/hooks/use-comment-crud";
import { useBuCode } from "@/hooks/use-bu-code";
import { useApiMutation, removeFromListById } from "@/hooks/use-api-mutation";
import { useXlsxExport, type XlsxColumn } from "@/hooks/use-xlsx-export";
import { httpClient } from "@/lib/http-client";
import { ApiError, ERROR_CODES } from "@/lib/api-error";
import { buildUrl } from "@/lib/build-query-string";
import { QUERY_KEYS } from "@/constant/query-keys";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import type {
  GoodsReceiveNote,
  CreateGrnDto,
  GrnProductItem,
  GrnLocationItem,
  GrnStockMovement,
} from "@/types/goods-receive-note";
import type { ParamsDto, PaginatedResponse } from "@/types/params";
import { keepSameBu } from "@/lib/keep-same-bu";
import { CACHE_DYNAMIC, CACHE_NORMAL } from "@/lib/cache-config";

/**
 * Hook ดึงรายการ Goods Receive Note ตาม business unit ปัจจุบัน
 * รองรับ filter/pagination/search ผ่าน ParamsDto และใช้ CACHE_DYNAMIC
 * (staleTime 1 นาที) เพราะสถานะ GRN เปลี่ยนบ่อย จะไม่ fetch จนกว่า buCode จะพร้อม
 * @param params - พารามิเตอร์สำหรับ filter/pagination
 * @param options - ตัวเลือก enabled สำหรับเปิด/ปิด query
 * @returns ผลลัพธ์ useQuery แบบ paginate ของ GoodsReceiveNote
 * @example
 * const { data, isLoading } = useGoodsReceiveNote({ page: 1, perpage: 20 });
 */
export function useGoodsReceiveNote(
  params?: ParamsDto,
  options?: { enabled?: boolean; keepPrevious?: boolean },
) {
  const buCode = useBuCode();

  return useQuery<PaginatedResponse<GoodsReceiveNote>>({
    queryKey: [QUERY_KEYS.GOODS_RECEIVE_NOTES, buCode, params],
    queryFn: async () => {
      const url = buildUrl(API_ENDPOINTS.GOODS_RECEIVE_NOTE(buCode!), params);
      const res = await httpClient.get(url);
      if (!res.ok)
        throw await ApiError.from(res, "Failed to fetch goods receive notes");
      return res.json();
    },
    ...CACHE_DYNAMIC,
    enabled: !!buCode && (options?.enabled ?? true),
    placeholderData: options?.keepPrevious ? keepSameBu(buCode) : undefined,
  });
}

/**
 * Hook ดึงรายการ GRN เฉพาะของ vendor ที่ระบุ
 * ใช้ cache dynamic และจะไม่ fetch จนกว่าจะมี buCode และ vendorId พร้อม
 * @param vendorId - id ของ vendor
 * @param params - พารามิเตอร์สำหรับ filter/pagination
 * @returns ผลลัพธ์ useQuery แบบ paginate ของ GoodsReceiveNote
 * @example
 * const { data } = useGoodsReceiveNoteByVendor(vendorId, { page: 1 });
 */
export function useGoodsReceiveNoteByVendor(
  vendorId: string | undefined,
  params?: ParamsDto,
) {
  const buCode = useBuCode();

  return useQuery<PaginatedResponse<GoodsReceiveNote>>({
    queryKey: [
      QUERY_KEYS.GOODS_RECEIVE_NOTES_BY_VENDOR,
      buCode,
      vendorId,
      params,
    ],
    queryFn: async () => {
      const url = buildUrl(
        API_ENDPOINTS.GOODS_RECEIVE_NOTE_BY_VENDOR(buCode!, vendorId!),
        params,
      );
      const res = await httpClient.get(url);
      if (!res.ok)
        throw await ApiError.from(
          res,
          "Failed to fetch goods receive notes by vendor",
        );
      return res.json();
    },
    enabled: !!buCode && !!vendorId,
    ...CACHE_DYNAMIC,
  });
}

/**
 * Hook ดึงรายการ GRN ของ vendor ที่สามารถออก Credit Note ได้
 * เรียก endpoint `/good-received-note/vendor/:vendor_id/cn` (filter เฉพาะ GRN ที่ commit/saved และยังไม่ credit เต็มจำนวน)
 * ใช้ cache dynamic และจะไม่ fetch จนกว่าจะมี buCode และ vendorId พร้อม
 * @param vendorId - id ของ vendor
 * @param params - พารามิเตอร์สำหรับ filter/pagination
 * @returns ผลลัพธ์ useQuery แบบ paginate ของ GoodsReceiveNote
 * @example
 * const { data } = useGoodsReceiveNoteByVendorForCn(vendorId, { page: 1 });
 */
export function useGoodsReceiveNoteByVendorForCn(
  vendorId: string | undefined,
  params?: ParamsDto,
  options?: { enabled?: boolean },
) {
  const buCode = useBuCode();

  return useQuery<PaginatedResponse<GoodsReceiveNote>>({
    queryKey: [
      QUERY_KEYS.GOODS_RECEIVE_NOTES_BY_VENDOR_FOR_CN,
      buCode,
      vendorId,
      params,
    ],
    queryFn: async () => {
      const url = buildUrl(
        API_ENDPOINTS.GOODS_RECEIVE_NOTE_BY_VENDOR_FOR_CN(buCode!, vendorId!),
        params,
      );
      const res = await httpClient.get(url);
      if (!res.ok)
        throw await ApiError.from(
          res,
          "Failed to fetch goods receive notes by vendor for CN",
        );
      return res.json();
    },
    enabled: !!buCode && !!vendorId && (options?.enabled ?? true),
    ...CACHE_DYNAMIC,
  });
}

/**
 * Hook ดึงรายการ product ที่อยู่ในรายละเอียดของ GRN ที่ระบุ
 * ใช้สำหรับ lookup สินค้าในฟอร์ม CN/PR/RP (คืนเฉพาะ product ที่ถูกรับเข้าแล้ว)
 * ใช้ CACHE_NORMAL และจะไม่ fetch จนกว่า buCode และ grnId จะพร้อม
 * @param grnId - id ของ GRN
 * @param params - พารามิเตอร์ pagination/search
 * @returns ผลลัพธ์ useQuery แบบ paginate ของ Product
 * @example
 * const { data } = useGrnProducts(grnId, { search });
 */
export function useGrnProducts(grnId: string | undefined, params?: ParamsDto) {
  const buCode = useBuCode();

  return useQuery<PaginatedResponse<GrnProductItem>>({
    queryKey: [QUERY_KEYS.GOODS_RECEIVE_NOTE_PRODUCTS, buCode, grnId, params],
    queryFn: async () => {
      const url = buildUrl(
        API_ENDPOINTS.GOODS_RECEIVE_NOTE_PRODUCTS(buCode!, grnId!),
        params,
      );
      const res = await httpClient.get(url);
      if (!res.ok)
        throw await ApiError.from(res, "Failed to fetch GRN products");
      return res.json();
    },
    enabled: !!buCode && !!grnId,
    ...CACHE_NORMAL,
  });
}

/**
 * Hook ดึงรายการ location ของ product ที่อยู่ใน GRN ที่ระบุ
 * cascading: grnId → productId → locations ที่รับเข้าของ product นั้น
 * ใช้ CACHE_NORMAL และจะไม่ fetch จนกว่าทุก param จะพร้อม
 * @param grnId - id ของ GRN
 * @param productId - id ของ product
 * @param params - พารามิเตอร์ pagination/search
 * @returns ผลลัพธ์ useQuery แบบ paginate ของ Location
 * @example
 * const { data } = useGrnProductLocations(grnId, productId);
 */
export function useGrnProductLocations(
  grnId: string | undefined,
  productId: string | undefined,
  params?: ParamsDto,
) {
  const buCode = useBuCode();

  return useQuery<PaginatedResponse<GrnLocationItem>>({
    queryKey: [
      QUERY_KEYS.GOODS_RECEIVE_NOTE_PRODUCT_LOCATIONS,
      buCode,
      grnId,
      productId,
      params,
    ],
    queryFn: async () => {
      const url = buildUrl(
        API_ENDPOINTS.GOODS_RECEIVE_NOTE_PRODUCT_LOCATIONS(
          buCode!,
          grnId!,
          productId!,
        ),
        params,
      );
      const res = await httpClient.get(url);
      if (!res.ok)
        throw await ApiError.from(res, "Failed to fetch GRN product locations");
      return res.json();
    },
    enabled: !!buCode && !!grnId && !!productId,
    ...CACHE_NORMAL,
  });
}

/**
 * Hook ดึงรายการ location ที่อยู่ในรายละเอียดของ GRN ที่ระบุ
 * ใช้สำหรับ lookup คลังในฟอร์ม CN/PR/RP (คืนเฉพาะ location ที่รับเข้าแล้ว)
 * ใช้ CACHE_NORMAL และจะไม่ fetch จนกว่า buCode และ grnId จะพร้อม
 * @param grnId - id ของ GRN
 * @param params - พารามิเตอร์ pagination/search
 * @returns ผลลัพธ์ useQuery แบบ paginate ของ Location
 * @example
 * const { data } = useGrnLocations(grnId, { search });
 */
export function useGrnLocations(grnId: string | undefined, params?: ParamsDto) {
  const buCode = useBuCode();

  return useQuery<PaginatedResponse<GrnLocationItem>>({
    queryKey: [QUERY_KEYS.GOODS_RECEIVE_NOTE_LOCATIONS, buCode, grnId, params],
    queryFn: async () => {
      const url = buildUrl(
        API_ENDPOINTS.GOODS_RECEIVE_NOTE_LOCATIONS(buCode!, grnId!),
        params,
      );
      const res = await httpClient.get(url);
      if (!res.ok)
        throw await ApiError.from(res, "Failed to fetch GRN locations");
      return res.json();
    },
    enabled: !!buCode && !!grnId,
    ...CACHE_NORMAL,
  });
}

/**
 * Hook ดึงรายการ product ของ location ที่อยู่ใน GRN ที่ระบุ
 * cascading: grnId → locationId → products ที่รับเข้าของ location นั้น
 * ใช้ CACHE_NORMAL และจะไม่ fetch จนกว่าทุก param จะพร้อม
 * @param grnId - id ของ GRN
 * @param locationId - id ของ location
 * @param params - พารามิเตอร์ pagination/search
 * @returns ผลลัพธ์ useQuery แบบ paginate ของ Product
 * @example
 * const { data } = useGrnLocationProducts(grnId, locationId);
 */
export function useGrnLocationProducts(
  grnId: string | undefined,
  locationId: string | undefined,
  params?: ParamsDto,
) {
  const buCode = useBuCode();

  return useQuery<PaginatedResponse<GrnProductItem>>({
    queryKey: [
      QUERY_KEYS.GOODS_RECEIVE_NOTE_LOCATION_PRODUCTS,
      buCode,
      grnId,
      locationId,
      params,
    ],
    queryFn: async () => {
      const url = buildUrl(
        API_ENDPOINTS.GOODS_RECEIVE_NOTE_LOCATION_PRODUCTS(
          buCode!,
          grnId!,
          locationId!,
        ),
        params,
      );
      const res = await httpClient.get(url);
      if (!res.ok)
        throw await ApiError.from(res, "Failed to fetch GRN location products");
      return res.json();
    },
    enabled: !!buCode && !!grnId && !!locationId,
    ...CACHE_NORMAL,
  });
}

/**
 * Hook ดึงข้อมูล GRN ตาม id แบบเดี่ยว
 * Unwrap data จาก response และจะไม่ fetch จนกว่า buCode และ id จะพร้อม
 * @param id - id ของ GRN
 * @returns ผลลัพธ์ useQuery ของ GoodsReceiveNote
 * @example
 * const { data: grn } = useGoodsReceiveNoteById(params.id);
 */
export function useGoodsReceiveNoteById(id: string | undefined) {
  const buCode = useBuCode();

  return useQuery<GoodsReceiveNote>({
    queryKey: [QUERY_KEYS.GOODS_RECEIVE_NOTES, buCode, id],
    queryFn: async () => {
      const res = await httpClient.get(
        `${API_ENDPOINTS.GOODS_RECEIVE_NOTE(buCode!)}/${id}`,
      );
      if (!res.ok)
        throw await ApiError.from(res, "Failed to fetch goods receive note");
      const json = await res.json();
      return json.data;
    },
    ...CACHE_DYNAMIC,
    enabled: !!buCode && !!id,
  });
}

export function useCreateGoodsReceiveNote() {
  return useApiMutation<CreateGrnDto>({
    mutationFn: (data, buCode) =>
      httpClient.post(API_ENDPOINTS.GOODS_RECEIVE_NOTE(buCode), data),
    invalidateKeys: [QUERY_KEYS.GOODS_RECEIVE_NOTES],
    errorMessage: "Failed to create goods receive note",
  });
}

export function useUpdateGoodsReceiveNote() {
  return useApiMutation<CreateGrnDto & { id: string }>({
    mutationFn: ({ id, ...data }, buCode) =>
      httpClient.patch(
        `${API_ENDPOINTS.GOODS_RECEIVE_NOTE(buCode)}/${id}`,
        data,
      ),
    invalidateKeys: [QUERY_KEYS.GOODS_RECEIVE_NOTES],
    errorMessage: "Failed to update goods receive note",
  });
}

export function useDeleteGoodsReceiveNote() {
  return useApiMutation<string>({
    mutationFn: (id, buCode) =>
      httpClient.delete(`${API_ENDPOINTS.GOODS_RECEIVE_NOTE(buCode)}/${id}`),
    invalidateKeys: [QUERY_KEYS.GOODS_RECEIVE_NOTES],
    errorMessage: "Failed to delete goods receive note",
    optimisticList: {
      queryKeyPrefix: [QUERY_KEYS.GOODS_RECEIVE_NOTES],
      updater: removeFromListById,
    },
  });
}

export function useSaveGoodsReceiveNote() {
  return useApiMutation<string>({
    mutationFn: (id, buCode) =>
      httpClient.patch(
        `${API_ENDPOINTS.GOODS_RECEIVE_NOTE(buCode)}/${id}/save`,
      ),
    invalidateKeys: [QUERY_KEYS.GOODS_RECEIVE_NOTES],
    errorMessage: "Failed to save goods receive note",
  });
}

export function useCommitGoodsReceiveNote() {
  return useApiMutation<{ id: string; doc_version: number }>({
    // ส่ง body { doc_version } — backend commit ต้องการ object (ไม่งั้น 400
    // "(root): Required (expected object, received undefined)") เหมือน CN submit
    mutationFn: ({ id, doc_version }, buCode) =>
      httpClient.patch(
        `${API_ENDPOINTS.GOODS_RECEIVE_NOTE(buCode)}/${id}/commit`,
        { doc_version },
      ),
    invalidateKeys: [QUERY_KEYS.GOODS_RECEIVE_NOTES],
    errorMessage: "Failed to confirm goods receive note",
  });
}

export function useVoidGoodsReceiveNote() {
  return useApiMutation<string>({
    mutationFn: (id, buCode) =>
      httpClient.delete(
        `${API_ENDPOINTS.GOODS_RECEIVE_NOTE(buCode)}/${id}/void`,
      ),
    invalidateKeys: [QUERY_KEYS.GOODS_RECEIVE_NOTES],
    errorMessage: "Failed to void goods receive note",
  });
}

// --- Comments ---

export const grnCommentCrud = createCommentCrud({
  queryKey: QUERY_KEYS.GOODS_RECEIVE_NOTE_COMMENTS,
  commentEndpoint: API_ENDPOINTS.GOODS_RECEIVE_NOTE_COMMENT,
  idFieldName: "good_received_note_id",
  label: "goods receive note",
});

export const useGoodsReceiveNoteComments = grnCommentCrud.useComments;
export const useCreateGrnComment = grnCommentCrud.useCreate;
export const useUpdateGrnComment = grnCommentCrud.useUpdate;
export const useDeleteGrnComment = grnCommentCrud.useDelete;

// --- Export ---

interface ExportGoodsReceiveNoteArgs {
  params?: ParamsDto;
  columns: XlsxColumn<GoodsReceiveNote>[];
}

export function useExportGoodsReceiveNote() {
  const buCode = useBuCode();
  const { exportToXlsx, isExporting } = useXlsxExport();

  const exportGoodsReceiveNote = async ({
    params,
    columns,
  }: ExportGoodsReceiveNoteArgs) => {
    if (!buCode)
      throw new ApiError(ERROR_CODES.VALIDATION_ERROR, "Missing buCode");
    return exportToXlsx<GoodsReceiveNote>({
      fetch: async () => {
        const url = buildUrl(API_ENDPOINTS.GOODS_RECEIVE_NOTE(buCode), params);
        const res = await httpClient.get(url);
        if (!res.ok)
          throw await ApiError.from(res, "Failed to fetch goods receive notes");
        const json = await res.json();
        return json.data ?? [];
      },
      columns,
      sheetName: "Goods Receive Notes",
      fileNamePrefix: "goods-receive-note",
    });
  };

  return { exportGoodsReceiveNote, isExporting };
}

/**
 * การเคลื่อนไหวสต๊อกของใบรับสินค้า — ยิงตอนคอมโพเนนต์ในแท็บ Stock mount เท่านั้น
 *
 * Radix ถอด `TabsContent` ที่ไม่ได้เลือกออกจาก DOM ตาราง (และ hook นี้) จึงเกิด
 * ตอนกดแท็บ ไม่ใช่ตอนเปิดฟอร์ม · `enabled` ยังกันอีกชั้นสำหรับใบที่ยังไม่ commit
 * เพราะก่อนนั้นของยังไม่เข้าคลัง ยิงไปก็ได้ใบเปล่า
 *
 * @param grnId - รหัสใบรับสินค้า (ใบใหม่ที่ยังไม่บันทึกไม่มี id → ไม่ยิง)
 * @param options.enabled - default `true`
 */
export function useGrnStockMovements(
  grnId: string | undefined,
  options?: { enabled?: boolean },
) {
  const buCode = useBuCode();

  return useQuery<GrnStockMovement>({
    queryKey: [QUERY_KEYS.GOODS_RECEIVE_NOTE_STOCK_MOVEMENTS, buCode, grnId],
    queryFn: async () => {
      const res = await httpClient.get(
        API_ENDPOINTS.GOODS_RECEIVE_NOTE_STOCK_MOVEMENTS(buCode!, grnId!),
      );
      if (!res.ok)
        throw await ApiError.from(res, "Failed to fetch stock movements");
      const json = await res.json();
      return json.data as GrnStockMovement;
    },
    enabled: !!buCode && !!grnId && (options?.enabled ?? true),
    ...CACHE_DYNAMIC,
  });
}
