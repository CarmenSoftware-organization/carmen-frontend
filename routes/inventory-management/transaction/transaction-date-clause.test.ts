import { describe, it, expect } from "vitest";
import { buildDateRangeClause } from "./transaction-date-clause";

/**
 * ช่วงวันที่ของหน้า Transaction ต้องส่งวันที่ผู้ใช้เลือก ไม่ใช่วันก่อนหน้า
 *
 * picker เก็บเที่ยงคืนท้องถิ่นเป็น ISO แบบ UTC ของเดิมตัด 10 ตัวแรก จึงได้วันก่อนหน้า
 * ในเวลาไทย (เลือก 10–15 ธ.ค. แล้วส่ง 9–14) — ค่าในเทสต์สร้างจากเวลาท้องถิ่น
 * ผลจึงเหมือนกันทุก timezone ของเครื่องที่รัน
 */
const localMidnight = (y: number, m: number, d: number) =>
  new Date(y, m - 1, d).toISOString();

describe("buildDateRangeClause", () => {
  it("sends the days that were picked, not the day before", () => {
    const range = {
      from: localMidnight(2026, 12, 10),
      to: localMidnight(2026, 12, 15),
    };
    expect(buildDateRangeClause(range, "")).toBe(
      "created_at|daterange:2026-12-10,2026-12-15",
    );
  });

  it("keeps plain days as they are", () => {
    expect(
      buildDateRangeClause({ from: "2026-12-10", to: "2026-12-15" }, ""),
    ).toBe("created_at|daterange:2026-12-10,2026-12-15");
  });

  it("uses the start day when the end is missing", () => {
    const from = localMidnight(2026, 12, 10);
    expect(
      buildDateRangeClause({ from } as { from: string; to: string }, ""),
    ).toBe("created_at|daterange:2026-12-10,2026-12-10");
  });

  it("sends nothing when the end is empty or a value cannot be read", () => {
    const from = localMidnight(2026, 12, 10);
    expect(buildDateRangeClause({ from, to: "" }, "")).toBe("");
    expect(buildDateRangeClause({ from: "nope", to: "nope" }, "")).toBe("");
  });

  it("puts the custom range before the preset", () => {
    const range = {
      from: localMidnight(2026, 12, 10),
      to: localMidnight(2026, 12, 15),
    };
    expect(buildDateRangeClause(range, "7d")).toBe(
      "created_at|daterange:2026-12-10,2026-12-15",
    );
  });

  it("reads presets from today (unchanged)", () => {
    const today = new Date(2026, 11, 21, 15, 30);
    expect(buildDateRangeClause(undefined, "today", today)).toBe(
      "created_at|daterange:2026-12-21,2026-12-21",
    );
    expect(buildDateRangeClause(undefined, "7d", today)).toBe(
      "created_at|daterange:2026-12-14,2026-12-21",
    );
    expect(buildDateRangeClause(undefined, "30d", today)).toBe(
      "created_at|daterange:2026-11-21,2026-12-21",
    );
    expect(buildDateRangeClause(undefined, "this_month", today)).toBe(
      "created_at|daterange:2026-12-01,2026-12-21",
    );
    expect(buildDateRangeClause(undefined, "")).toBe("");
  });
});
