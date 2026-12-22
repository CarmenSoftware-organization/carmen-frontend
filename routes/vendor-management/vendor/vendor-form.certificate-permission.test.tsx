import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import type { VendorDetail } from "@/types/vendor";
import { renderForm } from "@/lib/test-utils/form-characterization";

/**
 * หมวดใบรับรองท้ายหน้าผู้ขายโหลดจาก API `vendor-certificates` ซึ่งตรวจ `vendor_certificate.view`
 * (ไม่ใช่ `vendor.view`) — ไม่มีสิทธิ์นี้ต้องไม่ mount หมวดเลย ไม่งั้น API ตอบ 403 แล้วกล่อง
 * "ไม่มีสิทธิ์ใช้งาน" เด้งทุกครั้งที่เปิดหน้าผู้ขาย
 */

const denied = new Set<string>();
vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    can: (p: string) => !denied.has(p),
    canAny: () => true,
    canAll: () => true,
    guard: (_p: unknown, fn: () => void) => fn,
    isAdmin: false,
    permissions: [],
    canWrite: true,
  }),
}));
const noop = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };
vi.mock("@/hooks/use-vendor", () => ({
  useCreateVendor: () => noop,
  useUpdateVendor: () => noop,
  useDeleteVendor: () => noop,
}));
vi.mock("./vendor-certificate-section", () => ({
  VendorCertificateSection: ({ vendorId }: { readonly vendorId: string }) => (
    <div data-testid="certificate-section">{vendorId}</div>
  ),
}));
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({
    dateFormat: "DD/MM/YYYY",
    dateTimeFormat: "DD/MM/YYYY HH:mm",
    defaultCurrencyCode: "THB",
    buCode: "BU-1",
  }),
}));
vi.mock("@/hooks/use-business-type", () => ({
  useBusinessType: () => ({ data: undefined, isLoading: false }),
}));
vi.mock("@/hooks/use-thai-address", () => ({
  useThaiProvinces: () => ({ data: [], isLoading: false }),
  useThaiDistricts: () => ({ data: [], isLoading: false }),
  useThaiSubDistricts: () => ({ data: [], isLoading: false }),
}));

const { VendorForm } = await import("./vendor-form");

const VENDOR: VendorDetail = {
  id: "ven-1",
  doc_version: 9,
  code: "V-001",
  name: "Acme Foods",
  description: "",
  is_active: true,
  tax_profile: null,
  business_type: [],
  info: [],
  vendor_address: [],
  vendor_contact: [],
};

beforeEach(() => denied.clear());

describe("หน้าผู้ขาย — หมวดใบรับรองตามสิทธิ์ vendor_certificate.view", () => {
  it("มีสิทธิ์ → แสดงหมวด", () => {
    renderForm(<VendorForm vendor={VENDOR} />);
    expect(screen.getByTestId("certificate-section")).toHaveTextContent(
      "ven-1",
    );
  });

  it("ไม่มีสิทธิ์ → ไม่ mount หมวด (ไม่ยิง API ที่จะตอบ 403)", () => {
    denied.add("vendor_management.vendor_certificate.view");
    renderForm(<VendorForm vendor={VENDOR} />);
    expect(screen.queryByTestId("certificate-section")).toBeNull();
  });

  it("ผู้ขายใหม่ (ยังไม่มี id) → ไม่มีหมวดเหมือนเดิม", () => {
    renderForm(<VendorForm />);
    expect(screen.queryByTestId("certificate-section")).toBeNull();
  });
});
