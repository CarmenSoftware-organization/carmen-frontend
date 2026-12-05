import { describe, expect, it } from "vitest";
import type { GlPeriodMaster } from "@/types/accounting-master";
import {
  depreciationBlocker,
  depreciationPeriods,
  suggestPeriod,
} from "./asset-depreciation-model";
import type { DepreciationPreview } from "./use-asset-depreciation";

const period = (year: number, no: number): GlPeriodMaster => {
  const month = String(no).padStart(2, "0");
  const last = new Date(Date.UTC(year, no, 0)).getUTCDate();
  return {
    id: `${year}-${no}`,
    fiscal_year: year,
    period_number: no,
    start_date: `${year}-${month}-01T00:00:00.000Z`,
    end_date: `${year}-${month}-${last}T23:59:59.999Z`,
    status: "open",
    doc_version: 0,
  };
};

describe("depreciationPeriods", () => {
  it("keeps periods 1–12 in order and drops the adjustment period", () => {
    const list = depreciationPeriods([
      period(2026, 12),
      { ...period(2026, 12), id: "adj", period_number: 13 },
      period(2026, 11),
      period(2025, 12),
    ]);
    expect(list.map((p) => p.id)).toEqual(["2025-12", "2026-11", "2026-12"]);
  });
});

describe("suggestPeriod", () => {
  const periods = depreciationPeriods([
    period(2026, 10),
    period(2026, 11),
    period(2026, 12),
  ]);
  it("takes the period after the newest posted run", () => {
    expect(
      suggestPeriod(periods, { run_date: "2026-10-31" }, "2026-12-05")?.id,
    ).toBe("2026-11");
  });
  it("falls back to today's period, then the last one", () => {
    expect(suggestPeriod(periods, undefined, "2026-12-05")?.id).toBe("2026-12");
    expect(
      suggestPeriod(periods, { run_date: "2026-12-31" }, "2027-02-01")?.id,
    ).toBe("2026-12");
  });
});

describe("depreciationBlocker", () => {
  const ok: DepreciationPreview = {
    period: {
      id: "p",
      fiscal_year: 2026,
      period_no: 12,
      start_date: "2026-12-01",
      end_date: "2026-12-31",
      label: "2026-12",
    },
    period_state: "open",
    existing_run: null,
    later_run: null,
    missing_account_categories: [],
    asset_count: 1,
    total_amount: 10,
    category_totals: [],
    lines: [],
  };
  const run = { id: "r" } as DepreciationPreview["existing_run"];
  it("lets a clean preview post", () => {
    expect(depreciationBlocker(ok)).toBeNull();
  });
  it.each([
    ["periodGlClosed", { period_state: "gl_closed" }],
    ["periodModuleClosed", { period_state: "module_closed" }],
    ["alreadyRun", { existing_run: run }],
    ["laterRun", { later_run: run }],
    ["nothingDue", { asset_count: 0 }],
    ["missingAccounts", { missing_account_categories: ["IT"] }],
  ] as const)("returns %s", (expected, patch) => {
    expect(depreciationBlocker({ ...ok, ...patch })).toBe(expected);
  });
});
