import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { useForm } from "react-hook-form";
import en from "@/messages/en.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import { renderForm } from "@/lib/test-utils/form-characterization";
import type { FormMode } from "@/types/form";
import type {
  ProductDetail,
  ProductFormInstance,
  ProductFormValues,
} from "@/types/product";

/**
 * ปุ่มเขียนของหน้าสินค้าที่เดิมไม่เช็คสิทธิ์:
 * - ปุ่ม Add Product ของหน้ารายการ
 * - ปุ่ม Create product / Save ของฟอร์ม (เป็น submitSlot จึงข้าม gate ของ FormToolbar)
 * - ปุ่มในแท็บ Eco Labels ซึ่ง API ตรวจคีย์ eco_label แยกจากคีย์ของสินค้า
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

const mutation = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false }));
vi.mock("@/hooks/use-product", () => ({
  useProduct: () => ({
    data: { data: [], paginate: { total: 0 } },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useDeleteProduct: () => mutation,
  useExportProduct: () => ({ exportProduct: vi.fn(), isExporting: false }),
}));
// reference ต้องนิ่งข้าม render — ตารางใช้ data/columns เป็น dep ถ้าได้ของใหม่ทุกครั้ง
// เซลล์ปุ่มจะถูก mount ใหม่ระหว่างคลิก (ของจริง react-query คืน reference เดิมอยู่แล้ว)
const eco = vi.hoisted(() => ({
  list: {
    data: {
      data: [
        {
          id: "pe-1",
          master_eco_label_id: "m-1",
          certificate_no: "CERT-001",
          issued_date: "2026-01-01",
          expiry_date: "2027-01-01",
          is_active: true,
        },
      ],
    },
    isLoading: false,
  },
  masters: { items: [{ id: "m-1", name: "Green Leaf" }] },
}));
vi.mock("./use-product-eco-label", () => ({
  useProductEcoLabels: () => eco.list,
  useDeleteProductEcoLabel: () => mutation,
}));
vi.mock("@/hooks/use-entities-by-ids", () => ({
  useEntitiesByIds: () => eco.masters,
}));
vi.mock("../shared/use-eco-label", () => ({ useEcoLabel: () => ({}) }));
// จับ props ของ dialog — ที่นี่ดูแค่ว่า "เปิดหรือไม่เปิด เปิดด้วยแถวไหน"
const ecoDialog = vi.hoisted(() => ({
  props: undefined as undefined | Record<string, unknown>,
}));
vi.mock("./pd-eco-label-dialog", () => ({
  ProductEcoLabelDialog: (props: Record<string, unknown>) => {
    ecoDialog.props = props;
    return null;
  },
}));

const { default: ProductComponent } = await import("./pd-component");
const { PdFormToolbar } = await import("./pd-form-toolbar");
const { PdTabEco } = await import("./pd-tab-eco");

const P = en.productManagement.product;

beforeEach(() => {
  granted.clear();
  vi.clearAllMocks();
  ecoDialog.props = undefined;
});

describe("หน้ารายการสินค้า — ปุ่ม Add Product ตามสิทธิ์ product.create", () => {
  const renderPage = () =>
    renderForm(
      <TooltipProvider>
        <ProductComponent />
      </TooltipProvider>,
    );

  it("ไม่มี create → ปุ่มจาง กดแล้วเด้ง dialog ไม่พาไปหน้า /new", () => {
    granted.add("product_management.product.view");
    renderPage();
    const add = screen.getByRole("button", { name: P.add });
    expect(add).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(add);
    expect(dispatchPermissionDenied).toHaveBeenCalledWith(
      "product_management.product.create",
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  it("มี create → ปุ่มปกติ กดแล้วไปหน้า /new", () => {
    granted.add("product_management.product.create");
    renderPage();
    const add = screen.getByRole("button", { name: P.add });
    expect(add).not.toHaveAttribute("aria-disabled");
    fireEvent.click(add);
    expect(navigate).toHaveBeenCalledWith(
      "/product-management/product/new",
      expect.anything(),
    );
    expect(dispatchPermissionDenied).not.toHaveBeenCalled();
  });
});

describe("ฟอร์มสินค้า — ปุ่มบันทึก (submitSlot) ตามสิทธิ์", () => {
  const product = { id: "p-1", code: "P001", name: "Beef" } as ProductDetail;

  function Toolbar({ mode }: { readonly mode: FormMode }) {
    const form = useForm<ProductFormValues>({
      defaultValues: { name: "Beef", product_status_type: "active" },
    });
    return (
      <PdFormToolbar
        product={mode === "add" ? undefined : product}
        form={form as unknown as ProductFormInstance}
        mode={mode}
        isPending={false}
        deleteIsPending={false}
        // โหมดแก้: ปุ่ม Save ปกติจะ disabled จนกว่าจะ dirty — ให้ dirty ไว้เลย
        hasPendingImages
        onBack={vi.fn()}
        onEdit={vi.fn()}
        onCancel={vi.fn()}
        onDelete={vi.fn()}
      />
    );
  }
  const renderToolbar = (mode: FormMode) =>
    renderForm(
      <TooltipProvider>
        <Toolbar mode={mode} />
      </TooltipProvider>,
    );

  it.each([
    ["add", P.createProduct, "product_management.product.create"],
    ["edit", en.common.save, "product_management.product.update"],
  ] as const)(
    "โหมด %s ไม่มีสิทธิ์ → ปุ่มจาง ไม่ submit ฟอร์ม กดแล้วเด้ง dialog",
    (mode, label, key) => {
      granted.add("product_management.product.view");
      renderToolbar(mode);
      const save = screen.getByRole("button", { name: label });
      expect(save).toHaveAttribute("aria-disabled", "true");
      expect(save).toHaveAttribute("type", "button");
      expect(save).not.toHaveAttribute("form");
      fireEvent.click(save);
      expect(dispatchPermissionDenied).toHaveBeenCalledWith(key);
    },
  );

  it.each([
    ["add", P.createProduct, "product_management.product.create"],
    ["edit", en.common.save, "product_management.product.update"],
  ] as const)(
    "โหมด %s มีสิทธิ์ → ปุ่ม submit ของฟอร์มตามเดิม",
    (mode, label, key) => {
      granted.add(key);
      renderToolbar(mode);
      const save = screen.getByRole("button", { name: label });
      expect(save).not.toHaveAttribute("aria-disabled");
      expect(save).toHaveAttribute("type", "submit");
      expect(save).toHaveAttribute("form", "product-form");
      expect(save).toBeEnabled();
      fireEvent.click(save);
      expect(dispatchPermissionDenied).not.toHaveBeenCalled();
    },
  );

  it("สิทธิ์ update ไม่พอสำหรับสร้างสินค้าใหม่ (และกลับกัน)", () => {
    granted.add("product_management.product.update");
    renderToolbar("add");
    expect(
      screen.getByRole("button", { name: P.createProduct }),
    ).toHaveAttribute("aria-disabled", "true");
  });
});

describe("แท็บ Eco Labels ของสินค้า — ปุ่มตามสิทธิ์ eco_label", () => {
  const renderTab = (readOnly = false) =>
    renderForm(
      <TooltipProvider>
        <PdTabEco productId="p-1" readOnly={readOnly} />
      </TooltipProvider>,
    );
  const buttons = () => ({
    add: screen.getByRole("button", { name: P.addEcoLabel }),
    edit: screen.getByRole("button", { name: en.common.edit }),
    del: screen.getByRole("button", { name: en.common.delete }),
  });

  it("แก้สินค้าได้ (product.update) แต่ไม่มีคีย์ eco_label → ทั้งสามปุ่มจาง กดแล้วเด้ง dialog", () => {
    granted.add("product_management.product.update");
    granted.add("product_management.eco_label.view");
    renderTab();
    const { add, edit, del } = buttons();

    const cases: [HTMLElement, string][] = [
      [add, "product_management.eco_label.create"],
      [edit, "product_management.eco_label.update"],
      [del, "product_management.eco_label.delete"],
    ];
    for (const [button, key] of cases) {
      expect(button).toHaveAttribute("aria-disabled", "true");
      fireEvent.click(button);
      expect(dispatchPermissionDenied).toHaveBeenLastCalledWith(key);
    }
    expect(ecoDialog.props?.open).toBe(false);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("มีคีย์ eco_label ครบ → เพิ่ม/แก้ไขเปิดฟอร์ม · ลบเปิดหน้าต่างยืนยัน", () => {
    for (const action of ["create", "update", "delete"])
      granted.add(`product_management.eco_label.${action}`);
    renderTab();
    const { add, edit, del } = buttons();
    for (const button of [add, edit, del])
      expect(button).not.toHaveAttribute("aria-disabled");

    fireEvent.click(add);
    expect(ecoDialog.props).toMatchObject({ open: true, ecoLabel: null });
    fireEvent.click(edit);
    expect(ecoDialog.props).toMatchObject({
      open: true,
      ecoLabel: { id: "pe-1" },
    });
    fireEvent.click(del);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(dispatchPermissionDenied).not.toHaveBeenCalled();
  });

  it("โหมดดู (readOnly) ไม่มีปุ่มเขียนเลย ตามเดิม", () => {
    granted.add("product_management.eco_label.create");
    renderTab(true);
    expect(screen.queryByRole("button", { name: P.addEcoLabel })).toBeNull();
    expect(screen.queryByRole("button", { name: en.common.edit })).toBeNull();
  });
});
