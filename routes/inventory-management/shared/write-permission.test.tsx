import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { fireEvent, renderHook, screen } from "@testing-library/react";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";
import { PERMISSIONS } from "@/constant/permissions";
import { renderForm } from "@/lib/test-utils/form-characterization";
import type { PhysicalCountLocation } from "@/types/physical-count";
import type {
  PhysicalCountData,
  PhysicalCountDetail,
} from "@/types/physical-count";
import type {
  SpotCheckLocation,
  SpotCheckReviewData,
} from "@/types/spot-check";

/**
 * ปุ่มเขียนของหน้าตรวจนับ / Spot Check ต้องตามสิทธิ์ของเอกสาร
 *
 * เดิมหน้าพวกนี้เช็คแค่สิทธิ์ดู (ระดับหน้า): คนที่มีแค่ `physical_count.view` /
 * `spot_check.view` กดเริ่มนับ · บันทึก · ส่งผล · สร้าง · รีเซ็ต แล้วคำขอเขียนออกไปจริง
 * (ยืนยันบนหน้าจอจริง 2026-12-23) — ตอนนี้ปุ่มจาง และกดแล้วเด้ง dialog ไม่มีสิทธิ์
 */

const PC = PERMISSIONS.inventory_management.physical_count;
const SC = PERMISSIONS.inventory_management.spot_check;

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
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({ dateFormat: "yyyy-MM-dd" }),
}));
const navigate = vi.fn();
vi.mock("react-router", async (orig) => ({
  ...(await orig<typeof import("react-router")>()),
  useNavigate: () => navigate,
}));

const createCount = vi.fn();
const submitCount = vi.fn();
vi.mock("./use-physical-count", () => ({
  useCreatePhysicalCount: () => ({ mutate: createCount, isPending: false }),
  useSubmitPhysicalCount: () => ({ mutate: submitCount, isPending: false }),
}));
const resetSpotCheck = vi.fn();
const submitSpotCheck = vi.fn();
vi.mock("../spot-check/use-sc", () => ({
  useResetSpotCheck: () => ({ mutate: resetSpotCheck, isPending: false }),
  useSubmitSpotCheck: () => ({ mutate: submitSpotCheck, isPending: false }),
}));
vi.mock("@/hooks/use-entities-by-ids", () => ({
  useEntitiesByIds: () => ({ items: [] }),
}));
vi.mock("@/hooks/use-unit", () => ({ useUnit: () => ({ data: [] }) }));

const { useOpenPhysicalCount } = await import("./use-open-physical-count");
const { PcLocationRow } = await import("./pc-location-row");
const { PcReviewComponent } =
  await import("../physical-count/pc-review-component");
const { ScLocationRow } = await import("../spot-check/sc-location-row");
const { ScReviewComponent } = await import("../spot-check/sc-review-component");

const location = (over: Partial<PhysicalCountLocation>) =>
  ({
    id: "loc-1",
    code: "1SR01",
    name: "Store Room",
    location_type: "inventory",
    physical_count_type: "yes",
    product_counted: 0,
    product_total: 5,
    physical_count_status: "not_started",
    physical_count_id: null,
    start_counting_at: null,
    completed_at: null,
    ...over,
  }) as PhysicalCountLocation;

// hook ใช้ข้อความแปล (toast ตอนเปิดใบไม่สำเร็จ) — renderHook ต้องมี provider เอง
const withIntl = ({ children }: { children: ReactNode }) => (
  <IntlProvider locale="en" messages={en}>
    {children}
  </IntlProvider>
);
const renderOpenHook = () =>
  renderHook(() => useOpenPhysicalCount(), { wrapper: withIntl });

beforeEach(() => {
  granted.clear();
  vi.clearAllMocks();
});

describe("physical count: opening a count sheet needs physical_count.create", () => {
  it("refuses to create a sheet without the permission", () => {
    const { result } = renderOpenHook();
    result.current.open(location({}), "round-1");
    expect(createCount).not.toHaveBeenCalled();
    expect(dispatchPermissionDenied).toHaveBeenCalledWith(PC.create);
    expect(result.current.createDenied).toBe(true);
  });

  it("creates the sheet with the permission", () => {
    granted.add(PC.create);
    const { result } = renderOpenHook();
    result.current.open(location({}), "round-1");
    expect(createCount).toHaveBeenCalledTimes(1);
    expect(dispatchPermissionDenied).not.toHaveBeenCalled();
  });

  it("still opens an existing sheet for a view-only user", () => {
    const { result } = renderOpenHook();
    result.current.open(
      location({
        physical_count_id: "pc-9",
        physical_count_status: "in_progress",
      }),
      "round-1",
    );
    expect(navigate).toHaveBeenCalledWith(
      "/inventory-management/physical-count/pc-9/entry",
      expect.anything(),
    );
    expect(dispatchPermissionDenied).not.toHaveBeenCalled();
  });

  it("fades Start on a location row without the permission, not Resume", () => {
    renderForm(
      <>
        <PcLocationRow item={location({})} onAction={vi.fn()} />
        <PcLocationRow
          item={location({
            id: "loc-2",
            name: "Kitchen",
            physical_count_id: "pc-9",
            physical_count_status: "in_progress",
          })}
          onAction={vi.fn()}
        />
      </>,
    );
    expect(screen.getByRole("button", { name: "Start" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByRole("button", { name: "Resume" })).not.toHaveAttribute(
      "aria-disabled",
    );
  });

  it("does not fade Start with the permission", () => {
    granted.add(PC.create);
    renderForm(<PcLocationRow item={location({})} onAction={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Start" })).not.toHaveAttribute(
      "aria-disabled",
    );
  });
});

const countReview = {
  id: "pc-9",
  location_code: "1SR01",
  location_name: "Store Room",
  doc_version: 3,
  details: [] as PhysicalCountDetail[],
} as unknown as PhysicalCountData;

describe("physical count: submitting the result needs physical_count.update", () => {
  it("blocks Submit without the permission", () => {
    renderForm(<PcReviewComponent physicalCountReview={countReview} />);
    const submit = screen.getByRole("button", { name: "Submit" });
    expect(submit).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(submit);
    expect(submitCount).not.toHaveBeenCalled();
    expect(dispatchPermissionDenied).toHaveBeenCalledWith(PC.update);
  });

  it("submits with the permission", () => {
    granted.add(PC.update);
    renderForm(<PcReviewComponent physicalCountReview={countReview} />);
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(submitCount).toHaveBeenCalledTimes(1);
  });
});

const spotLocation = (over: Partial<SpotCheckLocation>) =>
  ({
    location_id: "loc-1",
    code: "1SR01",
    name: "Store Room",
    location_type: "inventory",
    physical_count_type: "yes",
    spot_check_count: 0,
    latest_spot_check: null,
    ...over,
  }) as SpotCheckLocation;

const openSpotCheck = {
  id: "sc-1",
  spot_check_no: "SC26120001",
  doc_status: "in_progress",
  method: "random",
  size: 3,
  counted: 1,
  start_date: "2026-12-20T03:00:00.000Z",
  end_date: null,
} as SpotCheckLocation["latest_spot_check"];

describe("spot check: Start needs spot_check.create, Reset needs spot_check.update", () => {
  it("blocks Start without the permission", () => {
    const onStart = vi.fn();
    renderForm(
      <ScLocationRow
        item={spotLocation({})}
        tone="info"
        onStart={onStart}
        onResume={vi.fn()}
      />,
    );
    const start = screen.getByRole("button", { name: "Start" });
    expect(start).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(start);
    expect(onStart).not.toHaveBeenCalled();
    expect(dispatchPermissionDenied).toHaveBeenCalledWith(SC.create);
  });

  it("starts with the permission", () => {
    granted.add(SC.create);
    const onStart = vi.fn();
    renderForm(
      <ScLocationRow
        item={spotLocation({})}
        tone="info"
        onStart={onStart}
        onResume={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it("blocks Reset without the permission but leaves Resume alone", () => {
    const onResume = vi.fn();
    renderForm(
      <ScLocationRow
        item={spotLocation({ latest_spot_check: openSpotCheck })}
        tone="warning"
        onStart={vi.fn()}
        onResume={onResume}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(dispatchPermissionDenied).toHaveBeenCalledWith(SC.update);
    expect(screen.queryByText("Reset Spot Check")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it("opens the reset confirmation with the permission", () => {
    granted.add(SC.update);
    renderForm(
      <ScLocationRow
        item={spotLocation({ latest_spot_check: openSpotCheck })}
        tone="warning"
        onStart={vi.fn()}
        onResume={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(dispatchPermissionDenied).not.toHaveBeenCalled();
    expect(screen.getByText("Reset Spot Check")).toBeInTheDocument();
  });
});

const spotReview: SpotCheckReviewData = {
  id: "sc-1",
  total: 0,
  matched: 0,
  variant: 0,
  items: [],
  doc_version: 2,
};

describe("spot check: submitting the result needs spot_check.update", () => {
  it("blocks Submit without the permission", () => {
    renderForm(<ScReviewComponent review={spotReview} />);
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(submitSpotCheck).not.toHaveBeenCalled();
    expect(dispatchPermissionDenied).toHaveBeenCalledWith(SC.update);
  });

  it("submits with the permission", () => {
    granted.add(SC.update);
    renderForm(<ScReviewComponent review={spotReview} />);
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(submitSpotCheck).toHaveBeenCalledTimes(1);
  });
});
