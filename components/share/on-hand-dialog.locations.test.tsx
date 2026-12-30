import { describe, it, expect, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderForm } from "@/lib/test-utils/form-characterization";

/** กล่องคงเหลือ: เห็นเฉพาะคลังที่มีของ และใบ SR เห็นว่าคลังไหนคือต้นทาง/ปลายทางของใบ */

const loc = (id: string, on_hand_qty: number) => ({
  location_id: id,
  location_code: `C-${id}`,
  location_name: `Store ${id}`,
  location_type: "inventory",
  on_hand_qty,
  max_qty: 0,
  min_qty: 0,
  last_counted_date: null,
});
const DATA = {
  product_name: "Beef",
  total_on_hand: 17,
  locations: [
    loc("a", 10),
    loc("b", 0),
    loc("c", 5),
    loc("d", 2),
    loc("e", -1),
  ],
};
vi.mock("@/hooks/use-product-on-hand", () => ({
  useProductOnHand: () => ({ data: DATA, isLoading: false }),
}));

// backend ไม่ส่งคลังแบบ direct มากับยอดคงเหลือ ชื่อจึงมาจาก lookup
vi.mock("@/hooks/use-lookup-resource", () => ({
  useLookupResource: (_r: string, o: { selectedIds: string[] }) => ({
    selectedItems: o.selectedIds.map((id) => ({
      id,
      code: `C-${id}`,
      name: `Store ${id}`,
      location_type: "direct",
    })),
  }),
}));

const { OnHandDialog } = await import("./on-hand-dialog");
const rowOf = (name: string) => screen.getByText(name).closest("tr")!;

describe("OnHandDialog — รายชื่อคลัง", () => {
  it("ไม่แสดงคลังที่ยอดไม่มากกว่า 0 และไม่มีป้ายถ้าไม่ส่งต้นทาง/ปลายทาง", () => {
    renderForm(<OnHandDialog open onOpenChange={() => {}} productId="p" />);
    for (const n of ["a", "c", "d"]) expect(rowOf(`Store ${n}`)).toBeTruthy();
    expect(screen.queryByText("Store b")).toBeNull();
    expect(screen.queryByText("Store e")).toBeNull();
    expect(screen.queryByText("Location From")).toBeNull();
    expect(screen.queryByText("Location To")).toBeNull();
  });

  it("SR: ป้ายอยู่ที่แถวของคลังต้นทางและปลายทางเท่านั้น", () => {
    renderForm(
      <OnHandDialog
        open
        onOpenChange={() => {}}
        productId="p"
        fromLocationId="a"
        toLocationId="c"
      />,
    );
    expect(within(rowOf("Store a")).getByText("Location From")).toBeTruthy();
    expect(within(rowOf("Store c")).getByText("Location To")).toBeTruthy();
    expect(screen.getAllByText(/^Location (From|To)$/)).toHaveLength(2);
  });

  it("SR: ต้นทางยอด 0 และปลายทางที่ backend ไม่ส่งมา ยังแสดงบนสุดพร้อมป้าย", () => {
    renderForm(
      <OnHandDialog
        open
        onOpenChange={() => {}}
        productId="p"
        fromLocationId="b"
        toLocationId="x"
      />,
    );
    const rows = screen.getAllByText(/^Store /).map((n) => n.textContent);
    expect(rows).toEqual([
      "Store b",
      "Store x",
      "Store a",
      "Store c",
      "Store d",
    ]);
    expect(within(rowOf("Store b")).getByText("Location From")).toBeTruthy();
    expect(within(rowOf("Store x")).getByText("Location To")).toBeTruthy();
    expect(within(rowOf("Store x")).getByText("0")).toBeTruthy();
  });
});
