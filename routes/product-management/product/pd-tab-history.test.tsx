import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { IntlProvider } from "use-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import en from "@/messages/en.json";
import type { ProductHistoryRow } from "@/types/product-history";
import { PdTabHistory } from "./pd-tab-history";
import { useProductHistory } from "./use-product-history";

vi.mock("./use-product-history", () => ({ useProductHistory: vi.fn() }));
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({
    dateFormat: "DD/MM/YYYY",
    defaultBu: {
      config: {
        amount_format: { locales: "en-US" },
        quantity_format: { locales: "en-US" },
        default_currency: { decimal_places: 2 },
      },
    },
  }),
}));

const mockHistory = vi.mocked(useProductHistory);
const lastQuery = () => mockHistory.mock.calls.at(-1)?.[1];

const row = (over: Partial<ProductHistoryRow>): ProductHistoryRow => ({
  doc_type: "good_received_note",
  doc_id: "grn-1",
  doc_no: "GRN261200031",
  doc_date: "2026-12-18T00:00:00.000Z",
  doc_status: "committed",
  location_name: "Main Store",
  vendor_name: "ABC Co.",
  qty: 50,
  unit_name: "KG",
  price: 120,
  line_id: "line-1",
  ...over,
});

function answer(rows: ProductHistoryRow[], total: number, extra = {}) {
  mockHistory.mockReturnValue({
    data: {
      data: rows,
      paginate: {
        total,
        page: 1,
        perpage: 10,
        pages: Math.ceil(total / 10) || 1,
      },
    },
    isLoading: false,
    isError: false,
    ...extra,
  } as unknown as ReturnType<typeof useProductHistory>);
}

function renderTab() {
  const queryClient = new QueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider locale="en" messages={en}>
        <MemoryRouter>
          <PdTabHistory productId="prod-1" />
        </MemoryRouter>
      </IntlProvider>
    </QueryClientProvider>,
  );
}

describe("PdTabHistory", () => {
  beforeEach(() => {
    mockHistory.mockReset();
  });

  it("shows one row per document line with a link to the document", () => {
    answer(
      [
        row({}),
        row({
          doc_type: "eop_out",
          doc_id: "so-1",
          doc_no: "SO261200003",
          doc_status: "completed",
          vendor_name: null,
          qty: 2,
          price: 95.5,
          line_id: "line-2",
        }),
        row({
          doc_type: "store_requisition",
          doc_id: "sr-1",
          doc_no: "SR261200001",
          location_name: "Store Room → Kitchen",
          vendor_name: null,
          price: null,
          line_id: "line-3",
        }),
      ],
      3,
    );

    renderTab();

    const grn = screen.getByRole("link", { name: "GRN261200031" });
    expect(grn).toHaveAttribute(
      "href",
      "/procurement/goods-receive-note/grn-1",
    );
    expect(screen.getByRole("link", { name: "SO261200003" })).toHaveAttribute(
      "href",
      "/inventory-management/inventory-adjustment/so-1?type=stock-out",
    );

    const eopRow = screen
      .getByRole("link", { name: "SO261200003" })
      .closest("tr")!;
    expect(within(eopRow).getByText("EOP-OUT")).toBeInTheDocument();
    expect(within(eopRow).getByText("95.50")).toBeInTheDocument();
    expect(within(eopRow).getByText("2.00")).toBeInTheDocument();

    const grnRow = grn.closest("tr")!;
    expect(within(grnRow).getByText("18/12/2026")).toBeInTheDocument();
    expect(within(grnRow).getByText("ABC Co.")).toBeInTheDocument();
    expect(within(grnRow).getByText("120.00")).toBeInTheDocument();

    const srRow = screen
      .getByRole("link", { name: "SR261200001" })
      .closest("tr")!;
    expect(within(srRow).getByText("Store Room → Kitchen")).toBeInTheDocument();
    // SR has no price, and no vendor
    expect(within(srRow).getAllByText("—")).toHaveLength(2);
  });

  it("asks for 10 rows per page and loads the next page on click", async () => {
    answer(
      Array.from({ length: 10 }, (_, i) =>
        row({ line_id: `line-${i}`, doc_no: `GRN-${i}` }),
      ),
      23,
    );

    renderTab();
    expect(mockHistory).toHaveBeenLastCalledWith("prod-1", {
      page: 1,
      perpage: 10,
      docTypes: [],
      sort: "desc",
    });

    await userEvent.click(
      screen.getByRole("button", { name: en.pagination.nextPage }),
    );

    expect(lastQuery()).toMatchObject({ page: 2, perpage: 10 });
  });

  it("flips the date order from the Date header and goes back to page 1", async () => {
    answer(
      Array.from({ length: 10 }, (_, i) =>
        row({ line_id: `line-${i}`, doc_no: `GRN-${i}` }),
      ),
      23,
    );

    renderTab();
    await userEvent.click(
      screen.getByRole("button", { name: en.pagination.nextPage }),
    );
    expect(lastQuery()).toMatchObject({ page: 2, sort: "desc" });

    const dateHeader = () =>
      screen.getByRole("button", { name: en.field.date });
    await userEvent.click(dateHeader());
    expect(lastQuery()).toMatchObject({ page: 1, sort: "asc" });

    await userEvent.click(dateHeader());
    expect(lastQuery()).toMatchObject({ page: 1, sort: "desc" });
  });

  it("filters by the picked document types and goes back to page 1", async () => {
    answer(
      Array.from({ length: 10 }, (_, i) =>
        row({ line_id: `line-${i}`, doc_no: `GRN-${i}` }),
      ),
      23,
    );

    renderTab();
    await userEvent.click(
      screen.getByRole("button", { name: en.pagination.nextPage }),
    );
    await userEvent.click(
      screen.getByRole("button", {
        name: new RegExp(en.productManagement.product.history.allTypes),
      }),
    );
    await userEvent.click(
      await screen.findByRole("option", {
        name: en.productManagement.product.history.docType.purchase_order,
      }),
    );
    await userEvent.click(
      screen.getByRole("option", {
        name: en.productManagement.product.history.docType.eop_in,
      }),
    );

    expect(lastQuery()).toMatchObject({
      page: 1,
      docTypes: ["purchase_order", "eop_in"],
    });
  });

  it("says no document matches when a filter leaves nothing", async () => {
    answer([], 0);

    renderTab();
    await userEvent.click(
      screen.getByRole("button", {
        name: new RegExp(en.productManagement.product.history.allTypes),
      }),
    );
    await userEvent.click(
      await screen.findByRole("option", {
        name: en.productManagement.product.history.docType.credit_note,
      }),
    );

    expect(
      screen.getByText(en.productManagement.product.history.emptyFiltered),
    ).toBeInTheDocument();
  });

  it("numbers rows across pages", async () => {
    answer(
      Array.from({ length: 10 }, (_, i) =>
        row({ line_id: `line-${i}`, doc_no: `GRN-${i}` }),
      ),
      23,
    );

    renderTab();
    await userEvent.click(
      screen.getByRole("button", { name: en.pagination.nextPage }),
    );

    const first = screen.getByRole("link", { name: "GRN-0" }).closest("tr")!;
    expect(within(first).getByText("11")).toBeInTheDocument();
  });

  it("says so when no document uses the product", () => {
    answer([], 0);

    renderTab();

    expect(
      screen.getByText(en.productManagement.product.history.empty),
    ).toBeInTheDocument();
  });

  it("says so when the history cannot be loaded", () => {
    mockHistory.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    } as unknown as ReturnType<typeof useProductHistory>);

    renderTab();

    expect(
      screen.getByText(en.productManagement.product.history.loadError),
    ).toBeInTheDocument();
  });
});
