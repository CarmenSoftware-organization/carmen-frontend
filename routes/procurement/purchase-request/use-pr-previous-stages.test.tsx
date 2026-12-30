import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { usePrPreviousStages } from "./use-purchase-request";

const get = vi.fn();
vi.mock("@/lib/http-client", () => ({
  httpClient: { get: (...a: unknown[]) => get(...a) },
}));
vi.mock("@/hooks/use-bu-code", () => ({ useBuCode: () => "T02" }));

const ok = (data: unknown) => ({ ok: true, json: async () => ({ data }) });

describe("usePrPreviousStages", () => {
  beforeEach(() => get.mockReset());

  // เคส PR26120013: คนเดียวกันสร้างแล้ว submit เอง หน้าเดิมไม่ถูก remount — ตอนอยู่ stage แรก
  // backend ตอบว่าง ถ้า cache ผูกแค่เลขใบ หน้าต่าง Send Back ที่ stage ถัดไปจะไม่มีตัวเลือก
  it("asks again when the document moves to another stage", async () => {
    get
      .mockResolvedValueOnce(ok({}))
      .mockResolvedValueOnce(ok({ "1": "Create Request" }));
    // staleTime ยาวแบบค่ากลางของแอป — ผลเก่าต้องไม่ถูกใช้ต่อเพราะ key เปลี่ยน ไม่ใช่เพราะหมดอายุ
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: 5 * 60 * 1000 } },
    });
    const wrapper = ({ children }: { readonly children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result, rerender } = renderHook(
      ({ stage }: { stage: string }) => usePrPreviousStages("pr-1", stage),
      { wrapper, initialProps: { stage: "Create Request" } },
    );
    await waitFor(() => expect(result.current.data).toEqual([]));

    rerender({ stage: "HOD" });
    await waitFor(() =>
      expect(result.current.data).toEqual([
        { key: "1", name: "Create Request" },
      ]),
    );
    expect(get).toHaveBeenCalledTimes(2);
  });
});
