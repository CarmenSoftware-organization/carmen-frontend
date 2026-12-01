import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";
import type { StoreRequisitionTemplate } from "@/types/store-requisition";
import { setRuntimeConfigForTests } from "@/lib/runtime-config";
import { SrtForm } from "./srt-form";

// FormToolbar → useCan() → useLicense() อ่าน runtime config — ไม่ตั้งไว้จะ throw
// "Runtime config not loaded" ทุกครั้งที่ render (ทรงเดียวกับ prt-form.test.tsx)
beforeEach(() => {
  setRuntimeConfigForTests({ BACKEND_URL: "", X_APP_ID: "app-1" });
});

const template: StoreRequisitionTemplate = {
  id: "srt-1",
  name: "Kitchen weekly",
  description: "Standing requisition for the kitchen",
  workflow_id: "wf-1",
  workflow_name: "SR Approval",
  from_location_id: "loc-main",
  from_location_code: "MS",
  from_location_name: "Main Store",
  to_location_id: "loc-kitchen",
  to_location_code: "KT",
  to_location_name: "Kitchen",
  is_active: true,
  doc_version: 1,
  store_requisition_template_detail: [],
};

function renderForm(props: { template?: StoreRequisitionTemplate } = {}) {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <IntlProvider locale="en" messages={en}>
        <MemoryRouter>
          <SrtForm {...props} />
        </MemoryRouter>
      </IntlProvider>
    </QueryClientProvider>,
  );
}

const plainTexts = () =>
  Array.from(document.querySelectorAll('[data-slot="field-plain-text"]')).map(
    (el) => el.textContent,
  );

describe("SrtForm — document header layout", () => {
  it("renders only the Items section heading with its resolved description", () => {
    renderForm();

    const srt = en.storeOperation.storeRequisitionTemplate;
    expect(
      screen.getByRole("heading", { name: en.field.items }),
    ).toBeInTheDocument();
    // คีย์ i18n ต้อง resolve — คีย์หายจะ render เป็น path
    expect(screen.getByText(srt.itemsDesc)).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: en.field.general }),
    ).toBeNull();
  });

  it("renders the general inputs, both locations and the add button in add mode", () => {
    renderForm();
    expect(document.getElementById("srt-name")).not.toBeNull();
    expect(document.getElementById("srt-description")).not.toBeNull();
    expect(screen.getByText(en.field.fromLocation)).toBeInTheDocument();
    expect(screen.getByText(en.field.toLocation)).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: en.storeOperation.storeRequisitionTemplate.addItem,
      }),
    ).toBeInTheDocument();
    expect(plainTexts()).toEqual([]);
  });
});

describe("SrtForm — view mode", () => {
  // ชื่ออยู่ที่ title สถานะอยู่ที่ badge — ribbon เหลือ Workflow · From · To · Description
  it("shows workflow, both locations and description as plain text", () => {
    renderForm({ template });

    expect(plainTexts()).toEqual([
      "SR Approval",
      "MS — Main Store",
      "KT — Kitchen",
      "Standing requisition for the kitchen",
    ]);
    expect(
      screen.getByRole("heading", { name: "Kitchen weekly" }),
    ).toBeInTheDocument();
    expect(document.getElementById("srt-name")).toBeNull();
    expect(
      screen.queryByRole("button", {
        name: en.storeOperation.storeRequisitionTemplate.addItem,
      }),
    ).toBeNull();
  });

  it("falls back to an em dash for an empty description", () => {
    renderForm({ template: { ...template, description: "" } });
    expect(plainTexts()).toEqual([
      "SR Approval",
      "MS — Main Store",
      "KT — Kitchen",
    ]);
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
