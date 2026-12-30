import { useQuery } from "@tanstack/react-query";
import { useBuCode } from "@/hooks/use-bu-code";
import { httpClient } from "@/lib/http-client";
import { ApiError } from "@/lib/api-error";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { QUERY_KEYS } from "@/constant/query-keys";
import { CACHE_NORMAL } from "@/lib/cache-config";
import type { ProductHistorySummaryRow } from "@/types/product-history";

/**
 * จำนวนเอกสารแต่ละชนิดที่มีสินค้านี้ + วันที่ของใบล่าสุด (แท็บ History ของหน้าสินค้า)
 *
 * backend ส่งมาเฉพาะชนิดที่มีอย่างน้อยหนึ่งใบและผู้ใช้มีสิทธิ์ดู ไม่นับใบ draft
 *
 * @param productId - id สินค้า (ยังไม่มี = ไม่ยิง)
 */
export function useProductHistorySummary(productId: string | undefined) {
  const buCode = useBuCode();
  return useQuery<ProductHistorySummaryRow[], ApiError>({
    queryKey: [QUERY_KEYS.PRODUCT_DOCUMENT_SUMMARY, buCode, productId],
    queryFn: async () => {
      const res = await httpClient.get(
        API_ENDPOINTS.PRODUCT_DOCUMENT_SUMMARY(buCode!, productId!),
      );
      if (!res.ok) {
        throw await ApiError.from(res, "Failed to load product history");
      }
      const json = (await res.json()) as { data?: ProductHistorySummaryRow[] };
      return json.data ?? [];
    },
    enabled: !!buCode && !!productId,
    ...CACHE_NORMAL,
  });
}
