import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { IntlProvider } from "use-intl";
import { MemoryRouter } from "react-router";
import userEvent from "@testing-library/user-event";
import en from "@/messages/en.json";
import th from "@/messages/th.json";
import { DocBudgetTab } from "./doc-budget-tab";
import type { BudgetDocKind, DocBudget, DocBudgetRow } from "./use-doc-budget";
import type { BudgetLine } from "@/types/gl-budget";

const state: { data?: DocBudget; isLoading: boolean; isError: boolean } = {
  isLoading: false,
  isError: false,
};
vi.mock("./use-doc-budget", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./use-doc-budget")>()),
  useDocBudget: () => state,
}));
const perms = { all: true, canWrite: true };
vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({ can: () => perms.all, canWrite: perms.canWrite }),
}));
// ชุดงบ GL ที่ active — dialog อ่านบรรทัดจากตรงนี้แล้วส่ง PATCH ผ่าน mutate
const gl: { lines: BudgetLine[]; mutate: ReturnType<typeof vi.fn> } = {
  lines: [],
  mutate: vi.fn(),
};
vi.mock("@/hooks/use-gl-budget", () => ({
  useBudget: (id?: string) => ({
    data: id ? { id, doc_version: 7, lines: gl.lines } : undefined,
    isLoading: false,
  }),
  useUpdateBudget: () => ({ mutate: gl.mutate, isPending: false }),
}));
vi.mock("@/hooks/use-profile", () => ({ useProfile: () => ({}) }));
vi.mock("@/hooks/use-number-formatter", () => ({
  useAmountFormatter: () => (n: number) =>
    n.toLocaleString("en-US", { minimumFractionDigits: 2 }),
}));

const row = (over: Partial<DocBudgetRow>): DocBudgetRow => ({
  location_id: "loc-1",
  location_name: "Front Office",
  account_code: "5100",
  chart_of_accounts_id: "coa-1",
  account_name: "Computer",
  cost_center_id: "cc-1",
  cost_center_code: "FO",
  cost_center_name: "Front Office",
  total_budget: 20000,
  soft_pr: 0,
  soft_po: 0,
  hard: 0,
  available: 20000,
  current_amount: 0,
  pool_current_amount: 0,
  status: "within",
  ...over,
});

const line = (over: Partial<BudgetLine>): BudgetLine => ({
  id: "line-1",
  cost_center_id: "cc-1",
  chart_of_accounts_id: "coa-1",
  period_no: 12,
  amount: 20000,
  dimension_key: "",
  dimensions: [],
  ...over,
});

const budget = (over: Partial<DocBudget>): DocBudget => ({
  fiscal_year: 2026,
  period_no: 12,
  period_start: "2026-12-01",
  period_end: "2026-12-31",
  budget_id: "set-1",
  budget_doc_version: 7,
  budget_name: "Annual 2026",
  revision: 0,
  is_hidden: false,
  rows: [],
  summary: {
    total_request: 0,
    unbudgeted_request: 0,
    total_available: 0,
    remaining: 0,
    status: "no_budget",
  },
  ...over,
});

function show(
  data: DocBudget | undefined,
  messages: typeof en = en,
  kind: BudgetDocKind = "purchase_request",
) {
  state.data = data;
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <IntlProvider locale="en" messages={messages}>
          <DocBudgetTab kind={kind} docId="doc-1" />
        </IntlProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("PR Budgets tab", () => {
  beforeEach(() => {
    state.isLoading = false;
    state.isError = false;
    perms.all = true;
    perms.canWrite = true;
    gl.lines = [];
    gl.mutate.mockReset();
  });

  // หัวตารางและเครื่องมือของ design "Budget Allocation"
  it("has the design's columns and toolbar", () => {
    show(budget({ rows: [row({})] }));
    for (const h of [
      "Location",
      "Budget Category",
      "Total Budget",
      "Soft Commitment",
      "Dept. Head",
      "PO",
      "Hard Commitment",
      "Available Budget",
      "Current PR Amount",
      "Actions",
    ])
      expect(screen.getByText(h)).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("Search budgets..."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Add Budget/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Actual")).toBeNull();
    // cost center และรหัสบัญชีแสดงในช่อง Budget Category ไม่ใช่คอลัมน์แยก
    expect(screen.queryByText("Cost Center")).toBeNull();
    expect(screen.queryByText("Account")).toBeNull();
  });

  // 1 แถว = 1 Location × 1 Budget Category · Budget Category = รหัสบัญชี ชื่อบัญชี · cost center บรรทัดเดียว
  it("shows one location per row and the account code, name and cost center on one line", () => {
    show(
      budget({
        rows: [
          row({ location_name: "Banquet", account_name: "Food Cost" }),
          row({
            location_id: "loc-2",
            location_name: "HR",
            account_name: "Food Cost",
          }),
        ],
      }),
    );
    const cells = (name: string) =>
      [...screen.getByText(name).closest("tr")!.querySelectorAll("td")]
        .slice(0, 2)
        .map((td) => td.textContent);
    expect(cells("Banquet")).toEqual(["Banquet", "5100 Food Cost · FO"]);
    expect(cells("HR")).toEqual(["HR", "5100 Food Cost · FO"]);
  });

  it("leaves out the parts of Budget Category that are missing", () => {
    show(
      budget({
        rows: [
          row({
            location_name: "Banquet",
            cost_center_id: null,
            cost_center_code: null,
            cost_center_name: null,
          }),
          row({
            location_id: "loc-2",
            location_name: "HR",
            account_name: null,
            cost_center_code: null,
            cost_center_name: "Human Resources",
          }),
        ],
      }),
    );
    const category = (name: string) =>
      screen.getByText(name).closest("tr")!.querySelectorAll("td")[1]
        .textContent;
    expect(category("Banquet")).toBe("5100 Computer");
    expect(category("HR")).toBe("5100 · Human Resources");
  });

  it("hides Add Budget and Actions from a user who cannot edit GL budgets", () => {
    perms.all = false;
    const { unmount } = show(budget({ rows: [row({})] }));
    expect(screen.queryByText("Add Budget")).toBeNull();
    expect(screen.queryByText("Actions")).toBeNull();
    unmount();
    // มีสิทธิ์แต่ license อ่านอย่างเดียว
    perms.all = true;
    perms.canWrite = false;
    show(budget({ rows: [row({})] }));
    expect(screen.queryByText("Add Budget")).toBeNull();
  });

  it("edits the period's budget from the row menu", async () => {
    const user = userEvent.setup();
    gl.lines = [
      line({}),
      line({ id: "other-period", period_no: 11, amount: 5 }),
    ];
    show(budget({ rows: [row({})] }));
    await user.click(screen.getByRole("button", { name: "Actions" }));
    await user.click(screen.getByRole("menuitem", { name: /Edit Budget/ }));
    const input = screen.getByLabelText("Budget for this period");
    expect(input).toHaveValue("20000.00");
    await user.clear(input);
    await user.type(input, "25000");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(gl.mutate.mock.calls[0][0]).toEqual({
      id: "set-1",
      doc_version: 7,
      details: {
        update: [
          {
            id: "line-1",
            cost_center_id: "cc-1",
            chart_of_accounts_id: "coa-1",
            period_no: 12,
            amount: 25000,
          },
        ],
      },
    });
  });

  it("adds a budget line for a row that has none", async () => {
    const user = userEvent.setup();
    show(
      budget({
        rows: [
          row({}),
          row({
            location_id: "loc-2",
            location_name: "HR",
            cost_center_id: "cc-2",
            total_budget: null,
            available: null,
            status: "no_budget",
          }),
        ],
      }),
    );
    await user.click(screen.getByRole("button", { name: /Add Budget/ }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getAllByText("HR").length).toBeGreaterThan(0);
    await user.type(
      within(dialog).getByLabelText("Budget for this period"),
      "900",
    );
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(gl.mutate.mock.calls[0][0]).toEqual({
      id: "set-1",
      doc_version: 7,
      details: {
        add: [
          {
            cost_center_id: "cc-2",
            chart_of_accounts_id: "coa-1",
            period_no: 12,
            amount: 900,
          },
        ],
      },
    });
  });

  it("removes the period's budget line after confirming", async () => {
    const user = userEvent.setup();
    gl.lines = [line({})];
    show(budget({ rows: [row({})] }));
    await user.click(screen.getByRole("button", { name: "Actions" }));
    await user.click(screen.getByRole("menuitem", { name: /Remove Budget/ }));
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(gl.mutate.mock.calls[0][0]).toEqual({
      id: "set-1",
      doc_version: 7,
      details: { remove: [{ id: "line-1" }] },
    });
  });

  it("does not edit a budget split by dimension", async () => {
    const user = userEvent.setup();
    gl.lines = [line({}), line({ id: "line-2", dimension_key: "d1" })];
    show(budget({ rows: [row({})] }));
    await user.click(screen.getByRole("button", { name: "Actions" }));
    await user.click(screen.getByRole("menuitem", { name: /Edit Budget/ }));
    expect(screen.getByText(/split by dimension/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Budget for this period")).toBeNull();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("says who shares the budget being edited", async () => {
    const user = userEvent.setup();
    gl.lines = [line({})];
    show(
      budget({
        rows: [row({}), row({ location_id: "loc-2", location_name: "HR" })],
      }),
    );
    await user.click(screen.getAllByRole("button", { name: "Actions" })[0]);
    await user.click(screen.getByRole("menuitem", { name: /Edit Budget/ }));
    expect(screen.getByText(/shared with: HR/)).toBeInTheDocument();
  });

  it("cannot write a budget when no GL budget set is active", () => {
    show(
      budget({
        budget_id: null,
        budget_doc_version: null,
        rows: [
          row({ total_budget: null, available: null, status: "no_budget" }),
        ],
      }),
    );
    expect(screen.getByRole("button", { name: /Add Budget/ })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Actions" })).toBeNull();
    expect(
      screen.getByText(/No GL budget is active for 2026/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Open GL Budget" }),
    ).toHaveAttribute("href", "/general-ledger/budget");
  });

  it("searches and sorts the rows", async () => {
    const user = userEvent.setup();
    show(
      budget({
        rows: [
          row({ available: 14000 }),
          row({
            location_id: "loc-2",
            location_name: "Accounting",
            cost_center_id: "cc-2",
            available: 20000,
          }),
        ],
      }),
    );
    const names = () =>
      screen
        .getAllByRole("row")
        .slice(2)
        .map((r) => r.querySelector("td")?.textContent);
    expect(names()).toEqual(["Front Office", "Accounting"]);
    await user.click(screen.getByRole("button", { name: "Location" }));
    expect(names()).toEqual(["Accounting", "Front Office"]);
    await user.click(screen.getByRole("button", { name: "Available Budget" }));
    await user.click(screen.getByRole("button", { name: "Available Budget" }));
    expect(names()).toEqual(["Accounting", "Front Office"]);
    await user.type(screen.getByPlaceholderText("Search budgets..."), "front");
    expect(names()).toEqual(["Front Office"]);
    await user.type(screen.getByPlaceholderText("Search budgets..."), "zzz");
    expect(
      screen.getByText("No budget rows match the search or filter."),
    ).toBeInTheDocument();
  });

  // แถว Front Office ของ design: 20,000 − 1,000 − 3,000 − 2,000 = 14,000 แต่ขอ 15,000
  it("shows the design's row and summary", () => {
    show(
      budget({
        rows: [
          row({
            soft_pr: 1000,
            soft_po: 3000,
            hard: 2000,
            available: 14000,
            current_amount: 15000,
            status: "over",
          }),
        ],
        summary: {
          total_request: 38000,
          unbudgeted_request: 0,
          total_available: 54000,
          remaining: 16000,
          status: "within",
        },
      }),
    );
    const tr = screen.getByText("Front Office").closest("tr")!;
    for (const v of [
      "20,000.00",
      "1,000.00",
      "3,000.00",
      "2,000.00",
      "14,000.00",
      "15,000.00",
    ])
      expect(within(tr).getByText(v)).toBeInTheDocument();
    expect(within(tr).getByText("Over Budget")).toBeInTheDocument();
    expect(screen.getByText("38,000.00")).toBeInTheDocument();
    expect(screen.getByText("54,000.00")).toBeInTheDocument();
    expect(screen.getByText("16,000.00")).toBeInTheDocument();
    expect(screen.getByText("Within Budget")).toBeInTheDocument();
    expect(
      screen.getByText(
        /period 12\/2026 \(2026-12-01 – 2026-12-31\), against the active GL budget "Annual 2026"/,
      ),
    ).toBeInTheDocument();
  });

  it("says a row has no budget instead of calling it over or within", () => {
    show(
      budget({
        rows: [
          row({
            total_budget: null,
            available: null,
            current_amount: 700,
            status: "no_budget",
          }),
        ],
        summary: {
          total_request: 700,
          unbudgeted_request: 700,
          total_available: 0,
          remaining: 0,
          status: "no_budget",
        },
      }),
    );
    expect(screen.getAllByText("No Budget")).toHaveLength(2);
    expect(screen.queryByText("Over Budget")).toBeNull();
    expect(
      screen.getByText(/700\.00 of this request is on rows with no budget/),
    ).toBeInTheDocument();
  });

  it("flags lines that resolve to no GL account", () => {
    show(
      budget({
        rows: [
          row({
            account_code: null,
            chart_of_accounts_id: null,
            account_name: null,
            cost_center_id: null,
            cost_center_code: null,
            cost_center_name: null,
            total_budget: null,
            soft_pr: null,
            soft_po: null,
            hard: null,
            available: null,
            current_amount: 300,
            status: "unmapped",
          }),
        ],
      }),
    );
    const tr = screen.getByText("Front Office").closest("tr")!;
    expect(tr.querySelectorAll("td")[1].textContent).toBe("—");
    expect(within(tr).getByText("No Account")).toBeInTheDocument();
    expect(within(tr).queryByRole("button", { name: "Actions" })).toBeNull();
  });

  it("explains a date outside every GL period", () => {
    show(budget({ fiscal_year: null, period_no: null, budget_id: null }));
    expect(
      screen.getByText("No GL period covers this request's date."),
    ).toBeInTheDocument();
  });

  it("shows no figures when the stage hides amounts", () => {
    show(budget({ is_hidden: true }));
    expect(
      screen.getByText("Amounts are hidden at your approval stage."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("reports a failed load", () => {
    state.isError = true;
    show(undefined);
    expect(screen.getByText("Could not load the budget.")).toBeInTheDocument();
  });

  it("renders in Thai", () => {
    show(budget({ rows: [row({})] }), th as unknown as typeof en);
    expect(screen.getByText("การใช้งบประมาณ")).toBeInTheDocument();
    expect(screen.getByText("อยู่ในงบ")).toBeInTheDocument();
  });

  // PO / GRN ใช้ตารางเดียวกัน — ต่างแค่ข้อความที่พูดถึงตัวเอกสาร
  it.each([
    [
      "purchase_order",
      "Current PO Amount",
      "Total Order",
      "Total budget allocation for this purchase order",
    ],
    [
      "good_received_note",
      "Current GRN Amount",
      "Total Received",
      "Total budget allocation for this goods receipt",
    ],
  ] as const)(
    "%s: names its own document in the column, the summary and the empty table",
    (kind, column, total, summary) => {
      show(
        budget({
          rows: [row({})],
          summary: {
            total_request: 1000,
            unbudgeted_request: 0,
            total_available: 0,
            remaining: 0,
            status: "no_budget",
          },
        }),
        en,
        kind,
      );
      expect(
        screen.getByRole("columnheader", { name: new RegExp(column) }),
      ).toBeInTheDocument();
      expect(screen.queryByText("Current PR Amount")).not.toBeInTheDocument();
      expect(screen.getByText(total)).toBeInTheDocument();
      expect(screen.getByText(new RegExp(summary))).toBeInTheDocument();
    },
  );

  it("thai: a goods receipt reads as a receipt, not a request", () => {
    show(budget({ rows: [row({})] }), th as typeof en, "good_received_note");
    expect(
      screen.getByRole("columnheader", { name: /ยอด GRN ใบนี้/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("คงเหลือหลังรับ")).toBeInTheDocument();
    expect(screen.queryByText("ยอด PR ใบนี้")).not.toBeInTheDocument();
  });

  it("an order with no lines says so about the order", () => {
    show(budget({ rows: [] }), en, "purchase_order");
    expect(
      screen.getByText("This order has no lines to check."),
    ).toBeInTheDocument();
  });
});
