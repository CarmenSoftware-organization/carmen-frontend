import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import en from "@/messages/en.json";
import { renderForm } from "@/lib/test-utils/form-characterization";
import type { Location } from "@/types/stock-replenishment";

/**
 * ปุ่ม "สร้าง PR" / "สร้าง SR" ของหน้าเติมสต็อก
 *
 * เดิมดูแค่ว่ามี workflow ที่เริ่มได้ไหม: คนที่มีแค่สิทธิ์ดูหน้านี้จึงเปิด wizard ได้
 * ทั้งที่ API ของสองปุ่มนี้ (POST /stock-replenishments/pr และ /sr) ตรวจสิทธิ์
 * `store_operations.stock_replenishment.create` — ไปเจอ 403 ตอนกดยืนยัน
 */

const granted = new Set<string>();
vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    can: (p: string) => granted.has(p),
    canAny: () => true,
    canAll: () => true,
    guard: (_p: unknown, fn: () => void) => fn,
    isAdmin: false,
    permissions: [...granted],
    canWrite: true,
  }),
}));
const dispatchPermissionDenied = vi.fn();
vi.mock("@/components/permission-denied-dialog", () => ({
  dispatchPermissionDenied: (...a: unknown[]) => dispatchPermissionDenied(...a),
}));

// ListPageShell ถาม useIsMobile() ตอน mount ซึ่งเรียก matchMedia ที่ jsdom ไม่มี
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

const creatable = { purchase_request: true, store_requisition: true };
vi.mock("@/hooks/use-workflow", () => ({
  useCreatableWorkflows: (type: keyof typeof creatable) => ({
    workflows: [],
    canCreate: creatable[type],
    isLoading: false,
  }),
}));

const location: Location = {
  location_id: "loc-1",
  location_code: "1AG01",
  location_name: "A&G-Accounting",
  products_location: [
    {
      id: "p1",
      name: "Item One",
      category: { id: "c1", name: "Cat" },
      sub_category: { id: "s1", name: "Sub" },
      item_group: { id: "g1", name: "Group" },
      on_hand_qty: 0,
      min_qty: 20,
      max_qty: 100,
      par_qty: 30,
      reorder_qty: 100,
      status: "critical",
      product_location_id: "pl-p1",
      code: "code-p1",
      local_name: null,
    },
  ],
};
vi.mock("./use-stock-replenishment", () => ({
  useStockReplenishment: () => ({
    data: [location],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));
// ตารางของคลังไม่ใช่สิ่งที่เทสต์นี้ตรวจ — แทนด้วยปุ่มเดียวที่ "ติ๊ก" สินค้าหนึ่งตัว
vi.mock("./stock-repl-location", () => ({
  StockReplLocation: (p: {
    onSelectionChange: (id: string, ids: Set<string>) => void;
  }) => (
    <button onClick={() => p.onSelectionChange("loc-1", new Set(["p1"]))}>
      pick-one
    </button>
  ),
}));
vi.mock("./stock-repl-pr-wizard", () => ({
  StockReplPrWizard: (p: { open: boolean }) =>
    p.open ? <div data-testid="pr-wizard" /> : null,
}));
vi.mock("./stock-repl-sr-wizard", () => ({
  StockReplSrWizard: (p: { open: boolean }) =>
    p.open ? <div data-testid="sr-wizard" /> : null,
}));

const { default: StockReplComponent } = await import("./stock-repl-component");

const L = en.storeOperation.stockReplenishment;
const VIEW = "store_operations.stock_replenishment.view";
const CREATE = "store_operations.stock_replenishment.create";

const renderWithOneSelected = () => {
  renderForm(<StockReplComponent />);
  fireEvent.click(screen.getByRole("button", { name: "pick-one" }));
  return {
    pr: screen.getByRole("button", { name: L.createPr }),
    sr: screen.getByRole("button", { name: L.createSr }),
  };
};

beforeEach(() => {
  granted.clear();
  creatable.purchase_request = true;
  creatable.store_requisition = true;
  vi.clearAllMocks();
});

describe("หน้าเติมสต็อก — ปุ่มสร้าง PR / SR ตามสิทธิ์ create ของหน้า", () => {
  it("มีแค่ view → สองปุ่มจาง กดแล้วเด้งกล่องไม่มีสิทธิ์ ไม่เปิด wizard", () => {
    granted.add(VIEW);
    const { pr, sr } = renderWithOneSelected();

    expect(pr).toHaveAttribute("aria-disabled", "true");
    expect(sr).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(pr);
    expect(dispatchPermissionDenied).toHaveBeenLastCalledWith(CREATE);
    fireEvent.click(sr);
    expect(dispatchPermissionDenied).toHaveBeenLastCalledWith(CREATE);
    expect(dispatchPermissionDenied).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId("pr-wizard")).toBeNull();
    expect(screen.queryByTestId("sr-wizard")).toBeNull();
  });

  it("มี create → สองปุ่มปกติ กดแล้วเปิด wizard ของตัวเอง", () => {
    granted.add(VIEW);
    granted.add(CREATE);
    const { pr, sr } = renderWithOneSelected();

    expect(pr).not.toHaveAttribute("aria-disabled");
    expect(sr).not.toHaveAttribute("aria-disabled");
    fireEvent.click(pr);
    expect(screen.getByTestId("pr-wizard")).toBeInTheDocument();
    fireEvent.click(sr);
    expect(screen.getByTestId("sr-wizard")).toBeInTheDocument();
    expect(dispatchPermissionDenied).not.toHaveBeenCalled();
  });

  it("มี create แต่ไม่มี workflow ที่เริ่มได้ → ยังบอกเหตุผลเรื่อง workflow เหมือนเดิม", () => {
    granted.add(CREATE);
    creatable.purchase_request = false;
    creatable.store_requisition = false;
    const { pr, sr } = renderWithOneSelected();

    expect(pr).toHaveAttribute("aria-disabled", "true");
    expect(sr).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(pr);
    expect(dispatchPermissionDenied).toHaveBeenLastCalledWith(
      undefined,
      en.procurement.purchaseRequest.noCreatableWorkflow,
    );
    fireEvent.click(sr);
    expect(dispatchPermissionDenied).toHaveBeenLastCalledWith(
      undefined,
      en.storeOperation.storeRequisition.noCreatableWorkflow,
    );
    expect(screen.queryByTestId("pr-wizard")).toBeNull();
    expect(screen.queryByTestId("sr-wizard")).toBeNull();
  });

  it("ไม่มีทั้ง create และ workflow → บอกเรื่องสิทธิ์ของหน้าก่อน", () => {
    granted.add(VIEW);
    creatable.purchase_request = false;
    const { pr } = renderWithOneSelected();

    fireEvent.click(pr);
    expect(dispatchPermissionDenied).toHaveBeenCalledWith(CREATE);
    expect(dispatchPermissionDenied).toHaveBeenCalledTimes(1);
  });
});
