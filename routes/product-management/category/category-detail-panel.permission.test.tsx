import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";
import { NODE_TYPE, type CategoryNode } from "@/types/category";
import { CategoryDetailPanel } from "./category-detail-panel";

/**
 * แผงรายละเอียดมีปุ่ม เพิ่มรายการย่อย / ลบ / แก้ไข ชุดเดียวกับแถวของต้นไม้ —
 * ต้องจางตามคีย์ของชั้นเดียวกัน (ตัวเด้ง dialog อยู่ที่ handler ของหน้า จึงยังเรียก handler)
 */

const granted = new Set<string>();
vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({ can: (p: string) => granted.has(p) }),
}));
vi.mock("./use-node-account-codes", () => ({
  useNodeAccountCodes: () => ({ codes: [], isLoading: false, isError: false }),
}));

const sub: CategoryNode = {
  id: "sub-1",
  code: "11",
  name: "Meat",
  type: NODE_TYPE.SUBCATEGORY,
  is_active: true,
  children: [],
};
const handlers = { onAdd: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };

function renderPanel(node: CategoryNode) {
  render(
    <IntlProvider locale="en" messages={en}>
      <CategoryDetailPanel
        node={node}
        ancestors={[]}
        stats={{ cats: 1, subs: 1, igs: 0, products: 0 }}
        scrollClassName=""
        onSelect={vi.fn()}
        {...handlers}
      />
    </IntlProvider>,
  );
  return {
    add: screen.getByRole("button", {
      name: en.productManagement.category.addChild,
    }),
    edit: screen.getByRole("button", { name: en.common.edit }),
    del: screen.getByRole("button", { name: en.common.delete }),
  };
}

describe("แผงรายละเอียดหมวดหมู่ — ปุ่มตามสิทธิ์ของชั้น", () => {
  beforeEach(() => {
    granted.clear();
    vi.clearAllMocks();
  });

  it("แถวหมวดย่อย + มีแค่สิทธิ์ของหมวด (category.*) → ทั้งสามปุ่มจาง", () => {
    granted.add("product_management.category.create");
    granted.add("product_management.category.update");
    granted.add("product_management.category.delete");
    const { add, edit, del } = renderPanel(sub);

    for (const button of [add, edit, del])
      expect(button).toHaveAttribute("aria-disabled", "true");

    // ยังเรียก handler — หน้าเป็นคนตัดสินว่าเด้ง dialog หรือเปิดฟอร์ม
    fireEvent.click(edit);
    expect(handlers.onEdit).toHaveBeenCalledWith(sub);
  });

  it("แถวหมวดย่อย: แก้ไข/ลบ ใช้ sub_category · เพิ่มรายการย่อยใช้ item_group.create", () => {
    granted.add("product_management.sub_category.update");
    granted.add("product_management.item_group.create");
    const { add, edit, del } = renderPanel(sub);

    expect(edit).not.toHaveAttribute("aria-disabled");
    expect(add).not.toHaveAttribute("aria-disabled");
    expect(del).toHaveAttribute("aria-disabled", "true");
  });
});
