import { useApiMutation } from "@/hooks/use-api-mutation";
import { httpClient } from "@/lib/http-client";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { QUERY_KEYS } from "@/constant/query-keys";

/**
 * ทำเครื่องหมายว่าใบสั่งซื้อถึงผู้ขายแล้วโดยไม่ผ่านอีเมล (พิมพ์ยื่นให้ · แฟกซ์ · โทรศัพท์)
 * — `POST .../purchase-orders/{id}/mark-sent` เปลี่ยนสถานะ approved → sent_or_print
 * และเขียน activity "Marked as sent to vendor"
 *
 * ต้องมีสิทธิ์ `procurement.purchase_order.send` (ไม่มี = 403) · ใบที่ไม่ใช่ approved
 * หรือถูกเปลี่ยนสถานะไปก่อน = 422 ทั้งสองกรณีเข้า error toast มาตรฐานผ่าน
 * `<ApiErrorToaster />` · invalidate `PURCHASE_ORDERS` ครอบทั้ง list และ detail
 * (`[PURCHASE_ORDERS, buCode, id]`) จึงรีเฟรชสถานะทั้งกรณีสำเร็จและ 422
 *
 * @param id - PO id
 * @returns UseMutationResult ไม่มี payload
 * @example
 * const markSent = usePoMarkSent(purchaseOrder.id);
 * markSent.mutate(undefined, { onSuccess: () => toast.success(...) });
 */
export function usePoMarkSent(id: string) {
  return useApiMutation<void, unknown>({
    mutationFn: (_data, buCode) =>
      httpClient.post(API_ENDPOINTS.PURCHASE_ORDER_MARK_SENT(buCode, id)),
    invalidateKeys: [
      QUERY_KEYS.PURCHASE_ORDERS,
      QUERY_KEYS.ACTIVITY_LOGS_BY_RECORD,
    ],
    errorMessage: "Failed to mark purchase order as sent",
  });
}
