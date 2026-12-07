import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";
import th from "@/messages/th.json";
import { PrBudgetTab } from "./pr-budget-tab";
import type { PrBudget, PrBudgetRow } from "./use-pr-budget";

const state: { data?: PrBudget; isLoading: boolean; isError: boolean } = {
  isLoading: false,
  isError: false,
};
vi.mock("./use-pr-budget", () => ({ usePrBudget: () => state }));
vi.mock("@/hooks/use-number-formatter", () => ({
  useAmountFormatter: () => (n: number) =>
    n.toLocaleString("en-US", { minimumFractionDigits: 2 }),
}));

const row = (over: Partial<PrBudgetRow>): PrBudgetRow => ({
  account_code: "5100",
  account_name: "Computer",
  cost_center_id: "cc-1",
  cost_center_code: "FO",
  cost_center_name: "Front Office",
  total_budget: 20000,
  soft_pr: 0,
  soft_po: 0,
  hard: 0,
  actual: 0,
  available: 20000,
  current_amount: 0,
  status: "within",
  ...over,
});

const budget = (over: Partial<PrBudget>): PrBudget => ({
  fiscal_year: 2026,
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

function show(data: PrBudget | undefined, messages: typeof en = en) {
  state.data = data;
  return render(
    <IntlProvider locale="en" messages={messages}>
      <PrBudgetTab prId="pr-1" />
    </IntlProvider>,
  );
}

describe("PR Budgets tab", () => {
  beforeEach(() => {
    state.isLoading = false;
    state.isError = false;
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
    const line = screen.getByText("Front Office").closest("tr")!;
    for (const v of [
      "20,000.00",
      "1,000.00",
      "3,000.00",
      "2,000.00",
      "14,000.00",
      "15,000.00",
    ])
      expect(within(line).getByText(v)).toBeInTheDocument();
    expect(within(line).getByText("Over Budget")).toBeInTheDocument();
    expect(screen.getByText("38,000.00")).toBeInTheDocument();
    expect(screen.getByText("54,000.00")).toBeInTheDocument();
    expect(screen.getByText("16,000.00")).toBeInTheDocument();
    expect(screen.getByText("Within Budget")).toBeInTheDocument();
    expect(screen.getByText(/2026 GL budget \(annual\)/)).toBeInTheDocument();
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
            account_name: null,
            cost_center_id: null,
            cost_center_code: null,
            cost_center_name: null,
            total_budget: null,
            soft_pr: null,
            soft_po: null,
            hard: null,
            actual: null,
            available: null,
            current_amount: 300,
            status: "unmapped",
          }),
        ],
      }),
    );
    expect(screen.getByText("No account mapped")).toBeInTheDocument();
    expect(screen.getByText("No cost center")).toBeInTheDocument();
    expect(screen.getByText("No Account")).toBeInTheDocument();
  });

  it("explains a year with no budget, and a date outside every GL period", () => {
    const { unmount } = show(budget({ revision: null }));
    expect(
      screen.getByText("No GL budget has been set for 2026."),
    ).toBeInTheDocument();
    unmount();
    show(budget({ fiscal_year: null, revision: null }));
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
});
