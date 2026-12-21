import { describe, it, expect } from "vitest";
import { toHistoryRange } from "./product-history-range";

// เวลาเครื่องของเทสต์ไม่แน่นอน — เทียบกับต้นวัน/ท้ายวันที่คำนวณด้วยเวลาเครื่องเดียวกัน
const localMidnight = (y: number, m: number, d: number) =>
  new Date(y, m - 1, d).toISOString();
const localEndOfDay = (y: number, m: number, d: number) =>
  new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();

describe("toHistoryRange", () => {
  it("is empty when nothing is picked", () => {
    expect(toHistoryRange({ from: "", to: "" })).toEqual({});
  });

  it("runs from the start of the first day to the end of the last day, in local time", () => {
    // the picker hands back local midnights as ISO strings
    expect(
      toHistoryRange({
        from: localMidnight(2026, 12, 1),
        to: localMidnight(2026, 12, 31),
      }),
    ).toEqual({
      startAt: localMidnight(2026, 12, 1),
      endAt: localEndOfDay(2026, 12, 31),
    });
  });

  it("covers the one day when only the first day is picked", () => {
    expect(
      toHistoryRange({ from: localMidnight(2026, 12, 15), to: "" }),
    ).toEqual({
      startAt: localMidnight(2026, 12, 15),
      endAt: localEndOfDay(2026, 12, 15),
    });
  });

  it("ignores values that are not dates", () => {
    expect(toHistoryRange({ from: "nope", to: "" })).toEqual({});
  });
});
