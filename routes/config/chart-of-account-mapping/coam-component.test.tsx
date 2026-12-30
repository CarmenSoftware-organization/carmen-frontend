import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";
import CoamComponent from "./coam-component";

const listSpy = vi.fn();
const reviewSpy = vi.fn();
// สิทธิ์ที่ผู้ใช้ถือ + แถวที่ติ๊กอยู่ — เทสต์ชุด "ด่านสิทธิ์" สลับค่าสองตัวนี้
const access = vi.hoisted(() => ({
  keys: new Set<string>(),
  selected: [] as { id: string }[],
}));
const RESOURCE = "configuration.chart_of_account_mapping";

vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    canWrite: true,
    can: (key: string) => access.keys.has(key),
  }),
}));

vi.mock("./use-account-mapping", () => ({
  EMPTY_COUNTS: { incomplete: 0, overridden: 0, default: 0, unreviewed: 0 },
  useAccountMappingInfinite: (q: unknown) => {
    listSpy(q);
    return {
      data: undefined,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    };
  },
  useReviewAccountMapping: () => ({ mutate: reviewSpy, isPending: false }),
  useReviewAccountMappingByFilter: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateAccountMapping: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("../shared/use-accounting-config-edit", () => ({
  useAccountingConfigEdit: () => true,
}));
vi.mock("@/hooks/use-error-toast", () => ({ useErrorToast: () => vi.fn() }));
vi.mock("./use-coam-table", () => ({
  useCoamTable: () => ({
    resetRowSelection: vi.fn(),
    setRowSelection: vi.fn(),
    getSelectedRowModel: () => ({
      rows: access.selected.map((original) => ({ original })),
    }),
  }),
}));
vi.mock("@/hooks/use-list-filters", () => ({
  useListFilters: () => ({
    values: {},
    activeFilters: [],
    setValue: vi.fn(),
    view: {
      canManageBu: false,
      existingNames: [],
      saveOrUpdate: vi.fn(),
    },
  }),
}));
vi.mock("@/components/share/list-page-shell", () => ({
  ListPageShell: ({
    actions,
    toolbar,
    children,
  }: {
    actions: React.ReactNode;
    toolbar: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div>
      {actions}
      {toolbar}
      {children}
    </div>
  ),
}));
vi.mock("@/components/list-filter/list-toolbar", () => ({
  ListToolbar: () => null,
}));
vi.mock("@/components/list-filter/save-view-dialog", () => ({
  SaveViewDialog: () => null,
}));
vi.mock("@/components/ui/data-grid/data-grid", () => ({
  DataGrid: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DataGridContainer: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  DataGridScrollArea: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/components/ui/data-grid/data-grid-table", () => ({
  DataGridTable: () => null,
}));
vi.mock("./coam-edit-sheet", () => ({ CoamEditSheet: () => null }));
vi.mock("./coam-generate-dialog", () => ({
  CoamGenerateDialog: ({ open }: { open: boolean }) =>
    open ? <div>generate-dialog</div> : null,
}));
vi.mock("./coam-batch-edit-sheet", () => ({
  CoamBatchEditSheet: ({ open }: { open: boolean }) =>
    open ? <div>batch-sheet</div> : null,
}));

const lastQuery = () =>
  listSpy.mock.calls[listSpy.mock.calls.length - 1][0] as {
    sort?: string;
    mapping_type: string;
  };

function renderAt(search: string) {
  window.history.replaceState({}, "", `/${search}`);
  return render(
    <IntlProvider locale="en" messages={en}>
      <MemoryRouter>
        <CoamComponent />
      </MemoryRouter>
    </IntlProvider>,
  );
}

beforeEach(() => {
  listSpy.mockClear();
  reviewSpy.mockClear();
  access.keys = new Set([`${RESOURCE}.create`, `${RESOURCE}.update`]);
  access.selected = [];
  window.history.replaceState({}, "", "/");
});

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

describe("CoamComponent — sort guard", () => {
  it.each([
    "location",
    "location_type",
    "category",
    "sub_category",
    "item_group",
    "movement",
    "adjustment_type",
    "cost_center",
    "account",
  ])("ส่ง sort ของคอลัมน์ %s ไป backend", (col) => {
    renderAt(`?sort=${col}:desc`);
    expect(lastQuery().sort).toBe(`${col}:desc`);
  });

  it("ไม่ส่ง sort ของคอลัมน์ status (backend ไม่รับ)", () => {
    renderAt("?sort=status:asc");
    expect(lastQuery().sort).toBeUndefined();
  });

  it("ไม่ส่ง sort ของคอลัมน์ที่ไม่รู้จัก", () => {
    renderAt("?sort=bogus:asc");
    expect(lastQuery().sort).toBeUndefined();
  });

  it("ไม่มี sort -> ไม่ส่ง", () => {
    renderAt("");
    expect(lastQuery().sort).toBeUndefined();
  });

  it("สลับแท็บแล้วล้าง sort ออกจาก URL และ query", () => {
    renderAt("?sort=account:desc");
    expect(lastQuery()).toMatchObject({
      mapping_type: "AP",
      sort: "account:desc",
    });
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Post to GL/ }), {
      button: 0,
    });
    expect(new URLSearchParams(window.location.search).has("sort")).toBe(false);
    expect(window.location.search).toContain("tab=GL");
    expect(lastQuery()).toMatchObject({ mapping_type: "GL" });
    expect(lastQuery().sort).toBeUndefined();
  });
});

/**
 * ปุ่มบนหัวหน้าเคยไม่เช็คสิทธิ์เลย — คนที่มีแค่ view กด "ยืนยันว่าตรวจแล้ว" แล้วคำขอ
 * POST account-mapping/review ถูกส่งจริง (API ตอบ 403) API ตรวจ create สำหรับ generate
 * และ update สำหรับ review / batch-update จึงต้องใช้คีย์เดียวกันต่อปุ่ม
 */
describe("CoamComponent — ด่านสิทธิ์ของปุ่มบนหัวหน้า", () => {
  it("ไม่มี create: ปุ่มสร้างรายการจาง กดแล้วเด้งกล่องไม่มีสิทธิ์ ไม่เปิด dialog", () => {
    access.keys = new Set([`${RESOURCE}.update`]);
    renderAt("");
    const generate = screen.getByRole("button", {
      name: "Generate mapping rows",
    });
    expect(generate).toHaveAttribute("aria-disabled", "true");
    expect(deniedKeys(() => fireEvent.click(generate))).toEqual([
      `${RESOURCE}.create`,
    ]);
    expect(screen.queryByText("generate-dialog")).toBeNull();
  });

  it("มี create: ปุ่มสร้างรายการเปิด dialog", () => {
    renderAt("");
    const generate = screen.getByRole("button", {
      name: "Generate mapping rows",
    });
    expect(generate).not.toHaveAttribute("aria-disabled");
    expect(deniedKeys(() => fireEvent.click(generate))).toEqual([]);
    expect(screen.getByText("generate-dialog")).toBeInTheDocument();
  });

  it("ไม่มี update: แก้หลายรายการ / ยืนยันว่าตรวจแล้ว จาง และไม่ส่งคำขอ", () => {
    access.keys = new Set([`${RESOURCE}.create`]);
    access.selected = [{ id: "row-1" }];
    renderAt("");
    const edit = screen.getByRole("button", { name: /^Edit/ });
    const review = screen.getByRole("button", { name: /^Mark as reviewed/ });
    expect(edit).toHaveAttribute("aria-disabled", "true");
    expect(review).toHaveAttribute("aria-disabled", "true");
    expect(
      deniedKeys(() => {
        fireEvent.click(edit);
        fireEvent.click(review);
      }),
    ).toEqual([`${RESOURCE}.update`, `${RESOURCE}.update`]);
    expect(screen.queryByText("batch-sheet")).toBeNull();
    expect(reviewSpy).not.toHaveBeenCalled();
  });

  it("มี update: แก้หลายรายการเปิด sheet และยืนยันว่าตรวจแล้วส่งคำขอ", () => {
    access.selected = [{ id: "row-1" }];
    renderAt("");
    fireEvent.click(screen.getByRole("button", { name: /^Edit/ }));
    expect(screen.getByText("batch-sheet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Mark as reviewed/ }));
    expect(reviewSpy).toHaveBeenCalledWith(
      { ids: ["row-1"] },
      expect.anything(),
    );
  });
});
