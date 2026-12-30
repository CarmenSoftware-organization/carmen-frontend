import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api-error";
import { useInventoryAdjustmentById } from "./use-inventory-adjustment";

const get = vi.fn();
vi.mock("@/lib/http-client", () => ({
  httpClient: { get: (...a: unknown[]) => get(...a) },
}));
vi.mock("@/hooks/use-bu-code", () => ({ useBuCode: () => "CARMEN-FIFO" }));

function Wrapper({ children }: { readonly children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const answer = (status: number) =>
  new Response(JSON.stringify({ success: false, status, message: "x" }), {
    status,
    headers: { "Content-Type": "application/json" },
  });

// หน้าปรับปรุงสต๊อกส่ง notFoundMessage ให้ ErrorState ซึ่งอ่านรหัส HTTP จาก ApiError เท่านั้น
// เดิม hook โยน Error เปล่า → 404 กลายเป็น "เกิดข้อผิดพลาด กรุณาลองอีกครั้ง" + ปุ่มลองใหม่
describe("useInventoryAdjustmentById — คำขอที่ไม่สำเร็จต้องพกรหัส HTTP ออกมา", () => {
  beforeEach(() => get.mockReset());

  it.each([404, 403])(
    "ตอบ %i → ApiError ที่มี statusCode เดียวกัน",
    async (status) => {
      get.mockResolvedValueOnce(answer(status));
      const { result } = renderHook(
        () => useInventoryAdjustmentById("ia-1", "stock-in"),
        { wrapper: Wrapper },
      );

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error).toBeInstanceOf(ApiError);
      expect((result.current.error as ApiError).statusCode).toBe(status);
    },
  );
});
