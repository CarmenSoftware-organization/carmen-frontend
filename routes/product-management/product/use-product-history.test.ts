import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { useProductHistory } from "./use-product-history";

// useBuCode อ่าน buCode จาก useProfile
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({ buCode: "CARMEN-FIFO" }),
}));
vi.mock("@/lib/http-client", () => ({ httpClient: { get: vi.fn() } }));

import { httpClient } from "@/lib/http-client";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return createElement(QueryClientProvider, { client }, children);
}

const PAGE = {
  data: [],
  paginate: { total: 0, page: 1, perpage: 10, pages: 1 },
};

async function requestedQuery(query: Parameters<typeof useProductHistory>[1]) {
  vi.mocked(httpClient.get).mockResolvedValue({
    ok: true,
    json: async () => PAGE,
  } as Response);
  const { result } = renderHook(() => useProductHistory("prod-1", query), {
    wrapper,
  });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  const url = vi.mocked(httpClient.get).mock.calls[0][0] as string;
  const [path, qs] = url.split("?");
  return { path, params: Object.fromEntries(new URLSearchParams(qs)) };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useProductHistory", () => {
  it("asks for the page, newest first, with no type or date filter by default", async () => {
    const { path, params } = await requestedQuery({
      page: 2,
      perpage: 10,
      docTypes: [],
      sort: "desc",
    });

    expect(path).toBe(
      "/api/proxy/api/CARMEN-FIFO/products/prod-1/document-history",
    );
    expect(params).toEqual({ page: "2", perpage: "10", sort: "doc_date:desc" });
  });

  it("sends the picked types as filter=doc_type:…, the date range and the order", async () => {
    const { params } = await requestedQuery({
      page: 1,
      perpage: 10,
      docTypes: ["purchase_order", "eop_in"],
      startAt: "2026-11-30T17:00:00.000Z",
      endAt: "2026-12-31T16:59:59.999Z",
      sort: "asc",
    });

    expect(params).toEqual({
      page: "1",
      perpage: "10",
      sort: "doc_date:asc",
      filter: "doc_type:purchase_order,eop_in",
      start_at: "2026-11-30T17:00:00.000Z",
      end_at: "2026-12-31T16:59:59.999Z",
    });
  });
});
