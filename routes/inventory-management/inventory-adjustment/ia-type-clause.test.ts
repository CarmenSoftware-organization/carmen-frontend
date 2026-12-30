import { describe, it, expect } from "vitest";
import { toAdjustmentTypeClause } from "./ia-type-clause";

describe("toAdjustmentTypeClause", () => {
  it.each([
    ["type|string:stock-in", "type|string:stock_in"],
    ["type|string:stock-out", "type|string:stock_out"],
    ["type|string:eop-in", "type|string:eop_in"],
    ["type|string:eop-out", "type|string:eop_out"],
  ])("turns %s into the backend enum %s", (value, clause) => {
    expect(toAdjustmentTypeClause(value)).toBe(clause);
  });

  it("leaves a value already in the backend form alone", () => {
    expect(toAdjustmentTypeClause("type|string:stock_in")).toBe(
      "type|string:stock_in",
    );
  });

  it("leaves an empty value empty", () => {
    expect(toAdjustmentTypeClause("")).toBe("");
  });
});
