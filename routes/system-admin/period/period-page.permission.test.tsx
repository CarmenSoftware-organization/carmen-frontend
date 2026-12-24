import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PeriodPage from "./period-page";

/**
 * หน้างวดบัญชีเช็คสิทธิ์แค่ปุ่มปิด/เปิดงวด — "สร้างปีบัญชี" (POST gl-periods/years →
 * `accounting.config.gl.create`) และ "เติมรอบ" ของแท็บสินค้าคงคลัง (POST inventory-periods/next →
 * `system_admin.inventory_period.create`) เปิดให้คนที่มีแค่ view
 */
const GL = "accounting.config.gl";
const INV = "system_admin.inventory_period";
const access = vi.hoisted(() => ({ keys: new Set<string>() }));
const tab = vi.hoisted(() => ({ active: "gl" as "gl" | "inventory" }));

vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    canWrite: true,
    can: (key: string) => access.keys.has(key),
  }),
}));
vi.mock("use-intl", () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("./use-period-tabs", () => ({
  usePeriodTabs: () => ({
    tabs: ["gl", "inventory"],
    active: tab.active,
    setActive: vi.fn(),
    licensedPeriodModules: [],
  }),
}));
vi.mock("@/hooks/use-accounting-master", () => ({
  useGlPeriods: () => ({ data: [], isLoading: false }),
}));
vi.mock("@/hooks/use-bu-code", () => ({ useBuCode: () => "BU" }));
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({ currentPeriod: undefined }),
}));
vi.mock("@/hooks/use-export-error-toast", () => ({
  useExportErrorToast: () => vi.fn(),
}));
vi.mock("./use-inventory-period", () => ({
  // 1 รอบที่เปิดอยู่ → ยังเติมได้อีก 11 รอบ (รายการเมนูไม่ถูกปิดตายด้วยเหตุผลอื่น)
  useInventoryPeriodAll: () => ({
    data: [{ id: "p-1", period: "2612", status: "open" }],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useGenerateNextInventoryPeriod: () => ({ mutate: vi.fn(), isPending: false }),
  useExportInventoryPeriod: () => ({
    exportInventoryPeriod: vi.fn(),
    isExporting: false,
  }),
}));
vi.mock("./period-board", () => ({
  inventoryToBoardPeriods: () => [],
  PeriodBoard: () => null,
  PeriodBoardSkeleton: () => null,
}));
vi.mock("./module-period-board", () => ({ ModulePeriodBoard: () => null }));
vi.mock("./period-year-table", () => ({ PeriodYearTable: () => null }));
vi.mock("@/components/accounting-period/close-period-panel", () => ({
  ClosePeriodPanel: () => null,
}));
vi.mock("@/components/ui/confirm-dialog", () => ({
  ConfirmDialog: ({ open }: { open: boolean }) =>
    open ? <div>generate-confirm</div> : null,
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

/** รัน `act` แล้วคืนคีย์ที่กล่อง "ไม่มีสิทธิ์ใช้งาน" ถูกเรียกด้วย */
async function denied(act: () => unknown): Promise<string[]> {
  const seen: string[] = [];
  const onDenied = (e: Event) =>
    seen.push((e as CustomEvent<{ permission: string }>).detail.permission);
  window.addEventListener("permission-denied", onDenied);
  await act();
  window.removeEventListener("permission-denied", onDenied);
  return seen;
}

beforeEach(() => {
  access.keys = new Set([`${GL}.view`, `${INV}.view`]);
  tab.active = "gl";
});

describe("PeriodPage — สร้างปีบัญชี (accounting.config.gl.create)", () => {
  it("มีแค่ view: ปุ่มจาง กดแล้วเด้งกล่องไม่มีสิทธิ์ ไม่เปิดกล่องสร้างปี", async () => {
    render(<PeriodPage />);
    const button = screen.getByRole("button", { name: "generateYear" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(await denied(() => fireEvent.click(button))).toEqual([
      `${GL}.create`,
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("ถือ close / reopen แต่ไม่มี create: ยังถูกกัน", async () => {
    access.keys.add(`${GL}.close`).add(`${GL}.reopen`);
    render(<PeriodPage />);
    expect(
      await denied(() =>
        fireEvent.click(screen.getByRole("button", { name: "generateYear" })),
      ),
    ).toEqual([`${GL}.create`]);
  });

  it("ถือ create: เปิดกล่องสร้างปี", async () => {
    access.keys.add(`${GL}.create`);
    render(<PeriodPage />);
    const button = screen.getByRole("button", { name: "generateYear" });
    expect(button).not.toHaveAttribute("aria-disabled");
    expect(await denied(() => fireEvent.click(button))).toEqual([]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("PeriodPage — เติมรอบสินค้าคงคลัง (system_admin.inventory_period.create)", () => {
  const openMenu = async () => {
    tab.active = "inventory";
    render(<PeriodPage />);
    await userEvent.click(
      screen.getByRole("button", { name: "aria.moreActions" }),
    );
    return screen.getByRole("menuitem", { name: /generateNext/ });
  };

  it("มีแค่ view: รายการเมนูจาง กดแล้วเด้งกล่องไม่มีสิทธิ์ ไม่เปิดกล่องยืนยัน", async () => {
    const item = await openMenu();
    expect(item).toHaveAttribute("aria-disabled", "true");
    expect(await denied(() => userEvent.click(item))).toEqual([
      `${INV}.create`,
    ]);
    expect(screen.queryByText("generate-confirm")).toBeNull();
  });

  it("ถือ create: เปิดกล่องยืนยันเติมรอบ", async () => {
    access.keys.add(`${INV}.create`);
    const item = await openMenu();
    expect(item).not.toHaveAttribute("aria-disabled");
    expect(await denied(() => userEvent.click(item))).toEqual([]);
    expect(screen.getByText("generate-confirm")).toBeInTheDocument();
  });
});
