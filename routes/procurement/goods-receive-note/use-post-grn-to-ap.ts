import { useApiMutation } from "@/hooks/use-api-mutation";
import { httpClient } from "@/lib/http-client";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { QUERY_KEYS } from "@/constant/query-keys";

/**
 * retry การ post GRN ไป AP (POST .../post-to-ap) — ยิงซ้ำได้ ไม่เกิดเอกสารซ้ำฝั่ง AP
 * สำเร็จแล้ว refetch ใบ GRN ให้แถบเตือนหายและแท็บ JV ขึ้น · error ขึ้น toast กลางของ MutationCache
 */
export function usePostGrnToAp(grnId: string) {
  return useApiMutation<void>({
    mutationFn: (_v, buCode) =>
      httpClient.post(API_ENDPOINTS.GRN_POST_TO_AP(buCode, grnId), {}),
    invalidateKeys: [QUERY_KEYS.GOODS_RECEIVE_NOTES],
    errorMessage: "Failed to post AP invoice",
  });
}
