import { describe, it, expect } from "vitest";
import {
  CONFIG_SECTIONS,
  SEEDED_ITEMS,
  SEEDED_KEYS,
  UNIT_CONFIG_SECTION_ID,
  groupConfigForRender,
  resolveConfigOptions,
} from "./company-profile-config-registry";
import en from "@/messages/en.json";
import { mergeSeededConfig } from "./company-profile-form-schema";
import {
  printFormConfigKey,
  PRINT_FORM_DOCUMENT_TYPES,
} from "@/lib/print-form-config";
import type { BusinessUnitConfigItem } from "@/types/business-unit";

describe("config registry", () => {
  it("SEEDED_ITEMS flattens every section's items", () => {
    const count = CONFIG_SECTIONS.reduce((n, s) => n + s.items.length, 0);
    expect(SEEDED_ITEMS).toHaveLength(count);
  });

  it("has no duplicate keys", () => {
    expect(SEEDED_KEYS.size).toBe(SEEDED_ITEMS.length);
  });

  it("registers pr.allow-duplicate.product as boolean defaulting to false", () => {
    const pr = SEEDED_ITEMS.find((i) => i.key === "pr.allow-duplicate.product");
    expect(pr).toBeDefined();
    expect(pr?.datatype).toBe("boolean");
    expect(pr?.defaultValue).toBe("false");
    expect(pr?.labelKey).toBe("config.prAllowDuplicateProduct");
  });

  it("puts the PR item under a section with id 'pr'", () => {
    const pr = CONFIG_SECTIONS.find((s) => s.id === "pr");
    expect(pr).toBeDefined();
    expect(pr?.items.some((i) => i.key === "pr.allow-duplicate.product")).toBe(
      true,
    );
  });
});

describe("groupConfigForRender", () => {
  it("puts the seeded PR item in the pr section with absolute index and labelKey", () => {
    const merged = mergeSeededConfig([]); // → one entry per seeded section
    const groups = groupConfigForRender(merged);
    expect(groups.sections).toHaveLength(CONFIG_SECTIONS.length);
    expect(groups.sections[0].id).toBe("pr");
    expect(groups.sections[0].entries).toHaveLength(1);
    expect(groups.sections[0].entries[0].index).toBe(0);
    expect(groups.sections[0].entries[0].item.key).toBe(
      "pr.allow-duplicate.product",
    );
    expect(groups.sections[0].entries[0].labelKey).toBe(
      "config.prAllowDuplicateProduct",
    );
    expect(groups.other).toHaveLength(0);
  });

  it("keeps unknown backend items in 'other' and preserves absolute indices", () => {
    const backend: BusinessUnitConfigItem[] = [
      { key: "x.unknown", label: "X", datatype: "string", value: "1" },
    ];
    const merged = mergeSeededConfig(backend); // [x.unknown(0), pr(1)]
    const groups = groupConfigForRender(merged);
    expect(groups.other).toHaveLength(1);
    expect(groups.other[0].index).toBe(0);
    expect(groups.other[0].item.key).toBe("x.unknown");
    expect(groups.sections[0].entries[0].index).toBe(1);
  });

  it("omits a section when none of its items are present", () => {
    const groups = groupConfigForRender([]); // no items at all
    expect(groups.sections).toHaveLength(0);
    expect(groups.other).toHaveLength(0);
  });
});

describe("SI config registry", () => {
  it("registers si.cost-from as an enum defaulting to last_cost under section 'si'", () => {
    const si = CONFIG_SECTIONS.find((s) => s.id === "si");
    expect(si).toBeDefined();
    const item = si?.items.find((i) => i.key === "si.cost-from");
    expect(item).toBeDefined();
    expect(item?.datatype).toBe("enum");
    expect(item?.defaultValue).toBe("last_cost");
    expect(item?.labelKey).toBe("config.siCostFrom");
  });

  it("declares 3 options in order, with average gated on both average costing methods", () => {
    const item = SEEDED_ITEMS.find((i) => i.key === "si.cost-from");
    expect(item?.options?.map((o) => o.value)).toEqual([
      "average",
      "last_receiving",
      "last_cost",
    ]);
    const avg = item?.options?.find((o) => o.value === "average");
    expect(avg?.visibleWhenCalcMethod).toEqual([
      "average",
      "average_per_location",
    ]);
    expect(avg?.labelKey).toBe("config.siCostFromOptions.average");
    // non-conditional options have no gate
    expect(
      item?.options?.find((o) => o.value === "last_cost")
        ?.visibleWhenCalcMethod,
    ).toBeUndefined();
  });
});

describe("groupConfigForRender — enum options", () => {
  it("attaches registry options to the SI enum entry", () => {
    const merged = mergeSeededConfig([]); // seeds ทั้ง PR + SI
    const groups = groupConfigForRender(merged);
    const si = groups.sections.find((s) => s.id === "si");
    expect(si).toBeDefined();
    const entry = si?.entries.find((e) => e.item.key === "si.cost-from");
    expect(entry?.options?.map((o) => o.value)).toEqual([
      "average",
      "last_receiving",
      "last_cost",
    ]);
  });

  it("leaves options undefined for non-enum (boolean PR) entries", () => {
    const merged = mergeSeededConfig([]);
    const groups = groupConfigForRender(merged);
    const pr = groups.sections.find((s) => s.id === "pr");
    const entry = pr?.entries.find(
      (e) => e.item.key === "pr.allow-duplicate.product",
    );
    expect(entry?.options).toBeUndefined();
  });
});

describe("resolveConfigOptions", () => {
  const opts = [
    { value: "average", labelKey: "a", visibleWhenCalcMethod: "average" },
    { value: "last_receiving", labelKey: "b" },
    { value: "last_cost", labelKey: "c" },
  ];

  it("shows all options when calc method is average", () => {
    expect(
      resolveConfigOptions(opts, "average", "last_cost").map((o) => o.value),
    ).toEqual(["average", "last_receiving", "last_cost"]);
  });

  it("hides average when calc method is not average", () => {
    expect(
      resolveConfigOptions(opts, "fifo", "last_cost").map((o) => o.value),
    ).toEqual(["last_receiving", "last_cost"]);
  });

  it("hides average when calc method is null", () => {
    expect(
      resolveConfigOptions(opts, null, "last_cost").map((o) => o.value),
    ).toEqual(["last_receiving", "last_cost"]);
  });

  it("keeps average when it is the stored current value even if calc method differs", () => {
    expect(
      resolveConfigOptions(opts, "fifo", "average").map((o) => o.value),
    ).toEqual(["average", "last_receiving", "last_cost"]);
  });
});

describe("PO config registry", () => {
  it("registers po.group-by-pr-comment as a boolean defaulting to false under section 'po'", () => {
    const po = CONFIG_SECTIONS.find((s) => s.id === "po");
    expect(po).toBeDefined();
    const item = po?.items.find((i) => i.key === "po.group-by-pr-comment");
    expect(item).toBeDefined();
    expect(item?.datatype).toBe("boolean");
    expect(item?.defaultValue).toBe("false");
    expect(item?.labelKey).toBe("config.poGroupByPrComment");
    expect(item?.options).toBeUndefined();
  });
});

describe("Print Form config registry", () => {
  const section = CONFIG_SECTIONS.find((s) => s.id === "printForm");
  // ทุกแถวเลือก template จาก platform ตาม report_group — รวม Recipe (ไม่มีตัวเลือกตายตัวแล้ว)
  const templateItems = section?.items;

  it("registers one enum item per printable document type", () => {
    expect(section).toBeDefined();
    expect(templateItems).toHaveLength(PRINT_FORM_DOCUMENT_TYPES.length);
    expect(templateItems?.map((i) => i.key)).toEqual(
      PRINT_FORM_DOCUMENT_TYPES.map(printFormConfigKey),
    );
  });

  it("defaults every item to empty (use the system default) with no static options", () => {
    for (const item of templateItems ?? []) {
      expect(item.datatype).toBe("enum");
      expect(item.defaultValue).toBe("");
      expect(item.options).toBeUndefined();
    }
  });

  it("points each item at its report_group and its own label key", () => {
    expect(templateItems?.map((i) => [i.optionsGroup, i.labelKey])).toEqual([
      ["PR", "config.printFormPr"],
      ["PO", "config.printFormPo"],
      ["GRN", "config.printFormGrn"],
      ["SR", "config.printFormSr"],
      ["CN", "config.printFormCn"],
      ["SI", "config.printFormSi"],
      ["SO", "config.printFormSo"],
      ["IA", "config.printFormIa"],
      ["PC", "config.printFormPc"],
      ["SC", "config.printFormSc"],
      ["RFP", "config.printFormRfp"],
      ["EOP", "config.printFormEop"],
      ["RECIPE", "config.printFormRecipe"],
      ["ASSET_REGISTER", "config.printFormAssetRegister"],
      ["ASSET_DISPOSAL", "config.printFormAssetDisposal"],
      ["ASSET_GROUP", "config.printFormAssetGroup"],
    ]);
  });

  it("exposes optionsGroup on rendered entries", () => {
    const groups = groupConfigForRender(mergeSeededConfig([]));
    const rendered = groups.sections.find((s) => s.id === "printForm");
    expect(
      rendered?.entries.find((e) => e.item.key === "print-form.pr")
        ?.optionsGroup,
    ).toBe("PR");
  });
});

// เดิมหน้าสูตรมี dropdown แนวกระดาษ / เนื้อหาของตัวเอง — ผู้ใช้ 2026-11-08: ให้เลือก template ที่ admin
// ทำใน platform เหมือนแถวอื่น แบบไม่พิมพ์วิธีทำ / วัตถุดิบไปทำเป็น template แยกเอา
describe("Recipe print form", () => {
  it("is a platform template picker like the other documents, with no fixed options", () => {
    const recipe = SEEDED_ITEMS.find((i) => i.key === "print-form.recipe");
    expect(recipe).toMatchObject({
      datatype: "enum",
      defaultValue: "",
      optionsGroup: "RECIPE",
      code: "RECIPE",
    });
    expect(recipe?.options).toBeUndefined();
    expect(SEEDED_KEYS.has("recipe.print-orientation")).toBe(false);
    expect(SEEDED_KEYS.has("recipe.print-content")).toBe(false);
  });
});

describe("General config registry", () => {
  it.each([
    ["general.default-vat-rate", "7", "config.generalDefaultVatRate"],
    ["general.default-service-rate", "0", "config.generalDefaultServiceRate"],
  ])("registers %s as a 0–100 %% number", (key, defaultValue, labelKey) => {
    const general = CONFIG_SECTIONS.find((s) => s.id === "general");
    const item = general?.items.find((i) => i.key === key);
    expect(item).toBeDefined();
    expect(item?.datatype).toBe("number");
    expect(item?.defaultValue).toBe(defaultValue);
    expect(item?.labelKey).toBe(labelKey);
    expect(item?.min).toBe(0);
    expect(item?.max).toBe(100);
    expect(item?.suffix).toBe("%");
    expect(item?.options).toBeUndefined();
  });

  it("passes the suffix through groupConfigForRender", () => {
    const groups = groupConfigForRender(mergeSeededConfig([]));
    const general = groups.sections.find((s) => s.id === "general");
    // เฉพาะช่อง % — section General มีสวิตช์ boolean (audit/rev.) ปนอยู่ด้วย
    const rates = general?.entries.filter((e) => e.item.datatype === "number");
    expect(rates).toHaveLength(2);
    expect(rates?.every((e) => e.suffix === "%")).toBe(true);
  });
});

describe("AP config registry", () => {
  it("registers ap.invoice.allow-creator-approve as a boolean defaulting to false", () => {
    const ap = CONFIG_SECTIONS.find((s) => s.id === "ap");
    const item = ap?.items.find((i) => i.key === "ap.invoice.allow-creator-approve");
    expect(item).toBeDefined();
    expect(item?.datatype).toBe("boolean");
    expect(item?.defaultValue).toBe("false");
    expect(item?.labelKey).toBe("config.apInvoiceAllowCreatorApprove");
    expect(item?.options).toBeUndefined();
    expect(SEEDED_KEYS.has("ap.invoice.allow-creator-approve")).toBe(true);
  });

  it("registers ap.payment.allow-creator-approve as a boolean defaulting to false", () => {
    const ap = CONFIG_SECTIONS.find((s) => s.id === "ap");
    const item = ap?.items.find((i) => i.key === "ap.payment.allow-creator-approve");
    expect(item).toBeDefined();
    expect(item?.datatype).toBe("boolean");
    expect(item?.defaultValue).toBe("false");
    expect(item?.labelKey).toBe("config.apPaymentAllowCreatorApprove");
    expect(item?.options).toBeUndefined();
    expect(SEEDED_KEYS.has("ap.payment.allow-creator-approve")).toBe(true);
  });
});

describe("AR config registry", () => {
  it("registers ar.invoice.allow-creator-approve as a boolean defaulting to false", () => {
    const ar = CONFIG_SECTIONS.find((s) => s.id === "ar");
    const item = ar?.items.find((i) => i.key === "ar.invoice.allow-creator-approve");
    expect(item).toBeDefined();
    expect(item?.datatype).toBe("boolean");
    expect(item?.defaultValue).toBe("false");
    expect(item?.labelKey).toBe("config.arInvoiceAllowCreatorApprove");
    expect(item?.options).toBeUndefined();
    expect(SEEDED_KEYS.has("ar.invoice.allow-creator-approve")).toBe(true);
  });

  it("registers ar.receipt.allow-creator-approve as a boolean defaulting to false", () => {
    const ar = CONFIG_SECTIONS.find((s) => s.id === "ar");
    const item = ar?.items.find((i) => i.key === "ar.receipt.allow-creator-approve");
    expect(item).toBeDefined();
    expect(item?.datatype).toBe("boolean");
    expect(item?.defaultValue).toBe("false");
    expect(item?.labelKey).toBe("config.arReceiptAllowCreatorApprove");
    expect(item?.options).toBeUndefined();
    expect(SEEDED_KEYS.has("ar.receipt.allow-creator-approve")).toBe(true);
  });
});

// ทศนิยมตั้งต้นของหน่วยนับใหม่ — ตั้งที่หน้า Company Profile (ไม่ใช่ Default Setting)
describe("Unit config registry", () => {
  it("registers unit.default-decimal-place as a whole number 0–5 defaulting to 2", () => {
    const unit = CONFIG_SECTIONS.find((s) => s.id === UNIT_CONFIG_SECTION_ID);
    expect(unit?.items).toHaveLength(1);
    expect(unit?.items[0]).toMatchObject({
      key: "unit.default-decimal-place",
      datatype: "number",
      defaultValue: "2",
      min: 0,
      max: 5,
      integer: true,
    });
  });

  it("points its labels at the companyProfile namespace, where the field is rendered", () => {
    const unit = CONFIG_SECTIONS.find((s) => s.id === UNIT_CONFIG_SECTION_ID);
    const fields: Record<string, unknown> = en.companyProfile.fields;
    const sections: Record<string, unknown> = en.companyProfile.sections;
    const key = (k: string) => k.split(".")[1];
    expect(sections[key(unit!.titleKey)]).toBeTruthy();
    expect(fields[key(unit!.items[0].labelKey)]).toBeTruthy();
    expect(fields[key(unit!.items[0].descKey!)]).toBeTruthy();
  });

  it("renders as its own section, seeded at 2 with the companyProfile label keys", () => {
    const groups = groupConfigForRender(mergeSeededConfig([]));
    const entry = groups.sections.find((s) => s.id === UNIT_CONFIG_SECTION_ID)
      ?.entries[0];
    expect(entry?.item.value).toBe("2");
    expect(entry?.labelKey).toBe("fields.unitDefaultDecimalPlace");
    expect(entry?.descKey).toBe("fields.unitDefaultDecimalPlaceDesc");
  });
});
