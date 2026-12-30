import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import en from "@/messages/en.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import { renderForm } from "@/lib/test-utils/form-characterization";
import { PERMISSIONS } from "@/constant/permissions";
import type { ReportSchedule } from "@/types/report-schedule";

/**
 * ปุ่มสร้างกำหนดการและปุ่มลบของแถวต้องตามสิทธิ์ `report.schedule.create` / `.delete`
 *
 * เดิมหน้านี้ไม่ดูสิทธิ์เลย: ผู้ใช้ที่มีแค่ `report.schedule.view` กดสร้างได้ฟอร์ม และกดลบ →
 * ยืนยันแล้ว `DELETE reports/schedules/:id` ออกไปจริง (วัดบน Vercel 2026-12-23)
 * ทดสอบทั้งมุมมองตาราง (จอกว้าง) และมุมมองการ์ด (จอแคบ) เพราะปุ่มลบอยู่คนละคอมโพเนนต์
 */

const CREATE = PERMISSIONS.report.schedule.create;
const DELETE = PERMISSIONS.report.schedule.delete;
const VIEW = PERMISSIONS.report.schedule.view;
const UPDATE = PERMISSIONS.report.schedule.update;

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
vi.mock("@/hooks/use-bu-code", () => ({ useBuCode: () => "BU1" }));
// jsdom ไม่มี window.matchMedia ที่ useIsMobile เรียกตอน mount
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

// reference ต้องนิ่งข้าม render — ตารางใช้ data เป็น dep
const stub = vi.hoisted(() => {
  const schedule = {
    id: "sch-1",
    name: "Daily stock card",
    report_type: "Stock Card",
    format: "viewer_url",
    cron_expression: "0 8 * * *",
    schedule_config: { frequency: "daily", time: "08:00" },
    is_active: true,
    template_available: true,
  };
  return {
    width: { value: undefined as number | undefined },
    list: { data: [schedule], isLoading: false, refetch: () => undefined },
    remove: { mutateAsync: vi.fn(async () => undefined), isPending: false },
  };
});
vi.mock("./use-report-schedule", () => ({
  useReportSchedules: () => stub.list,
  useDeleteReportSchedule: () => stub.remove,
}));
// ความกว้างกล่องตาราง: undefined = ตาราง · แคบ = การ์ด
vi.mock("@/hooks/use-element-width", () => ({
  useElementWidth: () => [() => undefined, stub.width.value],
}));
// ฟอร์มสร้างมีชุด lookup ของตัวเอง — ที่นี่ดูแค่ว่ามันถูกเปิดหรือไม่
vi.mock("./create-schedule-dialog", () => ({
  CreateScheduleDialog: ({ open }: { open: boolean }) =>
    open ? <div data-testid="create-dialog" /> : null,
}));

const { default: ScheduleComponent } = await import("./schedule-component");

const S = en.reportSchedule;
const row: ReportSchedule = stub.list.data[0] as ReportSchedule;
const denied: (string | undefined)[] = [];
const onDenied = (e: Event) =>
  denied.push((e as CustomEvent<{ permission?: string }>).detail?.permission);

const renderPage = () =>
  renderForm(
    <TooltipProvider>
      <ScheduleComponent />
    </TooltipProvider>,
  );
const addButton = () => screen.getByRole("button", { name: S.createSchedule });
const deleteButton = () =>
  screen.getByRole("button", { name: en.common.delete });
const confirmOpen = () => screen.queryByText(S.deleteConfirm) !== null;

beforeEach(() => {
  granted.clear();
  granted.add(VIEW);
  vi.clearAllMocks();
  denied.length = 0;
  stub.width.value = undefined;
  window.addEventListener("permission-denied", onDenied);
});
afterEach(() => window.removeEventListener("permission-denied", onDenied));

describe.each([
  ["ตาราง", undefined],
  ["การ์ด (จอแคบ)", 480],
])("กำหนดการรายงาน — มุมมอง%s", (_label, width) => {
  beforeEach(() => {
    stub.width.value = width;
  });

  it("แถวทดสอบขึ้นในหน้า", () => {
    renderPage();
    expect(screen.getByText(row.name)).toBeInTheDocument();
  });

  it("มีแค่ view → ปุ่มสร้างและปุ่มลบจาง กดแล้วเด้ง dialog ไม่มีสิทธิ์ ไม่เปิดฟอร์ม/กล่องยืนยัน", async () => {
    renderPage();
    expect(addButton()).toHaveAttribute("aria-disabled", "true");
    expect(deleteButton()).toHaveAttribute("aria-disabled", "true");

    await userEvent.click(addButton());
    await userEvent.click(deleteButton());

    expect(denied).toEqual([CREATE, DELETE]);
    expect(screen.queryByTestId("create-dialog")).toBeNull();
    expect(confirmOpen()).toBe(false);
    expect(stub.remove.mutateAsync).not.toHaveBeenCalled();
  });

  it("view + update → ยังสร้างและลบไม่ได้ (update ไม่ได้ให้สิทธิ์สองปุ่มนี้)", async () => {
    granted.add(UPDATE);
    renderPage();
    await userEvent.click(addButton());
    await userEvent.click(deleteButton());
    expect(denied).toEqual([CREATE, DELETE]);
  });

  it("view + create → เปิดฟอร์มสร้างได้ แต่ปุ่มลบยังจาง", async () => {
    granted.add(CREATE);
    renderPage();
    expect(addButton()).not.toHaveAttribute("aria-disabled");
    expect(deleteButton()).toHaveAttribute("aria-disabled", "true");

    await userEvent.click(addButton());
    expect(screen.getByTestId("create-dialog")).toBeInTheDocument();
    expect(denied).toEqual([]);
  });

  it("view + delete → ลบได้จริงหลังยืนยัน แต่ปุ่มสร้างยังจาง", async () => {
    granted.add(DELETE);
    renderPage();
    expect(addButton()).toHaveAttribute("aria-disabled", "true");
    expect(deleteButton()).not.toHaveAttribute("aria-disabled");

    await userEvent.click(deleteButton());
    expect(confirmOpen()).toBe(true);
    expect(denied).toEqual([]);

    // ปุ่มยืนยันในกล่องใช้ป้ายเดียวกับปุ่มของแถว — ตัวท้ายสุดคือของกล่อง
    const buttons = screen.getAllByRole("button", { name: en.common.delete });
    await userEvent.click(buttons[buttons.length - 1]);
    expect(stub.remove.mutateAsync).toHaveBeenCalledWith(row.id);
  });
});
