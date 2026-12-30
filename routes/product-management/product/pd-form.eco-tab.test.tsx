import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import en from "@/messages/en.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import { renderForm } from "@/lib/test-utils/form-characterization";
import type { ProductDetail } from "@/types/product";

/**
 * แท็บ Eco Labels ยิง product-eco-labels เอง ซึ่ง API ตรวจ `eco_label.view` แยกจากคีย์ของสินค้า
 * เดิมแท็บขึ้นเสมอ: คนที่ไม่มีคีย์เห็นแท็บว่าง (API ตอบ 403) เหมือนสินค้าไม่มีใบรับรอง
 * และตัวนับบนแท็บยิง request ที่รู้ว่าโดนปฏิเสธทุกครั้งที่เปิดสินค้า
 */

const granted = new Set<string>();
vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    can: (p: string) => granted.has(p),
    isAdmin: false,
    canWrite: true,
  }),
}));
const mutation = vi.hoisted(() => ({
  mutate: vi.fn(),
  mutateAsync: vi.fn(),
  isPending: false,
}));
vi.mock("@/hooks/use-product", () => ({
  useCreateProduct: () => mutation,
  useUpdateProduct: () => mutation,
  useDeleteProduct: () => mutation,
}));
vi.mock("./use-product-image", () => ({
  useUploadProductImages: () => mutation,
}));
// ส่วนที่ไม่เกี่ยวกับเรื่องนี้ตัดออกทั้งชิ้น — แต่ละตัวมีเทสของมันเอง
vi.mock("./pd-form-toolbar", () => ({ PdFormToolbar: () => null }));
vi.mock("./pd-tab-general", () => ({ default: () => null }));
vi.mock("./pd-tab-locations", () => ({ default: () => null }));
vi.mock("./pd-tab-unit-conversion", () => ({ default: () => null }));
vi.mock("./pd-tab-history", () => ({ PdTabHistory: () => null }));
vi.mock("./pd-tab-eco", () => ({ PdTabEco: () => null }));
// ตัวจริงเรียก element.scrollTo ที่ jsdom ไม่มี
vi.mock("./pd-tab-scroller", () => ({
  PdTabScroller: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
// ตัวนับบนแท็บคือจุดที่ยิง GET product-eco-labels ตั้งแต่เปิดหน้า — นับว่าถูก mount ไหม
const ecoCount = vi.hoisted(() => ({ mounted: 0 }));
vi.mock("./pd-tab-count", () => ({
  default: () => null,
  TabEcoLabelCount: () => {
    ecoCount.mounted += 1;
    return null;
  },
}));

const { ProductForm } = await import("./pd-form");

const product = {
  id: "p-1",
  code: "P001",
  name: "Beef",
  product_status_type: "active",
} as ProductDetail;
const P = en.productManagement.product;

const renderProduct = (p?: ProductDetail) =>
  renderForm(
    <TooltipProvider>
      <ProductForm product={p} />
    </TooltipProvider>,
  );

describe("ฟอร์มสินค้า — แท็บ Eco Labels ตามสิทธิ์ eco_label.view", () => {
  beforeEach(() => {
    granted.clear();
    ecoCount.mounted = 0;
  });

  it("ดูสินค้าได้แต่ไม่มี eco_label.view → ไม่มีแท็บ และไม่ยิงตัวนับ", () => {
    granted.add("product_management.product.view");
    renderProduct(product);
    expect(screen.getByRole("tab", { name: P.tabGeneral })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: P.tabHistory })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: P.tabEcoLabels })).toBeNull();
    expect(ecoCount.mounted).toBe(0);
  });

  it("มี eco_label.view → แท็บขึ้นตามเดิม", () => {
    granted.add("product_management.product.view");
    granted.add("product_management.eco_label.view");
    renderProduct(product);
    expect(
      screen.getByRole("tab", { name: P.tabEcoLabels }),
    ).toBeInTheDocument();
    expect(ecoCount.mounted).toBeGreaterThan(0);
  });

  it("สินค้าใหม่ (ยังไม่มี id) ไม่มีแท็บนี้ ตามเดิม", () => {
    granted.add("product_management.eco_label.view");
    renderProduct();
    expect(screen.queryByRole("tab", { name: P.tabEcoLabels })).toBeNull();
  });
});
