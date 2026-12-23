import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import RoleComponent from "../role/role-component";
import NotificationTemplateComponent from "../notification-template/noti-tmpl";
import WorkflowComponent from "../workflow/wf-component";

/**
 * ปุ่ม "เพิ่ม" บนหัวหน้ารายการของ บทบาท / เทมเพลตแจ้งเตือน / ลำดับขั้น ไม่เคยเช็คสิทธิ์ —
 * ผู้ที่ถือแค่ view กดแล้วถูกพาไปหน้าสร้าง ทั้งที่ gateway ตรวจ `create` ของแต่ละ resource
 */
const access = vi.hoisted(() => ({ keys: new Set<string>() }));
const navigate = vi.hoisted(() => vi.fn());
const emptyList = vi.hoisted(() => () => ({
  data: { data: [], paginate: { total: 0 } },
  isLoading: false,
  error: null,
  refetch: () => undefined,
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
vi.mock("react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@/hooks/use-list-return", () => ({
  listReturnState: () => undefined,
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
    items: [],
    totalRecords: 0,
    isLoading: false,
    hasMore: false,
    isLoadingMore: false,
    sentinelRef: vi.fn(),
  }),
}));
vi.mock("./use-role", () => ({
  useRole: emptyList,
  useDeleteRole: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("../role/use-role-table", () => ({ useRoleTable: () => ({}) }));
vi.mock("@/hooks/use-notification-template", () => ({
  useNotificationTemplates: emptyList,
}));
vi.mock("../notification-template/use-noti-tmpl-table", () => ({
  useNotiTmplTable: () => ({}),
}));
vi.mock("@/hooks/use-workflow", () => ({
  WORKFLOW_LIST_HOOKS: new Proxy({}, { get: () => emptyList }),
}));
vi.mock("../workflow/use-wf-mutations", () => ({
  useDeleteWorkflow: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("../workflow/use-wf-row-mutations", () => ({
  useWfRowMutations: () => ({
    pendingId: null,
    toggleActive: vi.fn(),
    duplicate: vi.fn(),
  }),
}));
vi.mock("../workflow/use-wf-table", () => ({ useWfTable: () => ({}) }));
vi.mock("@/components/ui/data-grid/data-grid", () => ({
  DataGrid: () => null,
  DataGridContainer: () => null,
  DataGridScrollArea: () => null,
}));
vi.mock("@/components/ui/data-grid/data-grid-table", () => ({
  DataGridTable: () => null,
}));
vi.mock("@/components/ui/data-grid/data-grid-pagination", () => ({
  DataGridPagination: () => null,
}));
vi.mock("@/components/ui/delete-dialog", () => ({ DeleteDialog: () => null }));
vi.mock("@/components/empty-component", () => ({ default: () => null }));
vi.mock("@/components/search-input", () => ({ default: () => null }));
vi.mock("@/components/share/list-page-shell", () => ({
  ListPageShell: ({ actions }: { actions: React.ReactNode }) => (
    <div>{actions}</div>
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

const PAGES = [
  {
    name: "บทบาท",
    resource: "system_admin.role",
    label: "add",
    page: <RoleComponent />,
    target: ["/system-admin/role/new", undefined],
  },
  {
    name: "เทมเพลตแจ้งเตือน",
    resource: "configuration.notification_template",
    label: "add",
    page: <NotificationTemplateComponent />,
    target: ["/system-admin/notification-template/new"],
  },
  {
    name: "ลำดับขั้น (PR)",
    resource: "system_admin.workflow",
    label: "newWorkflow",
    page: <WorkflowComponent docType="purchase-request" />,
    target: ["/system-admin/workflow/new?type=purchase-request", undefined],
  },
] as const;

beforeEach(() => {
  vi.clearAllMocks();
});

describe.each(PAGES)(
  "ปุ่มเพิ่มของหน้า $name",
  ({ resource, label, page, target }) => {
    it("ถือ view / update / delete แต่ไม่มี create: ปุ่มจาง กดแล้วเด้งกล่องไม่มีสิทธิ์ ไม่ไปหน้าสร้าง", () => {
      access.keys = new Set(
        ["view", "update", "delete"].map((a) => `${resource}.${a}`),
      );
      render(page);
      const button = screen.getByRole("button", { name: label });
      expect(button).toHaveAttribute("aria-disabled", "true");
      expect(click(button)).toEqual([`${resource}.create`]);
      expect(navigate).not.toHaveBeenCalled();
    });

    it("ถือ create: ไปหน้าสร้าง", () => {
      access.keys = new Set([`${resource}.view`, `${resource}.create`]);
      render(page);
      const button = screen.getByRole("button", { name: label });
      expect(button).not.toHaveAttribute("aria-disabled");
      expect(click(button)).toEqual([]);
      expect(navigate.mock.calls).toEqual([[...target]]);
    });
  },
);
