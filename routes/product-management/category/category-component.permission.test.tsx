import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import en from "@/messages/en.json";
import { renderForm } from "@/lib/test-utils/form-characterization";

/**
 * หน้าหมวดหมู่สินค้าเดิมไม่เช็คสิทธิ์เลย — คนที่มีแค่ view เปิดฟอร์มแก้ไข/หน้าต่างยืนยันลบได้
 * แล้วไปตายที่ 403 ของ API · ตอนนี้ทุกปุ่มเช็คคีย์ของชั้นที่มันเขียนจริง
 * (หมวด = category · หมวดย่อย = sub_category · กลุ่มสินค้า = item_group)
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

const mutations = vi.hoisted(() => {
  const make = () => ({ mutate: vi.fn(), isPending: false });
  return {
    deleteCategory: make(),
    deleteSubCategory: make(),
    deleteItemGroup: make(),
    other: make(),
  };
});
const base = {
  description: "",
  is_active: true,
  price_deviation_limit: 0,
  qty_deviation_limit: 0,
};
vi.mock("@/hooks/use-category", () => ({
  useCategoryAll: () => ({
    data: [{ ...base, id: "cat-1", code: "1", name: "Food" }],
    isLoading: false,
  }),
  useCreateCategory: () => mutations.other,
  useUpdateCategory: () => mutations.other,
  useDeleteCategory: () => mutations.deleteCategory,
}));
vi.mock("@/hooks/use-sub-category", () => ({
  useSubCategoryAll: () => ({
    data: [
      {
        ...base,
        id: "sub-1",
        code: "11",
        name: "Meat",
        product_category: { id: "cat-1" },
      },
    ],
    isLoading: false,
  }),
  useCreateSubCategory: () => mutations.other,
  useUpdateSubCategory: () => mutations.other,
  useDeleteSubCategory: () => mutations.deleteSubCategory,
}));
vi.mock("@/hooks/use-item-group", () => ({
  useItemGroupAll: () => ({
    data: [
      {
        ...base,
        id: "ig-1",
        code: "1111",
        name: "Beef",
        product_subcategory_id: "sub-1",
      },
    ],
    isLoading: false,
  }),
  useCreateItemGroup: () => mutations.other,
  useUpdateItemGroup: () => mutations.other,
  useDeleteItemGroup: () => mutations.deleteItemGroup,
}));
vi.mock("./use-node-account-codes", () => ({
  useNodeAccountCodes: () => ({ codes: [], isLoading: false, isError: false }),
}));
vi.mock("./use-category-report", () => ({
  useCategoryReport: () => ({
    printReport: vi.fn(),
    exportReport: vi.fn(),
    isBusy: false,
  }),
}));
vi.mock("./category-report-dialog", () => ({
  CategoryReportDialog: () => null,
}));
// จับ props ของฟอร์ม — ตัวฟอร์มจริงมีเทสของมันเอง ที่นี่ดูแค่ว่า "เปิดหรือไม่เปิด เปิดด้วยอะไร"
const dialog = vi.hoisted(() => ({
  props: undefined as undefined | Record<string, unknown>,
}));
vi.mock("./category-dialog", () => ({
  CategoryDialog: (props: Record<string, unknown>) => {
    dialog.props = props;
    return null;
  },
}));

const { default: CategoryComponent } = await import("./category-component");

const L = {
  add: en.productManagement.category.add,
  addChild: en.productManagement.category.addChild,
  edit: en.common.edit,
  delete: en.common.delete,
  expand: en.productManagement.category.expand,
};
// ลำดับแถวหลังกางทั้งหมด: หมวด → หมวดย่อย → กลุ่มสินค้า
const CATEGORY = 0;
const SUBCATEGORY = 1;
const ITEM_GROUP = 2;

function renderPage() {
  renderForm(<CategoryComponent />);
  fireEvent.click(screen.getByRole("button", { name: L.expand }));
}
const rowButtons = (name: string) => screen.getAllByRole("button", { name });

describe("หน้าหมวดหมู่สินค้า — ปุ่มตามสิทธิ์ของชั้น", () => {
  beforeEach(() => {
    granted.clear();
    vi.clearAllMocks();
    dialog.props = undefined;
  });

  it("มีแค่ view → ทุกปุ่มเขียนจาง กดแล้วเด้ง dialog ด้วยคีย์ของชั้นนั้น ไม่เปิดฟอร์ม/หน้าต่างลบ", () => {
    granted.add("product_management.category.view");
    renderPage();

    const cases: [HTMLElement, string][] = [
      [
        screen.getByRole("button", { name: L.add }),
        "product_management.category.create",
      ],
      [
        rowButtons(L.addChild)[CATEGORY],
        "product_management.sub_category.create",
      ],
      [
        rowButtons(L.addChild)[SUBCATEGORY],
        "product_management.item_group.create",
      ],
      [rowButtons(L.edit)[CATEGORY], "product_management.category.update"],
      [
        rowButtons(L.edit)[SUBCATEGORY],
        "product_management.sub_category.update",
      ],
      [rowButtons(L.edit)[ITEM_GROUP], "product_management.item_group.update"],
      [rowButtons(L.delete)[CATEGORY], "product_management.category.delete"],
      [
        rowButtons(L.delete)[SUBCATEGORY],
        "product_management.sub_category.delete",
      ],
      [
        rowButtons(L.delete)[ITEM_GROUP],
        "product_management.item_group.delete",
      ],
    ];
    // กลุ่มสินค้าเป็นชั้นล่างสุด ไม่มีปุ่มเพิ่มรายการย่อย
    expect(rowButtons(L.addChild)).toHaveLength(2);

    for (const [button, key] of cases) {
      expect(button).toHaveAttribute("aria-disabled", "true");
      fireEvent.click(button);
      expect(dispatchPermissionDenied).toHaveBeenLastCalledWith(key);
    }
    expect(dispatchPermissionDenied).toHaveBeenCalledTimes(cases.length);
    expect(dialog.props?.open).toBe(false);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("สิทธิ์ของหมวดไม่ลามไปชั้นอื่น — category.update แก้ได้แค่แถวหมวด", () => {
    granted.add("product_management.category.update");
    renderPage();

    const [cat, sub, ig] = rowButtons(L.edit);
    expect(cat).not.toHaveAttribute("aria-disabled");
    expect(sub).toHaveAttribute("aria-disabled", "true");
    expect(ig).toHaveAttribute("aria-disabled", "true");

    fireEvent.click(sub);
    expect(dispatchPermissionDenied).toHaveBeenCalledWith(
      "product_management.sub_category.update",
    );
    expect(dialog.props?.open).toBe(false);

    fireEvent.click(cat);
    expect(dialog.props).toMatchObject({
      open: true,
      mode: "edit",
      selectedNode: { id: "cat-1" },
    });
    expect(dispatchPermissionDenied).toHaveBeenCalledTimes(1);
  });

  it("เพิ่ม: category.create เปิดฟอร์มหมวดบนสุด · sub_category.create เปิดฟอร์มใต้หมวด", () => {
    granted.add("product_management.category.create");
    granted.add("product_management.sub_category.create");
    renderPage();

    const top = screen.getByRole("button", { name: L.add });
    expect(top).not.toHaveAttribute("aria-disabled");
    fireEvent.click(top);
    expect(dialog.props).toMatchObject({ open: true, mode: "add" });
    expect(dialog.props?.parentNode).toBeUndefined();

    const [underCategory, underSub] = rowButtons(L.addChild);
    expect(underCategory).not.toHaveAttribute("aria-disabled");
    expect(underSub).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(underCategory);
    expect(dialog.props).toMatchObject({
      open: true,
      mode: "add",
      parentNode: { id: "cat-1" },
    });
    expect(dispatchPermissionDenied).not.toHaveBeenCalled();
  });

  it("ลบ: item_group.delete เปิดหน้าต่างยืนยันของกลุ่มสินค้า แล้วยิงลบเฉพาะตัวนั้น", () => {
    granted.add("product_management.item_group.delete");
    renderPage();

    const [cat, sub, ig] = rowButtons(L.delete);
    expect(cat).toHaveAttribute("aria-disabled", "true");
    expect(sub).toHaveAttribute("aria-disabled", "true");
    expect(ig).not.toHaveAttribute("aria-disabled");

    fireEvent.click(ig);
    const confirm = screen.getByRole("alertdialog");
    fireEvent.click(
      within(confirm).getByRole("button", { name: en.common.delete }),
    );
    expect(mutations.deleteItemGroup.mutate).toHaveBeenCalledWith(
      "ig-1",
      expect.anything(),
    );
    expect(mutations.deleteCategory.mutate).not.toHaveBeenCalled();
    expect(mutations.deleteSubCategory.mutate).not.toHaveBeenCalled();
    expect(dispatchPermissionDenied).not.toHaveBeenCalled();
  });
});
