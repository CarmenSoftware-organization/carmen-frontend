import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";
import ExchangeRateComponent from "./exchange-rate-component";

/**
 * หน้าอัตราแลกเปลี่ยนเช็คสิทธิ์แค่ปุ่มลบแถว — "เพิ่มด้วยตนเอง" "อัปเดตอัตราแลกเปลี่ยน" และการ
 * กดรหัสสกุลเงินเพื่อแก้เรต เปิดให้คนที่มีแค่ view ทั้งที่ API ตรวจ
 * `configuration.exchange_rate` create (POST) กับ update (PATCH)
 */
const RESOURCE = "configuration.exchange_rate";
const access = vi.hoisted(() => ({ keys: new Set<string>() }));
const rate = vi.hoisted(() => ({
  id: "rate-1",
  at_date: "2026-12-01T00:00:00.000Z",
  exchange_rate: 35,
  currency: { id: "cur-usd", code: "USD" },
}));

vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    canWrite: true,
    can: (key: string) => access.keys.has(key),
  }),
}));
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({
    defaultCurrencyCode: "THB",
    defaultCurrencyDecimalPlaces: 4,
    dateFormat: "DD/MM/YYYY",
  }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/hooks/use-element-width", () => ({
  useElementWidth: () => [vi.fn(), 800],
}));
vi.mock("@/hooks/use-data-grid-state", () => ({
  useDataGridState: () => ({
    params: {},
    tableConfig: {},
    search: "",
    setSearch: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-grid-pagination", () => ({
  useGridPagination: () => ({
    items: [rate],
    totalRecords: 1,
    isLoading: false,
    hasMore: false,
    isLoadingMore: false,
    sentinelRef: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-currency", () => ({
  useCurrencyAll: () => ({
    data: [{ id: "cur-usd", code: "USD", exchange_rate: 35 }],
    isLoading: false,
  }),
}));
vi.mock("../shared/use-exchange-rate", () => ({
  useExchangeRateQuery: () => ({
    data: undefined,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useExchangeRateMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useExternalExchangeRates: () => ({
    data: { USD: 0.03 },
    isRefetching: false,
  }),
  useExchangeRateDelete: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("./use-exchange-rate-table", () => ({
  useExchangeRateTable: () => ({}),
}));
vi.mock("./exchange-rate-card", () => ({
  default: ({
    item,
    onEdit,
  }: {
    item: typeof rate;
    onEdit: (item: typeof rate) => void;
  }) => <button onClick={() => onEdit(item)}>open {item.currency.code}</button>,
}));
vi.mock("./exchange-rate-dialog", () => ({
  ExchangeRateDialog: ({ open, mode }: { open: boolean; mode: string }) =>
    open ? <div>{`rate-dialog-${mode}`}</div> : null,
}));
vi.mock("@/components/share/list-page-shell", () => ({
  ListPageShell: ({
    actions,
    children,
  }: {
    actions: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div>
      {actions}
      {children}
    </div>
  ),
}));
vi.mock("@/components/ui/data-grid/data-grid-sort-menu", () => ({
  DataGridSortMenu: () => null,
}));
vi.mock("@/components/ui/data-grid/data-grid-column-visibility", () => ({
  DataGridColumnVisibility: () => null,
}));
vi.mock("@/components/search-input", () => ({ default: () => null }));

function renderPage() {
  return render(
    <IntlProvider locale="en" messages={en}>
      <ExchangeRateComponent />
    </IntlProvider>,
  );
}

/** คีย์ที่กล่อง "ไม่มีสิทธิ์ใช้งาน" ถูกเรียกด้วย ระหว่างรัน `act` */
function deniedKeys(act: () => void): string[] {
  const seen: string[] = [];
  const onDenied = (e: Event) =>
    seen.push((e as CustomEvent<{ permission: string }>).detail.permission);
  window.addEventListener("permission-denied", onDenied);
  act();
  window.removeEventListener("permission-denied", onDenied);
  return seen;
}

beforeEach(() => {
  access.keys = new Set([`${RESOURCE}.view`]);
});

describe("ExchangeRateComponent — ด่านสิทธิ์", () => {
  it("มีแค่ view: เพิ่มเอง / อัปเดตทั้งชุด จาง และกดแล้วเด้งกล่องไม่มีสิทธิ์ (create)", () => {
    renderPage();
    const add = screen.getByRole("button", { name: "Add Manual" });
    const bulk = screen.getByRole("button", { name: "Update Exchange Rates" });
    expect(add).toHaveAttribute("aria-disabled", "true");
    expect(bulk).toHaveAttribute("aria-disabled", "true");
    expect(
      deniedKeys(() => {
        fireEvent.click(add);
        fireEvent.click(bulk);
      }),
    ).toEqual([`${RESOURCE}.create`, `${RESOURCE}.create`]);
    expect(screen.queryByText("rate-dialog-create")).toBeNull();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("มีแค่ view: กดเปิดเรตเพื่อแก้แล้วเด้งกล่องไม่มีสิทธิ์ (update) ไม่เปิดฟอร์มแก้", () => {
    renderPage();
    expect(
      deniedKeys(() =>
        fireEvent.click(screen.getByRole("button", { name: "open USD" })),
      ),
    ).toEqual([`${RESOURCE}.update`]);
    expect(screen.queryByText("rate-dialog-edit")).toBeNull();
  });

  it("มี create: เพิ่มเองเปิดฟอร์ม และอัปเดตทั้งชุดเปิดกล่องยืนยัน", () => {
    access.keys.add(`${RESOURCE}.create`);
    renderPage();
    const add = screen.getByRole("button", { name: "Add Manual" });
    const bulk = screen.getByRole("button", { name: "Update Exchange Rates" });
    expect(add).not.toHaveAttribute("aria-disabled");
    expect(bulk).not.toHaveAttribute("aria-disabled");
    expect(
      deniedKeys(() => {
        fireEvent.click(add);
        fireEvent.click(bulk);
      }),
    ).toEqual([]);
    expect(screen.getByText("rate-dialog-create")).toBeInTheDocument();
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("มี update: กดเปิดเรตแล้วได้ฟอร์มแก้", () => {
    access.keys.add(`${RESOURCE}.update`);
    renderPage();
    expect(
      deniedKeys(() =>
        fireEvent.click(screen.getByRole("button", { name: "open USD" })),
      ),
    ).toEqual([]);
    expect(screen.getByText("rate-dialog-edit")).toBeInTheDocument();
  });
});
