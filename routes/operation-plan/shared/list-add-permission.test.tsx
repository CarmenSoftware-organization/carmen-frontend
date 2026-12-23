import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import en from "@/messages/en.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import { renderForm } from "@/lib/test-utils/form-characterization";

/**
 * ปุ่ม "เพิ่ม" ของหน้ารายการใน Operation Plan ต้องตามสิทธิ์ create
 *
 * เดิมปุ่มไม่จาง: ผู้ที่มีแค่สิทธิ์ดูกดแล้วถูกพาไปหน้า /new (ปุ่มสร้างถูกกันอยู่) หรือเปิด
 * dialog สร้างหมวดอุปกรณ์ได้แล้วไปเด้ง 403 ตอนบันทึก (ยืนยันบนหน้าจอจริง 2026-12-23)
 * หน้า `/operation-plan/recipe-equipment-category` ไม่มี leaf ในเมนู จึงเปิดได้ทั้งที่ไม่มีสิทธิ์เลย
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
vi.mock("@/hooks/use-landing-path", () => ({
  useLandingPath: () => "/dashboard",
}));
const navigate = vi.fn();
vi.mock("react-router", async (orig) => ({
  ...(await orig<typeof import("react-router")>()),
  useNavigate: () => navigate,
}));

// reference ต้องนิ่งข้าม render — ตารางใช้ data เป็น dep
const stub = vi.hoisted(() => {
  const row = {
    id: "eqc-1",
    doc_version: 3,
    name: "Ovens",
    description: "Baking",
    is_active: true,
  };
  return {
    empty: {
      data: { data: [], paginate: { total: 0 } },
      isLoading: false,
      error: null,
      refetch: () => undefined,
    },
    oneRow: {
      data: { data: [row], paginate: { total: 1 } },
      isLoading: false,
      error: null,
      refetch: () => undefined,
    },
    mutation: { mutate: () => undefined, isPending: false },
  };
});
const createCategory = vi.fn();
const updateCategory = vi.fn();
vi.mock("../recipe/use-recipe", async (orig) => ({
  ...(await orig<typeof import("../recipe/use-recipe")>()),
  useRecipe: () => stub.empty,
  useDeleteRecipe: () => stub.mutation,
}));
vi.mock("@/hooks/use-recipe-category", () => ({
  useRecipeCategory: () => stub.empty,
  useDeleteRecipeCategory: () => stub.mutation,
}));
vi.mock("@/hooks/use-cuisine", () => ({
  useCuisine: () => stub.empty,
  useDeleteCuisine: () => stub.mutation,
}));
vi.mock("../equipment/use-eq", async (orig) => ({
  ...(await orig<typeof import("../equipment/use-eq")>()),
  useEquipment: () => stub.empty,
  useDeleteEquipment: () => stub.mutation,
}));
vi.mock("@/hooks/use-equipment-category", () => ({
  useEquipmentCategory: () => stub.oneRow,
  useDeleteEquipmentCategory: () => stub.mutation,
  useCreateEquipmentCategory: () => ({
    mutate: createCategory,
    isPending: false,
  }),
  useUpdateEquipmentCategory: () => ({
    mutate: updateCategory,
    isPending: false,
  }),
}));
vi.mock("../recipe-equipment-category/use-recipe-equipment-category", () => ({
  useRecipeEquipmentCategory: () => stub.oneRow,
  useDeleteRecipeEquipmentCategory: () => stub.mutation,
  useCreateRecipeEquipmentCategory: () => ({
    mutate: createCategory,
    isPending: false,
  }),
  useUpdateRecipeEquipmentCategory: () => ({
    mutate: updateCategory,
    isPending: false,
  }),
}));
vi.mock("@/hooks/use-entities-by-ids", () => ({
  useEntitiesByIds: () => ({ items: [] }),
}));
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({
    dateFormat: "DD/MM/YYYY",
    dateTimeFormat: "DD/MM/YYYY HH:mm",
    defaultCurrencyCode: "THB",
    buCode: "BU-1",
  }),
}));

const { default: RecipeComponent } = await import("../recipe/recipe-component");
const { default: RecipeCategoryComponent } =
  await import("../category/recipe-category-component");
const { default: CuisineComponent } =
  await import("../cuisine/cuisine-component");
const { default: EquipmentComponent } =
  await import("../equipment/eq-component");
const { default: EquipmentCategoryComponent } =
  await import("../equipment-category/equipment-category-component");
const { default: RecipeEquipmentCategoryComponent } =
  await import("../recipe-equipment-category/recipe-equipment-category-component");
const { Component: RecipeEquipmentCategoryRoute } =
  await import("../recipe-equipment-category/recipe-equipment-category.route");

const OP = en.operationPlan;
const EQC = "operation_plan.equipment_category";

const renderPage = (Page: ComponentType) =>
  renderForm(
    <TooltipProvider>
      <Page />
    </TooltipProvider>,
  );

beforeEach(() => {
  granted.clear();
  vi.clearAllMocks();
});

const FORM_PAGES: readonly {
  readonly name: string;
  readonly Page: ComponentType;
  readonly label: string;
  readonly permission: string;
  readonly path: string;
}[] = [
  {
    name: "สูตรอาหาร",
    Page: RecipeComponent,
    label: OP.recipe.add,
    permission: "operation_plan.recipe.create",
    path: "/operation-plan/recipe/new",
  },
  {
    name: "หมวดสูตร",
    Page: RecipeCategoryComponent,
    label: OP.recipeCategory.add,
    permission: "operation_plan.category.create",
    path: "/operation-plan/category/new",
  },
  {
    name: "ประเภทอาหาร",
    Page: CuisineComponent,
    label: OP.cuisine.add,
    permission: "operation_plan.cuisine.create",
    path: "/operation-plan/cuisine/new",
  },
  {
    name: "อุปกรณ์",
    Page: EquipmentComponent,
    label: OP.equipment.add,
    permission: "operation_plan.equipment.create",
    path: "/operation-plan/equipment/new",
  },
];

describe.each(FORM_PAGES)(
  "หน้ารายการ$name — ปุ่มเพิ่มตามสิทธิ์ create",
  ({ Page, label, permission, path }) => {
    it("ไม่มี create → ปุ่มจาง กดแล้วเด้งกล่องไม่มีสิทธิ์ ไม่พาไปหน้า /new", () => {
      granted.add(permission.replace(/\.create$/, ".view"));
      renderPage(Page);
      const add = screen.getByRole("button", { name: label });
      expect(add).toHaveAttribute("aria-disabled", "true");
      fireEvent.click(add);
      expect(dispatchPermissionDenied).toHaveBeenCalledWith(permission);
      expect(navigate).not.toHaveBeenCalled();
    });

    it("มี create → ปุ่มปกติ กดแล้วไปหน้า /new", () => {
      granted.add(permission);
      renderPage(Page);
      const add = screen.getByRole("button", { name: label });
      expect(add).not.toHaveAttribute("aria-disabled");
      fireEvent.click(add);
      expect(navigate).toHaveBeenCalledWith(path, expect.anything());
      expect(dispatchPermissionDenied).not.toHaveBeenCalled();
    });
  },
);

const DIALOG_PAGES: readonly {
  readonly name: string;
  readonly Page: ComponentType;
  readonly label: string;
}[] = [
  {
    name: "หมวดอุปกรณ์",
    Page: EquipmentCategoryComponent,
    label: OP.equipmentCategory.add,
  },
  {
    name: "หมวดอุปกรณ์ (หน้า recipe-equipment-category)",
    Page: RecipeEquipmentCategoryComponent,
    label: OP.recipeEquipmentCategory.add,
  },
];

describe.each(DIALOG_PAGES)(
  "หน้ารายการ$name — สร้างและแก้ไขใน dialog ตามสิทธิ์",
  ({ Page, label }) => {
    it("ไม่มี create → ปุ่มเพิ่มจาง กดแล้วเด้งกล่องไม่มีสิทธิ์ ไม่เปิด dialog", () => {
      granted.add(`${EQC}.view`);
      renderPage(Page);
      const add = screen.getByRole("button", { name: label });
      expect(add).toHaveAttribute("aria-disabled", "true");
      fireEvent.click(add);
      expect(dispatchPermissionDenied).toHaveBeenCalledWith(`${EQC}.create`);
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("มี create → กดเพิ่มแล้วเปิด dialog ที่มีปุ่มสร้าง", async () => {
      granted.add(`${EQC}.create`);
      renderPage(Page);
      fireEvent.click(screen.getByRole("button", { name: label }));
      const dialog = await screen.findByRole("dialog");
      expect(dialog).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: en.common.create }),
      ).toBeInTheDocument();
      expect(dispatchPermissionDenied).not.toHaveBeenCalled();
    });

    it("ไม่มี update → เปิดแถวได้แต่อ่านอย่างเดียว: ช่องปิด ไม่มีปุ่มบันทึก", async () => {
      granted.add(`${EQC}.view`);
      renderPage(Page);
      fireEvent.click(screen.getByRole("button", { name: "Ovens" }));
      await screen.findByRole("dialog");
      expect(screen.getByDisplayValue("Ovens")).toBeDisabled();
      expect(screen.queryByRole("button", { name: en.common.save })).toBeNull();
      // ปุ่มกากบาทของ dialog ก็ชื่อ Close — ปุ่มท้ายฟอร์มคือตัวที่เปลี่ยนจาก Cancel
      expect(
        screen.getAllByRole("button", { name: en.common.close }).length,
      ).toBeGreaterThan(1);
      expect(
        screen.queryByRole("button", { name: en.common.cancel }),
      ).toBeNull();
    });

    it("มี update → เปิดแถวแล้วแก้และบันทึกได้", async () => {
      granted.add(`${EQC}.update`);
      renderPage(Page);
      fireEvent.click(screen.getByRole("button", { name: "Ovens" }));
      await screen.findByRole("dialog");
      expect(screen.getByDisplayValue("Ovens")).toBeEnabled();
      expect(
        screen.getByRole("button", { name: en.common.save }),
      ).toBeInTheDocument();
    });
  },
);

describe("หน้า /operation-plan/recipe-equipment-category — ไม่มี leaf ในเมนู ต้องตรวจสิทธิ์ดูเอง", () => {
  it("ไม่มี equipment_category.view → กล่องไม่มีสิทธิ์ ไม่แสดงรายการ", () => {
    granted.add("operation_plan.recipe.view");
    renderPage(RecipeEquipmentCategoryRoute);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: OP.recipeEquipmentCategory.add }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Ovens" })).toBeNull();
  });

  it("มี equipment_category.view → แสดงรายการ", () => {
    granted.add(`${EQC}.view`);
    renderPage(RecipeEquipmentCategoryRoute);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Ovens" })).toBeInTheDocument();
  });
});
