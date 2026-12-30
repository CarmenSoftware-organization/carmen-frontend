import { describe, expect, it } from "vitest";
import {
  UNIT_DEFAULT_DECIMAL_PLACE,
  UNIT_DEFAULT_DECIMAL_PLACE_KEY,
  resolveUnitDefaultDecimalPlace,
} from "@/lib/unit-default-decimal";

const configWith = (value: string) =>
  [
    {
      key: UNIT_DEFAULT_DECIMAL_PLACE_KEY,
      label: "",
      datatype: "number",
      value,
    },
  ] as never;

describe("resolveUnitDefaultDecimalPlace", () => {
  it.each([
    ["0", 0],
    ["3", 3],
    ["5", 5],
  ])("reads the BU's Company Profile value %s", (value, expected) => {
    expect(resolveUnitDefaultDecimalPlace(configWith(value))).toBe(expected);
  });

  it("not set (or config returned as {}) → the registry default", () => {
    expect(UNIT_DEFAULT_DECIMAL_PLACE).toBe(2);
    expect(resolveUnitDefaultDecimalPlace(undefined)).toBe(2);
    expect(resolveUnitDefaultDecimalPlace({})).toBe(2);
    expect(resolveUnitDefaultDecimalPlace([] as never)).toBe(2);
    expect(resolveUnitDefaultDecimalPlace(configWith(""))).toBe(2);
  });

  // ค่าที่หลุดขอบเขตของช่องทศนิยมในฟอร์มหน่วย (0–5 จำนวนเต็ม) ต้องไม่ไปถึงฟอร์ม
  it.each(["-1", "6", "2.5", "abc"])(
    "an unusable stored value %s falls back to the default",
    (value) => {
      expect(resolveUnitDefaultDecimalPlace(configWith(value))).toBe(2);
    },
  );
});
