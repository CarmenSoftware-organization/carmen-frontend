import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { createTranslator } from "use-intl";
import en from "@/messages/en.json";
import th from "@/messages/th.json";
import { WidgetRouter } from "../dashboard-widget-grid";
import { gaugeRange } from "../widget-display";
import { formatMetric, makeWidgetLabels } from "../widget-labels";
import { isNoValueScalar, isScalarDeltaData } from "@/types/dashboard-widget";
import { makeWidget, type ResolvedWidgetLike } from "./widget-router.fixtures";

vi.mock("use-intl", async (orig) => ({
  ...(await orig<typeof import("use-intl")>()),
  useTranslations: () =>
    Object.assign((key: string) => key, {
      has: () => true,
    }),
  useLocale: () => "en",
}));

// สัดส่วน 0–100 (micro-data UnitPercent) เช่น ส่งของตรงเวลา / ความครบถ้วนของการส่งของ
describe("percent unit", () => {
  it("prints one decimal and a % suffix in both languages", () => {
    expect(formatMetric(48.5714, "percent")).toBe("48.6");
    for (const messages of [en, th]) {
      const t = createTranslator({
        locale: "en",
        messages,
        namespace: "dashboardWidget",
      });
      const tStatus = createTranslator({
        locale: "en",
        messages,
        namespace: "status",
      });
      const l = makeWidgetLabels(
        t as unknown as Parameters<typeof makeWidgetLabels>[0],
        tStatus as unknown as Parameters<typeof makeWidgetLabels>[1],
      );
      expect(l.unitSuffix("percent")).toBe("%");
    }
  });

  // gauge ของสัดส่วนรู้ปลายทางอยู่แล้ว ไม่ต้องเดา (เดาแล้วจะได้ 60 สำหรับค่า 48.6)
  it("runs a percent gauge to 100 unless the user set a max", () => {
    expect(gaugeRange(48.6, undefined, "percent")).toEqual({
      min: 0,
      max: 100,
      isEstimated: false,
    });
    expect(gaugeRange(48.6, { min: 0, max: 80 }, "percent").max).toBe(80);
    expect(gaugeRange(48.6).isEstimated).toBe(true);
  });
});

// ไม่มีฐานให้คิด (ไม่มี PO ถึงกำหนดในช่วงนั้น) backend ส่ง { value: null } — ต้องขึ้น
// "ไม่มีข้อมูล" ไม่ใช่ 0% และไม่ใช่การ์ดหายทั้งใบ
describe("a scalar with no value", () => {
  it("is told apart from a real zero", () => {
    expect(isNoValueScalar({ value: null })).toBe(true);
    expect(isNoValueScalar({ value: 0 })).toBe(false);
    expect(isNoValueScalar([])).toBe(false);
    expect(isScalarDeltaData({ value: null })).toBe(false);
  });

  it.each(["kpi", "gauge"])("%s shows no data instead of vanishing", (type) => {
    const widget = {
      ...makeWidget("scalar", type),
      meta: {
        id: "procurement.po-on-time-delivery",
        name: "On-time delivery",
        shape: "scalar",
        category: "spend",
        unit: "percent",
      },
      data: { value: null },
    } as unknown as ResolvedWidgetLike;
    render(
      <WidgetRouter
        widget={widget}
        moduleName="procurement"
        subTileFor={() => "document"}
      />,
      { wrapper: MemoryRouter },
    );
    expect(screen.getByText("noData")).toBeTruthy();
  });

  it("shows a real percentage on the gauge", () => {
    const widget = {
      ...makeWidget("scalar", "gauge"),
      meta: {
        id: "procurement.po-on-time-delivery",
        name: "On-time delivery",
        shape: "scalar",
        category: "spend",
        unit: "percent",
      },
      data: { value: 48.5714 },
    } as unknown as ResolvedWidgetLike;
    const { container } = render(
      <WidgetRouter
        widget={widget}
        moduleName="procurement"
        subTileFor={() => "document"}
      />,
      { wrapper: MemoryRouter },
    );
    expect(container.textContent).toContain("48.6");
    expect(
      container.querySelector("svg[aria-label='48.6 / 100']"),
    ).toBeTruthy();
  });
});
