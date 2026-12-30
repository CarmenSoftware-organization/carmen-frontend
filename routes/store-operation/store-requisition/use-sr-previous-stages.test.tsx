import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useSrPreviousStages } from "./use-sr";

const get = vi.fn();
vi.mock("@/lib/http-client", () => ({
  httpClient: { get: (...a: unknown[]) => get(...a) },
}));
vi.mock("@/hooks/use-bu-code", () => ({ useBuCode: () => "BLAVG" }));

const ok = (data: unknown) => ({ ok: true, json: async () => ({ data }) });

const wrapperWith = (client: QueryClient) =>
  function Wrapper({ children }: { readonly children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };

describe("useSrPreviousStages", () => {
  beforeEach(() => get.mockReset());

  // เคส SR261100001: เดิมยิง .../previous-stages ซึ่ง gateway ไม่มี (404 ทุกครั้ง)
  // หน้าต่างส่งกลับเลยใช้ workflow_previous_stage แทน แล้ว HOD เลือกได้แค่ stage ข้างหน้า
  it("asks the gateway's SR route for the earlier stages", async () => {
    get.mockResolvedValueOnce(ok({ "1": "Create Request" }));
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { result } = renderHook(
      () => useSrPreviousStages("sr-1", "Approve"),
      { wrapper: wrapperWith(client) },
    );

    await waitFor(() =>
      expect(result.current.data).toEqual([
        { key: "1", name: "Create Request" },
      ]),
    );
    expect(get).toHaveBeenCalledWith(
      "/api/proxy/api/BLAVG/store-requisitions/sr-1/workflow-previous-step-list",
    );
  });

  it("asks again when the document moves to another stage", async () => {
    get
      .mockResolvedValueOnce(ok({ "1": "Create Request", "2": "Approve" }))
      .mockResolvedValueOnce(ok({ "1": "Create Request" }));
    // staleTime ยาวแบบค่ากลางของแอป — ผลเก่าต้องไม่ถูกใช้ต่อเพราะ key เปลี่ยน ไม่ใช่เพราะหมดอายุ
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: 5 * 60 * 1000 } },
    });
    const { result, rerender } = renderHook(
      ({ stage }: { stage: string }) => useSrPreviousStages("sr-1", stage),
      { wrapper: wrapperWith(client), initialProps: { stage: "Issue" } },
    );
    await waitFor(() => expect(result.current.data).toHaveLength(2));

    rerender({ stage: "Approve" });
    await waitFor(() =>
      expect(result.current.data).toEqual([
        { key: "1", name: "Create Request" },
      ]),
    );
    expect(get).toHaveBeenCalledTimes(2);
  });
});
