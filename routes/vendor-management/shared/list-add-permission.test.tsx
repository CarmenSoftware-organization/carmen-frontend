import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import en from "@/messages/en.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import { renderForm } from "@/lib/test-utils/form-characterization";

/**
 * ปุ่ม "เพิ่ม" ของหน้ารายการทั้งสี่หน้าใน Vendor Management ต้องตามสิทธิ์ create
 *
 * เดิมปุ่มไม่จาง: ผู้ที่มีแค่สิทธิ์ดูกดแล้วถูกพาไปหน้า /new ซึ่งปุ่มสร้างถูกกันอยู่ —
 * เสียเวลากรอกก่อนจะรู้ว่าทำไม่ได้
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
// jsdom ไม่มี window.matchMedia ที่ useIsMobile เรียกตอน mount
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
const navigate = vi.fn();
vi.mock("react-router", async (orig) => ({
  ...(await orig<typeof import("react-router")>()),
  useNavigate: () => navigate,
}));

// reference ต้องนิ่งข้าม render — ตารางใช้ data เป็น dep
const stub = vi.hoisted(() => ({
  list: {
    data: { data: [], paginate: { total: 0 } },
    isLoading: false,
    error: null,
    refetch: () => undefined,
  },
  mutation: { mutate: () => undefined, isPending: false },
  lookup: { data: undefined, isLoading: false },
}));
vi.mock("@/hooks/use-vendor", async (orig) => ({
  ...(await orig<typeof import("@/hooks/use-vendor")>()),
  useVendor: () => stub.list,
  useDeleteVendor: () => stub.mutation,
  useExportVendor: () => ({ exportVendor: vi.fn(), isExporting: false }),
}));
vi.mock("@/hooks/use-price-list", async (orig) => ({
  ...(await orig<typeof import("@/hooks/use-price-list")>()),
  usePriceList: () => stub.list,
  useVoidPriceList: () => stub.mutation,
  useExportPriceList: () => ({ exportPriceList: vi.fn(), isExporting: false }),
}));
vi.mock("@/hooks/use-price-list-template", async (orig) => ({
  ...(await orig<typeof import("@/hooks/use-price-list-template")>()),
  usePriceListTemplate: () => stub.list,
  useDeletePriceListTemplate: () => stub.mutation,
  useExportPriceListTemplate: () => ({
    exportPriceListTemplate: vi.fn(),
    isExporting: false,
  }),
}));
vi.mock("../request-price-list/use-rfp", async (orig) => ({
  ...(await orig<typeof import("../request-price-list/use-rfp")>()),
  useRequestPriceList: () => stub.list,
  useDeleteRequestPriceList: () => stub.mutation,
  useExportRequestPriceList: () => ({
    exportRequestPriceList: vi.fn(),
    isExporting: false,
  }),
}));
vi.mock("@/hooks/use-business-type", () => ({
  useBusinessType: () => stub.lookup,
}));
vi.mock("@/hooks/use-currency", () => ({ useCurrency: () => stub.lookup }));
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({
    dateFormat: "DD/MM/YYYY",
    dateTimeFormat: "DD/MM/YYYY HH:mm",
    defaultCurrencyCode: "THB",
    buCode: "BU-1",
  }),
}));

const { default: VendorComponent } = await import("../vendor/vendor-component");
const { default: PriceListComponent } =
  await import("../price-list/pl-component");
const { default: PriceListTemplateComponent } =
  await import("../price-list-template/plt-component");
const { default: RequestPriceListComponent } =
  await import("../request-price-list/rfp-component");

const VM = en.vendorManagement;
const PAGES: readonly {
  readonly name: string;
  readonly Page: ComponentType;
  readonly label: string;
  readonly permission: string;
  readonly path: string;
}[] = [
  {
    name: "ผู้ขาย",
    Page: VendorComponent,
    label: VM.vendor.add,
    permission: "vendor_management.vendor.create",
    path: "/vendor-management/vendor/new",
  },
  {
    name: "รายการราคา",
    Page: PriceListComponent,
    label: VM.priceList.add,
    permission: "vendor_management.price_list.create",
    path: "/vendor-management/price-list/new",
  },
  {
    name: "แม่แบบรายการราคา",
    Page: PriceListTemplateComponent,
    label: VM.priceListTemplate.add,
    permission: "vendor_management.price_list_template.create",
    path: "/vendor-management/price-list-template/new",
  },
  {
    name: "ใบขอราคา",
    Page: RequestPriceListComponent,
    label: VM.requestPriceList.add,
    permission: "vendor_management.request_price_list.create",
    path: "/vendor-management/request-price-list/new",
  },
];

beforeEach(() => {
  granted.clear();
  vi.clearAllMocks();
});

describe.each(PAGES)(
  "หน้ารายการ$name — ปุ่มเพิ่มตามสิทธิ์ create",
  ({ Page, label, permission, path }) => {
    const renderPage = () =>
      renderForm(
        <TooltipProvider>
          <Page />
        </TooltipProvider>,
      );

    it("ไม่มี create → ปุ่มจาง กดแล้วเด้งกล่องไม่มีสิทธิ์ ไม่พาไปหน้า /new", () => {
      granted.add(permission.replace(/\.create$/, ".view"));
      renderPage();
      const add = screen.getByRole("button", { name: label });
      expect(add).toHaveAttribute("aria-disabled", "true");
      fireEvent.click(add);
      expect(dispatchPermissionDenied).toHaveBeenCalledWith(permission);
      expect(navigate).not.toHaveBeenCalled();
    });

    it("มี create → ปุ่มปกติ กดแล้วไปหน้า /new", () => {
      granted.add(permission);
      renderPage();
      const add = screen.getByRole("button", { name: label });
      expect(add).not.toHaveAttribute("aria-disabled");
      fireEvent.click(add);
      expect(navigate).toHaveBeenCalledWith(path, expect.anything());
      expect(dispatchPermissionDenied).not.toHaveBeenCalled();
    });
  },
);
