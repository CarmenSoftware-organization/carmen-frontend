import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { useBuCode } from "@/hooks/use-bu-code";
import { ApiError } from "@/lib/api-error";
import { httpClient } from "@/lib/http-client";
import type { PeriodLedger } from "@/types/accounting-master";

/**
 * ปิด/เปิดงวดของ GL หรือโมดูล (AP / AR / Asset) — POST แล้ว refetch งวดทั้งหมด
 * โยน `ApiError` ให้ผู้เรียกแปลงข้อความด้วย `getUserErrorMessage`
 */
export function usePeriodAction() {
  const buCode = useBuCode();
  const queryClient = useQueryClient();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const run = useCallback(
    async (id: string, ledger: PeriodLedger, action: "close" | "reopen") => {
      if (!buCode) throw new Error("Select a business unit first");
      setPendingId(id);
      try {
        const url =
          ledger === "gl"
            ? `${API_ENDPOINTS.GL_PERIODS(buCode)}/${id}/${action}`
            : API_ENDPOINTS.GL_PERIOD_MODULE_ACTION(buCode, id, ledger, action);
        const res = await httpClient.post(url, {});
        if (!res.ok)
          throw await ApiError.from(
            res,
            `Unable to ${action} ${ledger} period`,
          );
        await queryClient.invalidateQueries({
          queryKey: ["accounting-master", "gl-periods", buCode],
        });
      } finally {
        setPendingId(null);
      }
    },
    [buCode, queryClient],
  );

  return { run, pendingId };
}
