import { describe, it, expect, vi } from "vitest";
import {
  PRODUCT_FILTER_KEY,
  productFilterField,
  productFilterParam,
} from "./product-filter-field";

// entity-sources ดึง hook ของทุก entity เข้ามา — เทสต์นี้ไม่เรนเดอร์ จึงตัดออก (vi.mock ถูกยกขึ้นก่อน import)
vi.mock("./entity-sources", () => ({
  PRODUCT_ENTITY: { fieldKey: "product_id" },
}));

describe("productFilterField", () => {
  it("is an entity filter on the product_id URL key that never joins filter=", () => {
    const field = productFilterField();
    expect(field.key).toBe(PRODUCT_FILTER_KEY);
    expect(PRODUCT_FILTER_KEY).toBe("product_id");
    expect(field.control).toBe("entity");
    expect(field.toClause?.("a,b")).toBe("");
  });
});

describe("productFilterParam", () => {
  it("passes the picked product ids on as product_id", () => {
    expect(productFilterParam({ product_id: "a,b", filter: "x" })).toEqual({
      product_id: "a,b",
    });
  });

  it("sends nothing when no product is picked", () => {
    expect(productFilterParam({})).toEqual({});
    expect(productFilterParam({ product_id: "  " })).toEqual({});
  });
});
