import { describe, expect, it } from "vitest";
import type {
  AssetCategoryMaster,
  GlPeriodMaster,
} from "@/types/accounting-master";
import {
  applyCategory,
  applyDepartment,
  assetPeriodState,
  assetRegisterActions,
  assetRegisterActionsAllowed,
  isAssetExpired,
  lifeEndDate,
  newAssetRegister,
  registerAmounts,
  registerFromDocument,
  registerViolation,
  toAssetRegisterPayload,
  type AssetRegisterForm,
} from "./asset-register-model";
import type { AssetRegisterDocument } from "./use-asset-register";

const valid: AssetRegisterForm = {
  ...newAssetRegister("2026-12-01", "THB", "thb"),
  name: "Laptop",
  categoryId: "cat-1",
  categoryLabel: "IT · IT equipment",
  quantity: 2,
  unitCost: 1000,
  lifeYears: 3,
  salvageValue: 50,
  assetLocationId: "loc-1",
  assetDepartmentId: "dep-1",
};

describe("registerAmounts", () => {
  it("rounds the base unit cost before multiplying, like the backend", () => {
    const amounts = registerAmounts({
      ...valid,
      currency: "USD",
      unitCost: 33.333,
      rate: 35.12345,
      quantity: 3,
      salvageValue: 0,
    });
    expect(amounts.baseUnitCost).toBe(1170.77);
    expect(amounts.baseTotal).toBe(3512.31);
  });

  it("uses the salvage copied from the category", () => {
    expect(registerAmounts(valid).salvage).toBe(50);
    expect(registerAmounts(valid).depreciable).toBe(950);
  });
});

describe("registerViolation", () => {
  it("accepts a valid normal register", () => {
    expect(registerViolation(valid)).toBeNull();
  });

  it.each([
    ["nameRequired", { name: "  " }],
    ["categoryRequired", { categoryId: "" }],
    ["locationRequired", { assetLocationId: "" }],
    ["departmentRequired", { assetDepartmentId: "" }],
    ["acquireDateRequired", { acquireDate: "" }],
    ["acquireAfterDocDate", { acquireDate: "2026-12-02" }],
    ["quantityInvalid", { quantity: 0 }],
    ["quantityInvalid", { quantity: 1.5 }],
    ["quantityInvalid", { quantity: 10000 }],
    ["unitCostInvalid", { unitCost: 0 }],
    ["rateInvalid", { rate: 0 }],
    ["salvageInvalid", { salvageValue: 1001 }],
  ] as const)("returns %s", (expected, patch) => {
    expect(registerViolation({ ...valid, ...patch })).toBe(expected);
  });

  it("lets a non-depreciable asset go without a useful life", () => {
    expect(
      registerViolation({ ...valid, calcDepre: false, lifeYears: null }),
    ).toBeNull();
  });

  it("checks the opening fields", () => {
    const opening: AssetRegisterForm = {
      ...valid,
      registerType: "opening",
      openingAsOfDate: "2026-11-30",
      openingAccumDep: 900,
    };
    expect(registerViolation(opening)).toBeNull();
    expect(registerViolation({ ...opening, openingAsOfDate: "" })).toBe(
      "openingDateRequired",
    );
    // cost 1000 − salvage 50 = 950
    expect(registerViolation({ ...opening, openingAccumDep: 951 })).toBe(
      "openingAccumInvalid",
    );
    expect(
      registerViolation({
        ...opening,
        calcDepre: false,
        lifeYears: null,
        openingAccumDep: 10,
      }),
    ).toBe("openingAccumOnNone");
  });
});

describe("toAssetRegisterPayload", () => {
  it("sends nulls for the opening fields of a normal register and no code in auto mode", () => {
    const payload = toAssetRegisterPayload(valid, "THB");
    expect(payload).toMatchObject({
      register_type: "normal",
      doc_date: "2026-12-01",
      acquire_date: "2026-12-01",
      exchange_rate: 1,
      opening_accum_dep: null,
      opening_as_of_date: null,
      asset_location_id: "loc-1",
      asset_department_id: "dep-1",
    });
    // อายุ ซาก วิธี และวันเริ่มคิดค่าเสื่อมมาจากหมวด ไม่ส่ง
    expect(payload).not.toHaveProperty("useful_life_months");
    expect(payload).not.toHaveProperty("salvage_value");
    expect(payload).not.toHaveProperty("depreciation_method");
    expect(payload).not.toHaveProperty("department_id");
    expect(payload).not.toHaveProperty("code");
    expect(
      toAssetRegisterPayload({ ...valid, code: "DRAFT-00000001" }, "THB"),
    ).not.toHaveProperty("code");
    expect(
      toAssetRegisterPayload({ ...valid, code: " FA-01 " }, "THB").code,
    ).toBe("FA-01");
  });

  it("sends all three legs with their cost center", () => {
    const payload = toAssetRegisterPayload(
      {
        ...valid,
        legs: {
          ...valid.legs,
          dep_expense: { costCenterId: "cc-1", dimensions: [], touched: true },
        },
      },
      "THB",
    );
    expect(payload.legs).toEqual({
      asset_cost: { cost_center_id: null, dimensions: [] },
      accum_dep: { cost_center_id: null, dimensions: [] },
      dep_expense: { cost_center_id: "cc-1", dimensions: [] },
    });
  });

  it("sends the opening fields", () => {
    const payload = toAssetRegisterPayload(
      {
        ...valid,
        registerType: "opening",
        openingAsOfDate: "2026-11-30",
        openingAccumDep: 100,
        currency: "USD",
        rate: 35,
      },
      "THB",
    );
    expect(payload).toMatchObject({
      opening_accum_dep: 100,
      opening_as_of_date: "2026-11-30",
      exchange_rate: 35,
    });
  });
});

describe("applyCategory / applyDepartment / registerFromDocument", () => {
  const leg = (cc: string | null) => ({ cost_center_id: cc, dimensions: [] });
  const category = {
    id: "cat-2",
    code: "LAND",
    name: "Land",
    calc_depre: true,
    useful_life_years: 5,
    salvage_value: 1,
    legs: {
      asset_cost: leg("cc-cat-a"),
      accum_dep: leg(null),
      dep_expense: leg("cc-cat-d"),
    },
  } as unknown as AssetCategoryMaster;

  it("takes life, salvage and untouched legs from the new category", () => {
    const next = applyCategory(valid, category);
    expect(next).toMatchObject({
      categoryId: "cat-2",
      categoryLabel: "LAND · Land",
      calcDepre: true,
      lifeYears: 5,
      salvageValue: 1,
    });
    expect(next.legs.asset_cost.costCenterId).toBe("cc-cat-a");
    expect(next.legs.dep_expense.costCenterId).toBe("cc-cat-d");
  });

  it("keeps a leg the user already changed when the category changes", () => {
    const touched = {
      ...valid,
      legs: {
        ...valid.legs,
        asset_cost: { costCenterId: "mine", dimensions: [], touched: true },
      },
    };
    expect(applyCategory(touched, category).legs.asset_cost.costCenterId).toBe(
      "mine",
    );
  });

  it("fills the Dep Expense cost center from the department silently while at default", () => {
    const dept = { id: "dep-2", label: "D2", costCenterId: "cc-dept" };
    const result = applyDepartment(valid, dept);
    expect(result.overwriteCostCenterId).toBeNull();
    expect(result.form.legs.dep_expense.costCenterId).toBe("cc-dept");
    // the next department replaces it too: it is still the previous default
    const again = applyDepartment(result.form, {
      id: "dep-3",
      label: "D3",
      costCenterId: "cc-dept-3",
    });
    expect(again.overwriteCostCenterId).toBeNull();
    expect(again.form.legs.dep_expense.costCenterId).toBe("cc-dept-3");
  });

  it("asks before replacing a Dep Expense cost center the user changed", () => {
    const edited = {
      ...valid,
      legs: {
        ...valid.legs,
        dep_expense: { costCenterId: "mine", dimensions: [], touched: true },
      },
    };
    const result = applyDepartment(edited, {
      id: "dep-2",
      label: "D2",
      costCenterId: "cc-dept",
    });
    expect(result.form.legs.dep_expense.costCenterId).toBe("mine");
    expect(result.overwriteCostCenterId).toBe("cc-dept");
    expect(
      applyDepartment(edited, { id: "dep-2", label: "D2", costCenterId: null })
        .overwriteCostCenterId,
    ).toBeNull();
  });

  it("reads a document with years, salvage and legs", () => {
    const doc = {
      id: "r1",
      code: "FA-0001",
      register_type: "normal",
      doc_status: "posted",
      doc_date: "2026-12-01T00:00:00.000Z",
      acquire_date: "2026-11-15T00:00:00.000Z",
      name: "Laptop",
      asset_category_id: "cat-1",
      asset_category_code: "IT",
      asset_category_name: "IT",
      quantity: 2,
      currency_id: "thb",
      currency_code: "THB",
      base_currency_code: "THB",
      exchange_rate: 1,
      unit_cost: 1000,
      base_unit_cost: 1000,
      total_amount: 2000,
      base_total_amount: 2000,
      salvage_value: 50,
      opening_accum_dep: 0,
      depreciation_method: "straight_line",
      useful_life_years: 3,
      asset_location_id: "loc-1",
      asset_department_id: "dep-1",
      legs: {
        asset_cost: leg(null),
        accum_dep: leg(null),
        dep_expense: leg("cc-1"),
      },
      doc_version: 3,
    } as unknown as AssetRegisterDocument;
    const form = registerFromDocument(doc);
    expect(form).toMatchObject({
      version: 3,
      categoryLabel: "IT · IT",
      acquireDate: expect.stringMatching(/^2026-11-1[45]$/),
      lifeYears: 3,
      salvageValue: 50,
      calcDepre: true,
      assetLocationId: "loc-1",
    });
    expect(form.legs.dep_expense).toMatchObject({
      costCenterId: "cc-1",
      touched: true,
    });
    expect(form.legs.asset_cost.touched).toBe(false);
  });
});

describe("lifeEndDate / isAssetExpired", () => {
  it("adds calendar years and clamps 29 Feb", () => {
    expect(lifeEndDate("2024-02-29", 3)).toBe("2027-02-28");
    expect(lifeEndDate("2024-02-29", 4)).toBe("2028-02-29");
    expect(lifeEndDate("2026-12-01T00:00:00.000Z", 5)).toBe("2031-12-01");
  });

  it("expires on the end date itself, never without a whole-year life", () => {
    expect(isAssetExpired("2023-12-01", 3, "2026-11-30")).toBe(false);
    expect(isAssetExpired("2023-12-01", 3, "2026-12-01")).toBe(true);
    expect(isAssetExpired("2023-12-01", null, "2030-01-01")).toBe(false);
    expect(isAssetExpired(null, 3, "2030-01-01")).toBe(false);
  });
});

describe("assetRegisterActions", () => {
  it("offers delete only for a draft never submitted", () => {
    expect(assetRegisterActions({ doc_status: "draft" })).toEqual([
      "submit",
      "delete",
    ]);
    expect(
      assetRegisterActions({ doc_status: "draft", last_action: "reviewed" }),
    ).toEqual(["submit", "void"]);
    expect(
      assetRegisterActions({
        doc_status: "draft",
        workflow_history: [{ action: "submitted" }],
      }),
    ).toEqual(["submit", "void"]);
  });

  it("follows the backend in review, voids when posted, nothing when void", () => {
    expect(
      assetRegisterActions({
        doc_status: "in_review",
        allowed_actions: ["approve", "reject"],
      }),
    ).toEqual(["approve", "reject"]);
    expect(assetRegisterActions({ doc_status: "posted" })).toEqual(["void"]);
    expect(assetRegisterActions({ doc_status: "void" })).toEqual([]);
  });

  it("drops submit and void without the gateway permissions", () => {
    const can = (permission: string) =>
      permission === "accounting.asset.create";
    expect(
      assetRegisterActionsAllowed(["submit", "void", "approve"], can),
    ).toEqual(["submit", "approve"]);
  });
});

describe("assetPeriodState", () => {
  const period = (patch: Partial<GlPeriodMaster> = {}): GlPeriodMaster => ({
    id: "p12",
    fiscal_year: 2026,
    period_number: 12,
    start_date: "2026-12-01",
    end_date: "2026-12-31",
    status: "open",
    doc_version: 0,
    modules: {
      asset: { status: "open", closed_at: null, closed_by_id: null },
    },
    ...patch,
  });

  it("is unknown until the periods load", () => {
    expect(assetPeriodState(undefined, "2026-12-01")).toBeNull();
  });

  it("follows the backend rule: GL first, then the asset module", () => {
    expect(assetPeriodState([period()], "2026-12-15")).toBe("open");
    expect(assetPeriodState([period()], "2027-01-01")).toBe("gl_closed");
    expect(assetPeriodState([period({ status: "closed" })], "2026-12-15")).toBe(
      "gl_closed",
    );
    expect(
      assetPeriodState(
        [
          period({
            modules: {
              asset: { status: "closed", closed_at: null, closed_by_id: null },
            },
          }),
        ],
        "2026-12-15",
      ),
    ).toBe("module_closed");
    expect(
      assetPeriodState([period({ modules: { ar: undefined } })], "2026-12-15"),
    ).toBe("module_closed");
    expect(
      assetPeriodState([period({ modules: undefined })], "2026-12-15"),
    ).toBe("open");
  });

  it("ignores the adjustment period 13", () => {
    expect(
      assetPeriodState([period({ period_number: 13 })], "2026-12-15"),
    ).toBe("gl_closed");
  });
});
