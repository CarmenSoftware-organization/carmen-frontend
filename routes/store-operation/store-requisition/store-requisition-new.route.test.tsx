import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";
import { ApiError } from "@/lib/api-error";
import type { StoreRequisitionTemplate } from "@/types/store-requisition";

/**
 * สัญญา URL ของการเปิดใบเบิกจากแม่แบบ — widget "แม่แบบใบเบิกของฉัน" บน dashboard ลิงก์ตรงมาที่
 * `/store-operation/store-requisition/new?template_id=<id>` (ไม่มี state ของ router)
 * ส่วนหน้าเลือกแม่แบบส่งแม่แบบที่กรองจำนวนแล้วมาทาง state ด้วย id เดียวกัน
 *
 * ฟอร์มจริงหนัก (lookup/คลัง/dimension ยิง API หลายเส้น) — mock ไว้แล้วดูแค่ว่ามันได้แม่แบบตัวไหน
 */

const formProps = vi.fn();
vi.mock("./sr-form", () => ({
  StoreRequisitionForm: (props: {
    fromTemplate?: StoreRequisitionTemplate;
  }) => {
    formProps(props);
    return (
      <div data-testid="sr-form">{props.fromTemplate?.name ?? "blank"}</div>
    );
  },
}));
vi.mock("./use-sr", () => ({
  useStoreRequisitionById: () => ({ data: undefined, isError: false }),
}));
const byId = vi.fn();
vi.mock("../shared/use-sr-template", () => ({
  useSrTemplateById: (id: string | undefined) => byId(id),
}));
vi.mock("@/components/share/create-workflow-gate", () => ({
  CreateWorkflowGate: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/components/loader/doc-page-skeleton", () => ({
  DocPageSkeleton: () => <div data-testid="skeleton" />,
}));

const { Component } = await import("./store-requisition-new.route");

const TEMPLATE_ID = "019638a6-2a00-7c4f-8e46-9b7a52c80c4d";
const fullTemplate = {
  id: TEMPLATE_ID,
  name: "Full template",
  is_active: true,
} as StoreRequisitionTemplate;

function renderAt(
  entry: string | { pathname: string; search: string; state: unknown },
) {
  return render(
    <IntlProvider locale="en" messages={en}>
      <MemoryRouter initialEntries={[entry]}>
        <Component />
      </MemoryRouter>
    </IntlProvider>,
  );
}

beforeEach(() => {
  formProps.mockReset();
  byId.mockReset();
});

describe("/store-operation/store-requisition/new?template_id=", () => {
  it("a direct link fetches the template by id and prefills the form with it", () => {
    byId.mockImplementation((id) =>
      id
        ? { data: fullTemplate, error: null, refetch: vi.fn() }
        : { data: undefined, error: null, refetch: vi.fn() },
    );
    renderAt(
      `/store-operation/store-requisition/new?template_id=${TEMPLATE_ID}`,
    );

    expect(byId).toHaveBeenCalledWith(TEMPLATE_ID);
    expect(screen.getByTestId("sr-form")).toHaveTextContent("Full template");
    expect(formProps).toHaveBeenLastCalledWith(
      expect.objectContaining({ fromTemplate: fullTemplate }),
    );
  });

  it("waits on a skeleton until the template arrives (useForm reads defaults once)", () => {
    byId.mockReturnValue({ data: undefined, error: null, refetch: vi.fn() });
    renderAt(
      `/store-operation/store-requisition/new?template_id=${TEMPLATE_ID}`,
    );

    expect(screen.getByTestId("skeleton")).toBeInTheDocument();
    expect(screen.queryByTestId("sr-form")).toBeNull();
  });

  it("uses the quantity-filtered template from router state and skips the fetch", () => {
    byId.mockReturnValue({ data: undefined, error: null, refetch: vi.fn() });
    const picked = { ...fullTemplate, name: "Picked lines only" };
    renderAt({
      pathname: "/store-operation/store-requisition/new",
      search: `?template_id=${TEMPLATE_ID}`,
      state: { template: picked },
    });

    expect(byId).toHaveBeenCalledWith(undefined);
    expect(screen.getByTestId("sr-form")).toHaveTextContent(
      "Picked lines only",
    );
  });

  it("ignores router state that belongs to another template id", () => {
    byId.mockImplementation((id) =>
      id
        ? { data: fullTemplate, error: null, refetch: vi.fn() }
        : { data: undefined, error: null, refetch: vi.fn() },
    );
    renderAt({
      pathname: "/store-operation/store-requisition/new",
      search: `?template_id=${TEMPLATE_ID}`,
      state: { template: { ...fullTemplate, id: "other", name: "Stale" } },
    });

    expect(byId).toHaveBeenCalledWith(TEMPLATE_ID);
    expect(screen.getByTestId("sr-form")).toHaveTextContent("Full template");
  });

  it("shows 'template not found' for a deleted template instead of a blank form", async () => {
    const notFound = await ApiError.from(
      new Response(JSON.stringify({ message: "Not found" }), { status: 404 }),
      "Failed to fetch store requisition template",
    );
    byId.mockReturnValue({
      data: undefined,
      error: notFound,
      refetch: vi.fn(),
    });
    renderAt(
      `/store-operation/store-requisition/new?template_id=${TEMPLATE_ID}`,
    );

    expect(
      screen.getByText(en.storeOperation.storeRequisition.templateNotFound),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("sr-form")).toBeNull();
  });

  it("without template_id it is the plain blank form", () => {
    byId.mockReturnValue({ data: undefined, error: null, refetch: vi.fn() });
    renderAt("/store-operation/store-requisition/new");

    expect(byId).toHaveBeenCalledWith(undefined);
    expect(screen.getByTestId("sr-form")).toHaveTextContent("blank");
  });
});
