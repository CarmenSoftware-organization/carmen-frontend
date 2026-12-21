import { useQuery } from "@tanstack/react-query";
import { useBuCode } from "@/hooks/use-bu-code";
import { httpClient } from "@/lib/http-client";
import { ApiError } from "@/lib/api-error";
import { buildUrl } from "@/lib/build-query-string";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { QUERY_KEYS } from "@/constant/query-keys";
import { CACHE_NORMAL } from "@/lib/cache-config";
import type { PaginatedResponse } from "@/types/params";
import type {
  ProductHistoryQuery,
  ProductHistoryRow,
} from "@/types/product-history";

/**
 * เอกสารที่ใช้สินค้านี้ทีละหน้า (แท็บ History ของหน้าสินค้า)
 *
 * backend กรองชนิดเอกสารตามสิทธิ์ของผู้ใช้เอง — ชนิดที่ไม่มีสิทธิ์ดูจะไม่มาเลย
 * ตัวกรองของผู้ใช้ไปเป็น `filter=doc_type:a,b` · `start_at` / `end_at` · `sort=doc_date:asc|desc`
 *
 * @param productId - id สินค้า (ยังไม่มี = ไม่ยิง)
 * @param query - หน้า ขนาดหน้า ชนิดเอกสาร ช่วงวันที่ และทิศการเรียง
 */
export function useProductHistory(
  productId: string | undefined,
  query: ProductHistoryQuery,
) {
  const buCode = useBuCode();
  const { page, perpage, docTypes, startAt, endAt, sort } = query;
  return useQuery<PaginatedResponse<ProductHistoryRow>, ApiError>({
    queryKey: [
      QUERY_KEYS.PRODUCT_DOCUMENT_HISTORY,
      buCode,
      productId,
      page,
      perpage,
      docTypes.join(","),
      startAt ?? "",
      endAt ?? "",
      sort,
    ],
    queryFn: async () => {
      const url = buildUrl(
        API_ENDPOINTS.PRODUCT_DOCUMENT_HISTORY(buCode!, productId!),
        {
          page,
          perpage,
          sort: `doc_date:${sort}`,
          filter: docTypes.length
            ? `doc_type:${docTypes.join(",")}`
            : undefined,
          start_at: startAt,
          end_at: endAt,
        },
      );
      const res = await httpClient.get(url);
      if (!res.ok) {
        throw await ApiError.from(res, "Failed to load product history");
      }
      return res.json();
    },
    enabled: !!buCode && !!productId,
    // เปลี่ยนหน้า/ตัวกรองแล้วคงแถวเดิมไว้ระหว่างรอ ตารางจะไม่กระพริบเป็นว่าง
    // (เฉพาะสินค้าตัวเดิม — สินค้าอื่นต้องไม่เห็นแถวของตัวก่อนหน้า)
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === productId ? previous : undefined,
    ...CACHE_NORMAL,
  });
}
