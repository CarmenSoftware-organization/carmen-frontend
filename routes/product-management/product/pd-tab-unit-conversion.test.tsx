import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";
import { createProductSchema, type ProductFormValues } from "@/types/product";
import type { TranslationFn } from "@/lib/i18n-schema";
import PdTabUnitConversion from "./pd-tab-unit-conversion";

// KG ตั้งทศนิยมไว้ 2 ตำแหน่ง — ค่าเดียวกับที่ทำให้ 0.001 ถูกตัดเหลือ 0.00
const { UNITS } = vi.hoisted(() => ({
  UNITS: {
    data: [
      { id: "u-kg", name: "KG", decimal_place: 2 },
      { id: "u-g", name: "GRAM", decimal_place: 2 },
    ],
  },
}));

vi.mock("@/hooks/use-unit", () => ({
  useUnit: () => ({ data: UNITS, isLoading: false }),
}));
vi.mock("@/components/lookup/lookup-unit", () => ({ LookupUnit: () => null }));

const VALUES: ProductFormValues = {
  name: "Australian Sirloin",
  code: "11110003",
  local_name: "เนื้อสันนอก",
  description: "",
  inventory_unit_id: "u-kg",
  product_category_id: "c1",
  product_sub_category_id: "s1",
  product_item_group_id: "ig1",
  product_status_type: "active",
  tax_profile_id: "",
  is_used_in_recipe: false,
  is_sold_directly: false,
  barcode: "",
  sku: "",
  price: 0,
  price_deviation_limit: 0,
  qty_deviation_limit: 0,
  info: [],
  locations: [],
  order_units: [
    {
      from_unit_id: "u-g",
      from_unit_qty: 1,
      to_unit_id: "u-kg",
      to_unit_qty: 1,
      description: "",
      is_default: true,
      is_active: true,
    },
  ],
  ingredient_units: [],
};

function Host() {
  const form = useForm<ProductFormValues>({ defaultValues: VALUES });
  return (
    <PdTabUnitConversion
      form={form}
      name="order_units"
      label="Order Unit"
      isDisabled={false}
    />
  );
}

function renderTab() {
  return render(
    <IntlProvider locale="en" messages={en}>
      <Host />
    </IntlProvider>,
  );
}

describe("PdTabUnitConversion — To Qty เป็นอัตราแปลง ไม่ใช่จำนวนในเอกสาร", () => {
  it("หน่วยที่เล็กกว่าหน่วยคลัง: พิมพ์ 0.001 ได้ ไม่ถูกตัดตามทศนิยมของ KG", async () => {
    const user = userEvent.setup();
    renderTab();
    const toQty = screen.getByRole("spinbutton");
    await user.clear(toQty);
    await user.type(toQty, "0.001");
    expect(toQty).toHaveValue(0.001);
    expect(screen.getByText("1 GRAM = 0.001 KG")).toBeInTheDocument();
  });

  it("เพดานคือ 5 ตำแหน่งตามคอลัมน์ Decimal(20,5)", async () => {
    const user = userEvent.setup();
    renderTab();
    const toQty = screen.getByRole("spinbutton");
    await user.clear(toQty);
    await user.type(toQty, "0.0012345678");
    expect(toQty).toHaveValue(0.00123);
  });
});

describe("createProductSchema — to_unit_qty", () => {
  const tr = ((key: string, values?: Record<string, string | number>) =>
    values?.field ? `${key}:${values.field}` : key) as TranslationFn;
  const schema = createProductSchema(tr, tr);
  const withToQty = (to_unit_qty: number) => ({
    ...VALUES,
    order_units: [{ ...VALUES.order_units[0], to_unit_qty }],
  });

  it("รับอัตราแปลงที่ต่ำกว่า 1 (1 GRAM = 0.001 KG)", () => {
    const result = schema.safeParse(withToQty(0.001));
    expect(result.success).toBe(true);
  });

  it("0 ยังไม่ผ่าน และข้อความบอกว่าต้องมากกว่า 0", () => {
    const result = schema.safeParse(withToQty(0));
    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: ["order_units", 0, "to_unit_qty"],
        message: "positive:toQty",
      }),
    ]);
  });
});
