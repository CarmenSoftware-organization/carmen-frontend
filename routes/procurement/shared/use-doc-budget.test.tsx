import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ApiError, ERROR_CODES } from "@/lib/api-error";
import { useDocBudget, type BudgetDocKind } from "./use-doc-budget";

const get = vi.fn();
vi.mock("@/lib/http-client", () => ({
  httpClient: { get: (...a: unknown[]) => get(...a) },
}));
vi.mock("@/hooks/use-bu-code", () => ({ useBuCode: () => "T02" }));

const ok = (data: unknown) => ({ ok: true, json: async () => ({ data }) });

function run(kind: BudgetDocKind = "purchase_request") {
  const client = new QueryClient();
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useDocBudget(kind, "doc-1"), { wrapper });
}

describe("useDocBudget", () => {
  beforeEach(() => {
    get.mockReset();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  // หน้าใบหลายบรรทัดยิงเกินเพดานฝั่ง client ตอนโหลด — เปิดแท็บเร็วต้องรอแล้วได้ข้อมูล ไม่ใช่ค้างที่ error
  it("waits and tries again when the client rate limiter refuses the request", async () => {
    get
      .mockRejectedValueOnce(
        new ApiError(ERROR_CODES.RATE_LIMITED, "Too many requests", 429, true),
      )
      .mockResolvedValueOnce(ok({ rows: [] }));
    const { result } = run();
    await vi.advanceTimersByTimeAsync(100);
    expect(result.current.isError).toBe(false);
    expect(result.current.isLoading).toBe(true);
    await vi.advanceTimersByTimeAsync(3000);
    expect(get).toHaveBeenCalledTimes(2);
    expect(result.current.data).toEqual({ rows: [] });
  });

  it("does not retry a refusal that would repeat", async () => {
    get.mockRejectedValue(
      new ApiError(ERROR_CODES.FORBIDDEN, "Access denied", 403),
    );
    const { result } = run();
    await vi.advanceTimersByTimeAsync(10000);
    expect(get).toHaveBeenCalledTimes(1);
    expect(result.current.isError).toBe(true);
  });

  it.each([
    ["purchase_request", "/api/proxy/api/T02/purchase-requests/doc-1/budget"],
    ["purchase_order", "/api/proxy/api/T02/purchase-orders/doc-1/budget"],
    [
      "good_received_note",
      "/api/proxy/api/T02/good-received-notes/doc-1/budget",
    ],
  ] as const)("%s reads its own budget endpoint", async (kind, url) => {
    get.mockResolvedValue(ok({ rows: [] }));
    run(kind);
    await vi.advanceTimersByTimeAsync(100);
    expect(get).toHaveBeenCalledWith(url);
  });
});
