import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { useBuCode } from "@/hooks/use-bu-code";
import { ApiError } from "@/lib/api-error";
import { httpClient } from "@/lib/http-client";
import type { AccountingPeriodModule } from "@/types/accounting-master";

/**
 * ปิด/เปิดงวดของโมดูล AP / AR / Asset — POST แล้ว refetch งวดทั้งหมด
 * โยน `ApiError` ให้ผู้เรียกแปลงข้อความด้วย `getUserErrorMessage`
 */
export function useModulePeriodAction() {
  const buCode = useBuCode();
  const queryClient = useQueryClient();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const run = useCallback(
    async (
      id: string,
      module: AccountingPeriodModule,
      action: "close" | "reopen",
    ) => {
      if (!buCode) throw new Error("Select a business unit first");
      setPendingId(id);
      try {
        const res = await httpClient.post(
          API_ENDPOINTS.GL_PERIOD_MODULE_ACTION(buCode, id, module, action),
          {},
        );
        if (!res.ok)
          throw await ApiError.from(
            res,
            `Unable to ${action} ${module} period`,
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
