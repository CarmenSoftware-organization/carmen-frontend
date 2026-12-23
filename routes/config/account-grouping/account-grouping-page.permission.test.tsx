import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";
import AccountGroupingPage from "./account-grouping-page";

/**
 * หน้าจัดกลุ่มบัญชีเคยไม่เช็คสิทธิ์สักปุ่ม — คนที่มีแค่ view เปิดฟอร์มเพิ่ม/แก้/ย้าย/ลบกลุ่ม
 * และผูก/ถอนบัญชีได้ แล้วไปตาย 403 ที่ API ซึ่งตรวจ
 * `accounting.config.gl` create/update/delete (gl-account-groups) และ
 * `configuration.chart_of_accounts.update` (ผูก/ถอนบัญชี = PUT chart-of-accounts)
 */
const GROUP = "accounting.config.gl";
const ACCOUNT = "configuration.chart_of_accounts";
const access = vi.hoisted(() => ({ keys: new Set<string>() }));
const updateAccount = vi.hoisted(() => vi.fn(async () => ({})));

vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    canWrite: true,
    can: (key: string) => access.keys.has(key),
  }),
}));
vi.mock("@/hooks/use-bu-code", () => ({ useBuCode: () => "BU" }));
// jsdom ไม่มี window.matchMedia ที่ useIsMobile เรียกตอน mount
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/hooks/use-error-toast", () => ({ useErrorToast: () => vi.fn() }));
const groups = vi.hoisted(() => [
  {
    id: "group-1",
    code: "1000",
    name: "Assets",
    level: 1,
    parent_id: null,
    category: "asset",
    sort_order: 1,
    is_active: true,
    account_count: 1,
    doc_version: 1,
  },
]);
const accounts = vi.hoisted(() => [
  {
    id: "acc-1",
    code: "1100",
    description_1: "Cash",
    description_2: null,
    category: "asset",
    nature: "debit",
    type: "balance_sheet",
    is_active: true,
    doc_version: 1,
    account_group_id: "group-1",
  },
]);
vi.mock("../shared/use-gl-account-groups", () => ({
  glAccountGroupsKey: (bu: string) => ["account-groups", bu],
  useGlAccountGroups: () => ({ data: groups, isLoading: false }),
}));
vi.mock("@/hooks/use-chart-of-account", () => ({
  useChartOfAccountAll: () => ({ data: accounts, isLoading: false }),
  useUpdateChartOfAccount: () => ({ mutateAsync: updateAccount }),
}));
vi.mock("./account-group-form-dialog", () => ({
  AccountGroupFormDialog: ({ open, mode }: { open: boolean; mode: string }) =>
    open ? <div>{`form-dialog-${mode}`}</div> : null,
}));
vi.mock("./account-group-move-dialog", () => ({
  AccountGroupMoveDialog: ({ open }: { open: boolean }) =>
    open ? <div>move-dialog</div> : null,
}));
vi.mock("./account-group-assign-dialog", () => ({
  AccountGroupAssignDialog: ({ open }: { open: boolean }) =>
    open ? <div>assign-dialog</div> : null,
}));
vi.mock("./account-group-unassign-warning-dialog", () => ({
  AccountGroupUnassignWarningDialog: () => null,
}));
vi.mock("@/components/search-input", () => ({ default: () => null }));

function renderPage() {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <IntlProvider locale="en" messages={en}>
          <AccountGroupingPage />
        </IntlProvider>
      </QueryClientProvider>
    </MemoryRouter>,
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

/** ปุ่มของกลุ่มมีทั้งในต้นไม้และแผงรายละเอียด — กดตัวแรกก็พอ ใช้ handler เดียวกัน */
const first = (name: string) => screen.getAllByRole("button", { name })[0];

beforeEach(() => {
  access.keys = new Set();
  updateAccount.mockClear();
});

describe("AccountGroupingPage — ด่านสิทธิ์", () => {
  it("ไม่ถือสิทธิ์เขียนสักตัว: ซ่อนปุ่มของกลุ่ม/บัญชี และปุ่มเพิ่มกลุ่มจาง", () => {
    renderPage();
    expect(screen.getAllByText("Assets").length).toBeGreaterThan(0);
    for (const name of [
      "Add Sub-Group",
      "Move Group",
      "Edit Group",
      "Delete Group",
      "Assign Account Code",
      "Unassign",
    ])
      expect(screen.queryByRole("button", { name })).toBeNull();

    const add = screen.getByRole("button", { name: "Add Group" });
    expect(add).toHaveAttribute("aria-disabled", "true");
    expect(deniedKeys(() => fireEvent.click(add))).toEqual([`${GROUP}.create`]);
    expect(screen.queryByText("form-dialog-add")).toBeNull();
  });

  it("ถือแค่ update ของกลุ่ม: แก้/ย้ายได้ ส่วนเพิ่ม ลบ ผูก ถอน เด้งกล่องไม่มีสิทธิ์ตามคีย์ของ API", () => {
    access.keys = new Set([`${GROUP}.update`]);
    renderPage();
    expect(
      deniedKeys(() => {
        fireEvent.click(first("Add Sub-Group"));
        fireEvent.click(first("Delete Group"));
        fireEvent.click(first("Assign Account Code"));
        fireEvent.click(first("Unassign"));
      }),
    ).toEqual([
      `${GROUP}.create`,
      `${GROUP}.delete`,
      `${ACCOUNT}.update`,
      `${ACCOUNT}.update`,
    ]);
    expect(screen.queryByText("assign-dialog")).toBeNull();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(updateAccount).not.toHaveBeenCalled();

    expect(deniedKeys(() => fireEvent.click(first("Edit Group")))).toEqual([]);
    expect(screen.getByText("form-dialog-edit")).toBeInTheDocument();
    expect(deniedKeys(() => fireEvent.click(first("Move Group")))).toEqual([]);
    expect(screen.getByText("move-dialog")).toBeInTheDocument();
  });

  it("ถือครบ: เพิ่มกลุ่มเปิดฟอร์ม ผูกบัญชีเปิด dialog และถอนบัญชีส่งคำขอ", async () => {
    access.keys = new Set([
      `${GROUP}.create`,
      `${GROUP}.update`,
      `${GROUP}.delete`,
      `${ACCOUNT}.update`,
    ]);
    renderPage();
    const add = screen.getByRole("button", { name: "Add Group" });
    expect(add).not.toHaveAttribute("aria-disabled");
    expect(
      deniedKeys(() => {
        fireEvent.click(add);
        fireEvent.click(first("Assign Account Code"));
        fireEvent.click(first("Unassign"));
      }),
    ).toEqual([]);
    expect(screen.getByText("form-dialog-add")).toBeInTheDocument();
    expect(screen.getByText("assign-dialog")).toBeInTheDocument();
    await vi.waitFor(() =>
      expect(updateAccount).toHaveBeenCalledWith(
        expect.objectContaining({ id: "acc-1", account_group_id: null }),
      ),
    );
  });
});
