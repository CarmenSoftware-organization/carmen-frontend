import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import en from "@/messages/en.json";
import { renderForm } from "@/lib/test-utils/form-characterization";

/**
 * ปุ่ม "ส่งลิงก์ให้ผู้ขายทางอีเมล" ของแถวผู้ขายในใบขอราคา
 *
 * เดิมไม่เช็คสิทธิ์: มีแค่สิทธิ์ดูก็เปิดกล่องแล้วกดส่งได้ (ฝั่ง PO ปุ่มแบบเดียวกันต้องมี `send`)
 * ใบขอราคาไม่มี action `send` จึงใช้ `update` ของใบขอราคา
 */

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
vi.mock("./rfp-send-email-dialog", () => ({
  RfpSendEmailDialog: () => <div data-testid="send-email-dialog" />,
}));

const { VendorActionsCell } = await import("./rfp-vendor-cells");

const L = en.vendorManagement.requestPriceList.vendors;
const UPDATE = "vendor_management.request_price_list.update";
const renderCell = () =>
  renderForm(
    <VendorActionsCell
      urlToken="tok-1"
      email="vendor@example.com"
      rfpId="rfp-1"
      vendorId="ven-1"
      vendorName="Acme Foods"
      rfpName="Q1 prices"
      isDisabled
      onRemove={vi.fn()}
    />,
  );

beforeEach(() => {
  granted.clear();
  vi.clearAllMocks();
});

describe("แถวผู้ขายของใบขอราคา — ปุ่มส่งอีเมลตามสิทธิ์ update", () => {
  it("มีแค่ view → ปุ่มจาง กดแล้วเด้งกล่องไม่มีสิทธิ์ ไม่เปิดกล่องส่งอีเมล", () => {
    granted.add("vendor_management.request_price_list.view");
    renderCell();

    const send = screen.getByRole("button", { name: L.emailUrl });
    expect(send).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(send);
    expect(dispatchPermissionDenied).toHaveBeenCalledWith(UPDATE);
    expect(screen.queryByTestId("send-email-dialog")).toBeNull();
    // ปุ่มที่ไม่ได้เขียนอะไร (คัดลอก / เปิดลิงก์) ไม่ถูกแตะ
    expect(screen.getByRole("button", { name: L.copyUrl })).not.toHaveAttribute(
      "aria-disabled",
    );
    expect(screen.getByRole("button", { name: L.openUrl })).not.toHaveAttribute(
      "aria-disabled",
    );
  });

  it("มี update → ปุ่มปกติ กดแล้วเปิดกล่องส่งอีเมล", () => {
    granted.add(UPDATE);
    renderCell();

    const send = screen.getByRole("button", { name: L.emailUrl });
    expect(send).not.toHaveAttribute("aria-disabled");
    fireEvent.click(send);
    expect(screen.getByTestId("send-email-dialog")).toBeInTheDocument();
    expect(dispatchPermissionDenied).not.toHaveBeenCalled();
  });
});
