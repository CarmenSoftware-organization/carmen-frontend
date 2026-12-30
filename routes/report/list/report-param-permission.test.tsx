import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";
import { setRuntimeConfigForTests } from "@/lib/runtime-config";
import { PERMISSIONS } from "@/constant/permissions";
import type { Report } from "@/types/report";

/**
 * ปุ่มเรียกดูรายงาน / ส่งออกข้อมูล / ส่งออก Excel ต้องตามสิทธิ์ `report.list.create`
 * ("Generate report" ใน permission catalog)
 *
 * เดิม dialog นี้ไม่ดูสิทธิ์เลย: ผู้ใช้ที่มีแค่ `report.list.view` กดเรียกดูแล้ว
 * `POST reports/viewer` ออกไปจริง (วัดบน Vercel 2026-12-23) ตอนนี้หน้ารายการส่ง
 * `deniedPermission` มาเมื่อผู้ใช้ไม่มีสิทธิ์ — ปุ่มจางและกดแล้วเด้ง dialog ไม่มีสิทธิ์
 */

vi.mock("@/hooks/use-bu-code", () => ({ useBuCode: () => "BU1" }));

const { ReportParamDialog } = await import("./report-param-dialog");

const GENERATE = PERMISSIONS.report.list.create;
const R = en.report;

// รายงานที่ไม่มีพารามิเตอร์ — ฟอร์มผ่านเสมอ ผลจึงขึ้นกับสิทธิ์อย่างเดียว
const report = {
  Id: 1,
  ReportName: "Product List",
  Dialog: "",
  _templateId: "tpl-1",
  _hasExport: true,
  _hasExcel: true,
} as unknown as Report;

const onRun = vi.fn();
const onExport = vi.fn();
const onExportExcel = vi.fn();
const denied: (string | undefined)[] = [];
const onDenied = (e: Event) =>
  denied.push((e as CustomEvent<{ permission?: string }>).detail?.permission);

function renderDialog(deniedPermission?: typeof GENERATE) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <IntlProvider locale="en" messages={en}>
        <ReportParamDialog
          open
          onOpenChange={() => {}}
          report={report}
          buCode="BU1"
          onRun={onRun}
          onExport={onExport}
          onExportExcel={onExportExcel}
          deniedPermission={deniedPermission}
        />
      </IntlProvider>
    </QueryClientProvider>,
  );
}

const button = (name: string) => screen.getByRole("button", { name });
const ACTIONS = [R.runReport, R.exportData, R.exportExcel];

beforeEach(() => {
  setRuntimeConfigForTests({ BACKEND_URL: "", X_APP_ID: "app-test" });
  vi.clearAllMocks();
  denied.length = 0;
  window.addEventListener("permission-denied", onDenied);
});
afterEach(() => window.removeEventListener("permission-denied", onDenied));

describe("ReportParamDialog — ออกรายงานต้องมี report.list.create", () => {
  it("มีสิทธิ์ → สามปุ่มปกติ และกดแล้วเรียก handler ของตัวเอง", async () => {
    renderDialog();
    for (const name of ACTIONS)
      expect(button(name)).not.toHaveAttribute("aria-disabled");

    await userEvent.click(button(R.runReport));
    await userEvent.click(button(R.exportData));
    await userEvent.click(button(R.exportExcel));

    expect(onRun).toHaveBeenCalledTimes(1);
    expect(onExport).toHaveBeenCalledTimes(1);
    expect(onExportExcel).toHaveBeenCalledTimes(1);
    expect(denied).toEqual([]);
  });

  it("ไม่มีสิทธิ์ → สามปุ่มจาง กดแล้วเด้ง dialog ไม่มีสิทธิ์ และไม่ออกรายงาน", async () => {
    renderDialog(GENERATE);
    for (const name of ACTIONS) {
      expect(button(name)).toHaveAttribute("aria-disabled", "true");
      expect(button(name)).toHaveClass("opacity-50");
    }

    await userEvent.click(button(R.runReport));
    await userEvent.click(button(R.exportData));
    await userEvent.click(button(R.exportExcel));

    expect(onRun).not.toHaveBeenCalled();
    expect(onExport).not.toHaveBeenCalled();
    expect(onExportExcel).not.toHaveBeenCalled();
    expect(denied).toEqual([GENERATE, GENERATE, GENERATE]);
  });

  it("ไม่มีสิทธิ์ → ยังปิด dialog ได้ตามปกติ", () => {
    renderDialog(GENERATE);
    expect(button(en.common.cancel)).not.toHaveAttribute("aria-disabled");
  });
});
