import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { IntlProvider } from "use-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import en from "@/messages/en.json";
import type { ProductHistorySummaryRow } from "@/types/product-history";
import { PdTabHistory } from "./pd-tab-history";
import { useProductHistorySummary } from "./use-product-history-summary";

vi.mock("./use-product-history-summary", () => ({
  useProductHistorySummary: vi.fn(),
}));
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({ dateFormat: "DD/MM/YYYY" }),
}));

const mockSummary = vi.mocked(useProductHistorySummary);
const history = en.productManagement.product.history;

function answer(rows: ProductHistorySummaryRow[], extra = {}) {
  mockSummary.mockReturnValue({
    data: rows,
    isLoading: false,
    isError: false,
    ...extra,
  } as unknown as ReturnType<typeof useProductHistorySummary>);
}

/** หน้าปลายทางของลิงก์ — แสดง path + query ที่ถูกเปิด */
function WhereAmI() {
  const location = useLocation();
  return (
    <p data-testid="location">
      {location.pathname}
      {location.search}
    </p>
  );
}

function renderTab() {
  const queryClient = new QueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider locale="en" messages={en}>
        <MemoryRouter initialEntries={["/product-management/product/prod-1"]}>
          <Routes>
            <Route
              path="/product-management/product/:id"
              element={<PdTabHistory productId="prod-1" />}
            />
            <Route path="*" element={<WhereAmI />} />
          </Routes>
        </MemoryRouter>
      </IntlProvider>
    </QueryClientProvider>,
  );
}

describe("PdTabHistory", () => {
  beforeEach(() => {
    mockSummary.mockReset();
  });

  it("shows one row per document type in a fixed order with count and latest date", () => {
    answer([
      {
        doc_type: "price_list",
        doc_count: 1,
        last_doc_date: "2026-11-01T00:00:00.000Z",
      },
      {
        doc_type: "good_received_note",
        doc_count: 12,
        last_doc_date: "2026-12-18T00:00:00.000Z",
      },
      { doc_type: "eop_out", doc_count: 2, last_doc_date: null },
    ]);

    renderTab();

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      history.docType.good_received_note,
      history.docType.eop_out,
      history.docType.price_list,
    ]);

    // แถวที่กดได้เป็น role="button" (DataGrid onRowClick) — หาแถวจากลิงก์ในแถว
    const grn = links[0].closest("tr")!;
    expect(within(grn).getByText("12")).toBeInTheDocument();
    expect(within(grn).getByText("18/12/2026")).toBeInTheDocument();
    expect(within(links[1].closest("tr")!).getByText("—")).toBeInTheDocument();

    // 12 + 2 + 1 ใบ
    expect(screen.getByText("15")).toBeInTheDocument();
    expect(screen.getByText(history.hint)).toBeInTheDocument();
  });

  it("links each type to its list filtered by the product", () => {
    answer([
      { doc_type: "purchase_order", doc_count: 3, last_doc_date: null },
      { doc_type: "stock_in", doc_count: 5, last_doc_date: null },
    ]);

    renderTab();

    expect(
      screen.getByRole("link", { name: history.docType.purchase_order }),
    ).toHaveAttribute(
      "href",
      "/procurement/purchase-order?view=all-document&product_id=prod-1",
    );
    expect(
      screen.getByRole("link", { name: history.docType.stock_in }),
    ).toHaveAttribute(
      "href",
      "/inventory-management/inventory-adjustment?adj_type=type%7Cstring%3Astock-in&product_id=prod-1",
    );
  });

  it("opens the filtered list when the row is clicked", async () => {
    answer([{ doc_type: "credit_note", doc_count: 4, last_doc_date: null }]);

    renderTab();
    const row = screen
      .getByRole("link", { name: history.docType.credit_note })
      .closest("tr")!;
    await userEvent.click(within(row).getByText("—"));

    expect(screen.getByTestId("location")).toHaveTextContent(
      "/procurement/credit-note?product_id=prod-1",
    );
  });

  it("says so when no document uses the product", () => {
    answer([]);

    renderTab();

    expect(screen.getByText(history.empty)).toBeInTheDocument();
  });

  it("says so when the summary cannot be loaded", () => {
    answer([], { data: undefined, isError: true });

    renderTab();

    expect(screen.getByText(history.loadError)).toBeInTheDocument();
  });
});
