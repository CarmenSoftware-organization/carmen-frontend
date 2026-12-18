import { useQuery } from "@tanstack/react-query";
import { useBuCode } from "@/hooks/use-bu-code";
import { httpClient } from "@/lib/http-client";
import { ApiError } from "@/lib/api-error";
import { buildUrl } from "@/lib/build-query-string";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { QUERY_KEYS } from "@/constant/query-keys";
import { CACHE_NORMAL } from "@/lib/cache-config";
import type { PaginatedResponse } from "@/types/params";
import type { ProductHistoryRow } from "@/types/product-history";

/**
 * เอกสารที่ใช้สินค้านี้ทีละหน้า (แท็บ History ของหน้าสินค้า)
 *
 * backend กรองชนิดเอกสารตามสิทธิ์ของผู้ใช้เอง — ชนิดที่ไม่มีสิทธิ์ดูจะไม่มาเลย
 *
 * @param productId - id สินค้า (ยังไม่มี = ไม่ยิง)
 * @param page - หน้า เริ่มที่ 1
 * @param perpage - จำนวนแถวต่อหน้า
 */
export function useProductHistory(
  productId: string | undefined,
  page: number,
  perpage: number,
) {
  const buCode = useBuCode();
  return useQuery<PaginatedResponse<ProductHistoryRow>, ApiError>({
    queryKey: [
      QUERY_KEYS.PRODUCT_DOCUMENT_HISTORY,
      buCode,
      productId,
      page,
      perpage,
    ],
    queryFn: async () => {
      const url = buildUrl(
        API_ENDPOINTS.PRODUCT_DOCUMENT_HISTORY(buCode!, productId!),
        { page, perpage },
      );
      const res = await httpClient.get(url);
      if (!res.ok) {
        throw await ApiError.from(res, "Failed to load product history");
      }
      return res.json();
    },
    enabled: !!buCode && !!productId,
    // เปลี่ยนหน้าแล้วคงแถวหน้าเดิมไว้ระหว่างรอ ตารางจะไม่กระพริบเป็นว่าง
    // (เฉพาะสินค้าตัวเดิม — สินค้าอื่นต้องไม่เห็นแถวของตัวก่อนหน้า)
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === productId ? previous : undefined,
    ...CACHE_NORMAL,
  });
}
