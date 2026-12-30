import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import RunningCodeComponent from "./running-code-component";

/**
 * หน้ารหัสลำดับเช็คสิทธิ์แค่ปุ่มลบของแถว — "สร้างรหัสลำดับเริ่มต้น" ยิง POST ทันทีที่กด และ
 * "เพิ่มรหัสลำดับ" / กดแถวเพื่อแก้ไข เปิด dialog ให้คนที่มีแค่ view ทั้งที่ gateway ตรวจ
 * `system_admin.running_code` create (POST, POST init) กับ update (PUT)
 */
const RESOURCE = "system_admin.running_code";
const access = vi.hoisted(() => ({ keys: new Set<string>() }));
const init = vi.hoisted(() => vi.fn());
const row = vi.hoisted(() => ({
  id: "rc-1",
  type: "PR",
  note: "",
  config: {},
}));

vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    canWrite: true,
    can: (key: string) => access.keys.has(key),
  }),
}));
vi.mock("use-intl", () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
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
    items: [row],
    totalRecords: 1,
    isLoading: false,
    hasMore: false,
    isLoadingMore: false,
    sentinelRef: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-export-error-toast", () => ({
  useExportErrorToast: () => vi.fn(),
}));
vi.mock("./use-running-code", () => ({
  useRunningCode: vi.fn(),
  useDeleteRunningCode: () => ({ mutate: vi.fn(), isPending: false }),
  useInitRunningCode: () => ({ mutate: init, isPending: false }),
  useExportRunningCode: () => ({
    exportRunningCode: vi.fn(),
    isExporting: false,
  }),
}));
vi.mock("./use-running-code-table", () => ({
  useRunningCodeTable: () => ({}),
}));
vi.mock("./running-code-card", () => ({
  default: ({
    item,
    onEdit,
  }: {
    item: typeof row;
    onEdit: (item: typeof row) => void;
  }) => <button onClick={() => onEdit(item)}>open {item.type}</button>,
}));
vi.mock("./running-code-dialog", () => ({
  RunningCodeDialog: ({
    open,
    runningCode,
  }: {
    open: boolean;
    runningCode: typeof row | null;
  }) => (open ? <div>{runningCode ? "dialog-edit" : "dialog-add"}</div> : null),
}));
vi.mock("@/components/ui/delete-dialog", () => ({ DeleteDialog: () => null }));
vi.mock("@/components/search-input", () => ({ default: () => null }));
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

/** กดปุ่ม แล้วคืนคีย์ที่กล่อง "ไม่มีสิทธิ์ใช้งาน" ถูกเรียกด้วย */
function click(el: HTMLElement): string[] {
  const seen: string[] = [];
  const onDenied = (e: Event) =>
    seen.push((e as CustomEvent<{ permission: string }>).detail.permission);
  window.addEventListener("permission-denied", onDenied);
  fireEvent.click(el);
  window.removeEventListener("permission-denied", onDenied);
  return seen;
}
const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  vi.clearAllMocks();
  access.keys = new Set([`${RESOURCE}.view`]);
});

describe("RunningCodeComponent — ด่านสิทธิ์", () => {
  it("มีแค่ view: สร้างรหัสเริ่มต้น / เพิ่ม จาง กดแล้วเด้งกล่องไม่มีสิทธิ์ (create) และไม่ยิง init", () => {
    render(<RunningCodeComponent />);
    expect(button("init")).toHaveAttribute("aria-disabled", "true");
    expect(button("add")).toHaveAttribute("aria-disabled", "true");
    expect(click(button("init"))).toEqual([`${RESOURCE}.create`]);
    expect(click(button("add"))).toEqual([`${RESOURCE}.create`]);
    expect(init).not.toHaveBeenCalled();
    expect(screen.queryByText("dialog-add")).toBeNull();
  });

  it("มีแค่ view: กดแถวเพื่อแก้ไข เด้งกล่องไม่มีสิทธิ์ (update) ไม่เปิด dialog", () => {
    render(<RunningCodeComponent />);
    expect(click(button("open PR"))).toEqual([`${RESOURCE}.update`]);
    expect(screen.queryByText("dialog-edit")).toBeNull();
  });

  it("ถือ update อย่างเดียว: แก้ไขได้ แต่สร้างรหัสเริ่มต้น / เพิ่ม (create) ยังถูกกัน", () => {
    access.keys.add(`${RESOURCE}.update`);
    render(<RunningCodeComponent />);
    expect(click(button("open PR"))).toEqual([]);
    expect(screen.getByText("dialog-edit")).toBeInTheDocument();
    expect(click(button("init"))).toEqual([`${RESOURCE}.create`]);
    expect(init).not.toHaveBeenCalled();
  });

  it("ถือ create: สร้างรหัสเริ่มต้นยิงจริง และปุ่มเพิ่มเปิด dialog", () => {
    access.keys.add(`${RESOURCE}.create`);
    render(<RunningCodeComponent />);
    expect(button("init")).not.toHaveAttribute("aria-disabled");
    expect(click(button("init"))).toEqual([]);
    expect(init).toHaveBeenCalledTimes(1);
    expect(click(button("add"))).toEqual([]);
    expect(screen.getByText("dialog-add")).toBeInTheDocument();
  });
});
