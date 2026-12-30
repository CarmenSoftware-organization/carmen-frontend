import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";
import { PERMISSIONS } from "@/constant/permissions";
import PeComponent from "./pe-component";
import PeReview from "./pe-review";

const EXECUTE = PERMISSIONS.inventory_management.period_end.execute;

const state = vi.hoisted(() => ({
  granted: [] as string[],
  countingStatus: "draft" as "draft" | "counting",
}));

const stat = {
  count: 0,
  complete_count: 0,
  incomplete_count: 0,
  is_complete: false,
  group_counts: { draft: 0, in_progress: 0, complete: 0, cancelled: 0 },
};

const review = {
  id: "period-1",
  start_date: "2026-12-01T00:00:00.000Z",
  end_date: "2026-12-31T00:00:00.000Z",
  status: "open",
  physical_count_period: { id: "round-1", status: "counting" },
  can_start_counting: true,
  start_blocking: { counts: {}, total: 0 },
  can_close: true,
  close_blocking: {
    sr: 0,
    grn: 0,
    cn: 0,
    stock_in: 0,
    stock_out: 0,
    physical_count: 0,
  },
  details: {
    transaction: {
      pr: stat,
      po: stat,
      grn: stat,
      cn: stat,
      sr: stat,
      si: stat,
      so: stat,
    },
    physical_count: [],
  },
};

vi.mock("./use-period-end", () => ({
  usePeriodEndCurrent: () => ({
    data: {
      period: "2612",
      fiscal_year: 2026,
      fiscal_month: 12,
      start_at: "2026-12-01T00:00:00.000Z",
      end_at: "2026-12-31T00:00:00.000Z",
      status: "open",
      note: null,
    },
    isLoading: false,
    isError: false,
  }),
  usePeriodEndReview: () => ({
    data: review,
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useStartPeriodCounting: () => ({ mutate: vi.fn(), isPending: false }),
  useClosePeriodEnd: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/use-physical-count-period", () => ({
  usePhysicalCountPeriodCurrent: () => ({
    data: { status: state.countingStatus },
  }),
}));
vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({ can: (p: string) => state.granted.includes(p) }),
}));
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({ dateFormat: "yyyy-MM-dd" }),
}));
vi.mock("../shared/use-open-physical-count", () => ({
  useOpenPhysicalCount: () => ({ open: vi.fn(), pendingLocationId: null }),
}));
vi.mock("./pe-history", () => ({ default: () => null }));
vi.mock("./pe-close-track", () => ({ PeCloseTrack: () => null }));
vi.mock("./pe-documents-dialog", () => ({ PeDocumentsDialog: () => null }));

function renderPage(page: React.ReactNode) {
  return render(
    <IntlProvider locale="en" messages={en}>
      <MemoryRouter>{page}</MemoryRouter>
    </IntlProvider>,
  );
}

describe("Period End buttons follow the period_end.execute permission", () => {
  beforeEach(() => {
    state.granted = [];
    state.countingStatus = "draft";
  });

  it("hides Start Period Close without the permission", () => {
    renderPage(<PeComponent />);
    expect(
      screen.queryByRole("button", { name: "Start Period Close" }),
    ).not.toBeInTheDocument();
  });

  it("shows Start Period Close with the permission", () => {
    state.granted = [EXECUTE];
    renderPage(<PeComponent />);
    expect(
      screen.getByRole("button", { name: "Start Period Close" }),
    ).toBeEnabled();
  });

  it("keeps Continue Counting for everyone once the round is open", () => {
    state.countingStatus = "counting";
    renderPage(<PeComponent />);
    expect(
      screen.getByRole("button", { name: "Continue Counting" }),
    ).toBeEnabled();
  });

  it("hides Close Period on the review page without the permission", () => {
    renderPage(<PeReview />);
    expect(
      screen.queryByRole("button", { name: "Close Period" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeInTheDocument();
  });

  it("shows Close Period on the review page with the permission", () => {
    state.granted = [EXECUTE];
    renderPage(<PeReview />);
    expect(screen.getByRole("button", { name: "Close Period" })).toBeEnabled();
  });
});
