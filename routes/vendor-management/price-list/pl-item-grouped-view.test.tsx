import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";
import { PLItemGroupedView } from "./pl-item-grouped-view";
import type { GroupableDetail } from "./pl-product-grouping";

const tier = (over: Partial<GroupableDetail>): GroupableDetail => ({
  product_id: "p-1",
  product_name: "Pork neck",
  unit_name: "KG",
  moq_qty: 1,
  price: 100,
  price_without_tax: 100,
  tax_rate: 0,
  ...over,
});

function renderView(details: GroupableDetail[]) {
  return render(
    <IntlProvider locale="en" messages={en}>
      <PLItemGroupedView detailRefs={details} />
    </IntlProvider>,
  );
}

describe("PLItemGroupedView — Preferred column (view mode)", () => {
  it("shows a Preferred column with a crown only on preferred tiers", () => {
    renderView([
      tier({ id: "d-1", moq_qty: 1, is_preferred: true }),
      tier({ id: "d-2", moq_qty: 5, is_preferred: false }),
    ]);

    const headers = screen
      .getAllByRole("columnheader")
      .map((h) => h.textContent?.trim());
    expect(headers).toContain("Preferred");
    // ต่อจาก Total — ลำดับเดียวกับตารางโหมดแก้ไข
    const totalIdx = headers.findIndex((h) => h?.startsWith("Total"));
    expect(headers[totalIdx + 1]).toBe("Preferred");

    const [, preferredRow, otherRow] = screen.getAllByRole("row");
    expect(within(preferredRow).getByLabelText(/^preferred$/i)).toBeTruthy();
    expect(within(otherRow).queryByLabelText(/^preferred$/i)).toBeNull();
    expect(within(otherRow).getByText("—")).toBeTruthy();
  });

  it("no longer puts the crown inside the MOQ cell", () => {
    renderView([tier({ id: "d-1", is_preferred: true })]);
    const moqCell = screen.getByText("1+ KG").closest("td");
    expect(moqCell).not.toBeNull();
    expect(
      within(moqCell as HTMLElement).queryByLabelText(/^preferred$/i),
    ).toBeNull();
  });
});
