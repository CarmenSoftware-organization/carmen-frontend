import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { IntlProvider } from "use-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import en from "@/messages/en.json";
import { httpClient } from "@/lib/http-client";
import type { GoodsReceiveNote } from "@/types/goods-receive-note";
import { GrnApPostBanner } from "./grn-ap-post-banner";

vi.mock("@/hooks/use-bu-code", () => ({ useBuCode: () => "BU" }));
vi.mock("@/hooks/use-can", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/use-can")>();
  return {
    ...actual,
    useCan: () => ({ ...actual.useCan(), can: () => true, canWrite: true }),
  };
});
vi.mock("@/lib/http-client", () => ({ httpClient: { post: vi.fn() } }));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

const grn = (over: Partial<GoodsReceiveNote>) =>
  ({ id: "grn-1", doc_status: "committed", ...over }) as GoodsReceiveNote;

const renderBanner = (goodsReceiveNote: GoodsReceiveNote) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <IntlProvider locale="en" messages={en}>
        <GrnApPostBanner goodsReceiveNote={goodsReceiveNote} />
      </IntlProvider>
    </QueryClientProvider>,
  );

describe("GrnApPostBanner — แถบ retry การ post AP บนหน้า GRN", () => {
  beforeEach(() => vi.clearAllMocks());

  it("ไม่แสดงเมื่อ AP ไม่ค้าง หรือ backend รุ่นก่อนไม่ส่ง ap_post_pending", () => {
    const { container, rerender } = renderBanner(
      grn({ ap_post_pending: false }),
    );
    expect(container).toBeEmptyDOMElement();
    rerender(<></>);
    const second = renderBanner(grn({}));
    expect(second.container).toBeEmptyDOMElement();
  });

  it("แสดงเหตุผลและปุ่มเมื่อ AP ค้าง · กดแล้วยิง post-to-ap ของใบนี้", async () => {
    vi.mocked(httpClient.post).mockResolvedValue(
      new Response(JSON.stringify({ data: { action: "created" } })),
    );
    renderBanner(grn({ ap_post_pending: true }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      en.procurement.goodsReceiveNote.apPostPendingTitle,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: en.procurement.goodsReceiveNote.apPostRetry,
      }),
    );

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        en.procurement.goodsReceiveNote.jvCreateSuccess,
      ),
    );
    expect(httpClient.post).toHaveBeenCalledWith(
      "/api/proxy/api/BU/good-received-notes/grn-1/post-to-ap",
      {},
    );
  });

  it("ยิงซ้ำแล้ว AP ตรงอยู่แล้ว → บอกว่าไม่มีอะไรต้องทำ", async () => {
    vi.mocked(httpClient.post).mockResolvedValue(
      new Response(JSON.stringify({ data: { action: "unchanged" } })),
    );
    renderBanner(grn({ ap_post_pending: true }));

    fireEvent.click(
      screen.getByRole("button", {
        name: en.procurement.goodsReceiveNote.apPostRetry,
      }),
    );

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        en.procurement.goodsReceiveNote.apPostUpToDate,
      ),
    );
  });
});
