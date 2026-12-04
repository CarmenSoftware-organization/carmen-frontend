import { describe, expect, it } from "vitest";
import type {
  AssetCategoryMaster,
  GlPeriodMaster,
} from "@/types/accounting-master";
import {
  applyCategory,
  assetPeriodState,
  assetRegisterActions,
  assetRegisterActionsAllowed,
  lifeParts,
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
  categorySalvageRate: 5,
  quantity: 2,
  unitCost: 1000,
  usefulLifeMonths: 36,
};

describe("registerAmounts", () => {
  it("rounds the base unit cost before multiplying, like the backend", () => {
    const amounts = registerAmounts({
      ...valid,
      currency: "USD",
      unitCost: 33.333,
      rate: 35.12345,
      quantity: 3,
      categorySalvageRate: 0,
    });
    expect(amounts.baseUnitCost).toBe(1170.77);
    expect(amounts.baseTotal).toBe(3512.31);
  });

  it("defaults salvage from the category rate and keeps a typed one", () => {
    expect(registerAmounts(valid).salvage).toBe(50);
    expect(registerAmounts({ ...valid, salvageValue: 1 }).salvage).toBe(1);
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
    ["quantityInvalid", { quantity: 0 }],
    ["quantityInvalid", { quantity: 1.5 }],
    ["quantityInvalid", { quantity: 10000 }],
    ["unitCostInvalid", { unitCost: 0 }],
    ["rateInvalid", { rate: 0 }],
    ["lifeRequired", { usefulLifeMonths: null }],
    ["salvageInvalid", { salvageValue: 1001 }],
    ["depreciationBeforeDocDate", { depreciationStartDate: "2026-11-30" }],
  ] as const)("returns %s", (expected, patch) => {
    expect(registerViolation({ ...valid, ...patch })).toBe(expected);
  });

  it("lets a non-depreciable asset go without a useful life", () => {
    expect(
      registerViolation({ ...valid, method: "none", usefulLifeMonths: null }),
    ).toBeNull();
  });

  it("checks the opening fields", () => {
    const opening: AssetRegisterForm = {
      ...valid,
      registerType: "opening",
      openingAsOfDate: "2026-11-30",
      openingAccumDep: 900,
      depreciationStartDate: "2020-01-01",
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
        method: "none",
        usefulLifeMonths: null,
        openingAccumDep: 10,
      }),
    ).toBe("openingAccumOnNone");
    expect(
      registerViolation({ ...opening, depreciationStartDate: "2026-12-01" }),
    ).toBe("depreciationAfterOpening");
  });
});

describe("toAssetRegisterPayload", () => {
  it("sends nulls for the opening fields of a normal register and no code in auto mode", () => {
    const payload = toAssetRegisterPayload(valid, "THB");
    expect(payload).toMatchObject({
      register_type: "normal",
      doc_date: "2026-12-01",
      exchange_rate: 1,
      salvage_value: null,
      opening_accum_dep: null,
      opening_as_of_date: null,
      depreciation_start_date: null,
      department_id: null,
    });
    expect(payload).not.toHaveProperty("code");
    expect(
      toAssetRegisterPayload({ ...valid, code: "DRAFT-00000001" }, "THB"),
    ).not.toHaveProperty("code");
    expect(
      toAssetRegisterPayload({ ...valid, code: " FA-01 " }, "THB").code,
    ).toBe("FA-01");
  });

  it("sends the opening fields and drops the life of a non-depreciable asset", () => {
    const payload = toAssetRegisterPayload(
      {
        ...valid,
        registerType: "opening",
        openingAsOfDate: "2026-11-30",
        openingAccumDep: 100,
        method: "none",
        currency: "USD",
        rate: 35,
      },
      "THB",
    );
    expect(payload).toMatchObject({
      opening_accum_dep: 100,
      opening_as_of_date: "2026-11-30",
      useful_life_months: null,
      exchange_rate: 35,
    });
  });
});

describe("applyCategory / registerFromDocument", () => {
  const category = {
    id: "cat-2",
    code: "LAND",
    name: "Land",
    depreciation_method: "none",
    useful_life_months: 120,
    salvage_rate: 0,
  } as AssetCategoryMaster;

  it("takes method, life and salvage from the new category", () => {
    const next = applyCategory({ ...valid, salvageValue: 9 }, category);
    expect(next).toMatchObject({
      categoryId: "cat-2",
      categoryLabel: "LAND · Land",
      method: "none",
      usefulLifeMonths: null,
      salvageValue: null,
    });
  });

  it("reads a document and keeps a category-default salvage as default", () => {
    const doc = {
      id: "r1",
      code: "FA-0001",
      register_type: "normal",
      doc_status: "posted",
      doc_date: "2026-12-01T00:00:00.000Z",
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
      useful_life_months: 36,
      doc_version: 3,
    } as unknown as AssetRegisterDocument;
    const form = registerFromDocument(doc, 5);
    expect(form.salvageValue).toBeNull();
    expect(form.version).toBe(3);
    expect(form.categoryLabel).toBe("IT · IT");
    expect(registerFromDocument(doc, 0).salvageValue).toBe(50);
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
    const can = (permission: string) => permission === "accounting.asset.view";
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

describe("lifeParts", () => {
  it("splits months into years and months", () => {
    expect(lifeParts(62)).toEqual({ years: 5, months: 2 });
    expect(lifeParts(null)).toBeNull();
  });
});
