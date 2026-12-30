import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IntlProvider } from "use-intl";
import { describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import type { PoForGrn, PoGrnDetail } from "@/types/purchase-order";
import { ocrRowKey } from "./apply-ocr-result";
import { buildReviewRows, groupByProduct } from "./review-model";
import { StepReviewItems } from "./step-review-items";

/**
 * แถวคลังของขั้น Receive Items มี 4 คอลัมน์: PO Original · PO Remaining · Receiving · FOC
 *
 * **ที่เทสต์นี้จับไม่ได้:** หัวคอลัมน์ตรงกับค่าข้างใต้ไหม และกล่องแคบป้ายกลับมาอยู่เหนือค่า
 * ของตัวเองไหม — jsdom ไม่คิด layout และไม่รู้จัก container query ต้องเปิดดูในเบราว์เซอร์
 */

vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({ dateFormat: "yyyy-MM-dd", defaultBu: undefined }),
}));

const m = en.procurement.goodsReceiveNote;

const detail = (over: Partial<PoGrnDetail>): PoGrnDetail => ({
  id: "d1",
  sequence_no: 1,
  product_id: "p1",
  product_code: "1001",
  product_name: "Oishi Green Tea",
  product_local_name: null,
  order_qty: 8,
  order_unit_id: "u-btl",
  order_unit_name: "BTL",
  order_unit_conversion_factor: 1,
  base_qty: 8,
  base_unit_id: "u-btl",
  base_unit_name: "BTL",
  received_qty: 3,
  cancelled_qty: 0,
  price: 10,
  net_amount: 80,
  is_foc: false,
  locations: [],
  ...over,
});

const PO: PoForGrn = {
  id: "po1",
  po_no: "PO-001",
  po_status: "sent",
  vendor_id: "v1",
  vendor_name: "Vendor",
  order_date: "2026-04-01",
  delivery_date: "2026-04-08",
  currency_id: "thb",
  currency_code: "THB",
  exchange_rate: 1,
  po_detail: [
    // รับไปแล้วบางส่วน: สั่ง 5 + 3 · ค้าง 3 + 2
    detail({
      locations: [
        {
          location_id: "l1",
          location_code: "2FO03",
          location_name: "Rooms-Front Office",
          location_type: "inventory",
          order_qty: 5,
          received_qty: 2,
          remain_qty: 3,
        },
        {
          location_id: "l2",
          location_code: "1AG01",
          location_name: "A&G-Accounting",
          location_type: "inventory",
          order_qty: 3,
          received_qty: 1,
          remain_qty: 2,
        },
      ],
    }),
    // บรรทัดที่ไม่มีคลังติดมา — ทั้งบรรทัดเป็นแถวเดียว: สั่ง 10 · รับแล้ว 4 · ค้าง 6
    detail({
      id: "d2",
      sequence_no: 2,
      product_id: "p2",
      product_name: "Mop Base",
      order_qty: 10,
      received_qty: 4,
      order_unit_id: "u-pcs",
      order_unit_name: "PCS",
    }),
  ],
};

const DETAIL_IDS = new Set(["d1", "d2"]);

function renderStep(onEdit = vi.fn()) {
  const rows = buildReviewRows([PO], DETAIL_IDS, null, {});
  const groups = groupByProduct([PO], DETAIL_IDS, rows, null);
  const view = render(
    <IntlProvider locale="en" messages={en}>
      <StepReviewItems
        groups={groups}
        ocr={null}
        canScan={false}
        onScan={vi.fn()}
        onEdit={onEdit}
        onAddLine={vi.fn()}
        allPos={[PO]}
        detailIds={DETAIL_IDS}
      />
    </IntlProvider>,
  );
  return { ...view, onEdit };
}

/** แถวคลัง = กล่องที่มีทั้งชื่อคลังและช่องกรอก */
const rowOf = (name: string): HTMLElement => {
  const row = screen.getByText(name).closest("div.border-dashed");
  if (!(row instanceof HTMLElement)) throw new Error(`no row for ${name}`);
  return row;
};

/** ค่าของช่องอ่านอย่างเดียว = ข้อความของกล่องที่ป้ายนั้นอยู่ ตัดป้ายออก */
const cellValue = (row: HTMLElement, label: string): string => {
  const cell = within(row).getByText(label).parentElement;
  return (cell?.textContent ?? "").replace(label, "").trim();
};

describe("StepReviewItems — 4 คอลัมน์ของแถวคลัง", () => {
  it("แถวคลังแสดงยอดสั่งเดิมกับยอดค้างรับของคลังนั้น", () => {
    renderStep();

    const front = rowOf("Rooms-Front Office");
    expect(cellValue(front, m.colPoOriginal)).toBe("5.00000");
    expect(cellValue(front, m.colPoRemaining)).toBe("3.00000");

    const acc = rowOf("A&G-Accounting");
    expect(cellValue(acc, m.colPoOriginal)).toBe("3.00000");
    expect(cellValue(acc, m.colPoRemaining)).toBe("2.00000");
  });

  it("บรรทัดที่ไม่มีคลัง ใช้ยอดสั่งและยอดค้างของทั้งบรรทัด PO", () => {
    renderStep();

    const section = screen.getByText("Mop Base").closest("section");
    if (!(section instanceof HTMLElement)) throw new Error("no section");
    const row = section.querySelector("div.border-dashed");
    if (!(row instanceof HTMLElement)) throw new Error("no row");

    expect(cellValue(row, m.colPoOriginal)).toBe("10.00000");
    expect(cellValue(row, m.colPoRemaining)).toBe("6.00000");
  });

  it("ช่อง Receiving ตั้งต้นที่ยอดค้างรับ และช่องกรอกทั้งสองมีชื่อทุกแถว", () => {
    renderStep();

    const front = rowOf("Rooms-Front Office");
    expect(within(front).getByLabelText(m.colReceiving)).toHaveValue(3);
    expect(within(front).getByLabelText(m.colFoc)).toHaveValue(null);
    // 3 แถวคลังในหน้า = 3 ช่องต่อชนิด
    expect(screen.getAllByLabelText(m.colReceiving)).toHaveLength(3);
    expect(screen.getAllByLabelText(m.colFoc)).toHaveLength(3);
  });

  it("หัวคอลัมน์มีครบ 4 ป้ายตามลำดับ ต่อบรรทัด PO และไม่ถูกอ่านซ้ำกับป้ายของช่อง", () => {
    const { container } = renderStep();

    const heads = container.querySelectorAll('[aria-hidden="true"].uppercase');
    expect(heads).toHaveLength(2);
    for (const head of heads) {
      expect(
        [...head.children].map((c) => c.textContent).filter(Boolean),
      ).toEqual([m.colPoOriginal, m.colPoRemaining, m.colReceiving, m.colFoc]);
    }
  });

  it("แก้ช่อง Receiving / FOC ส่งค่าของแถวนั้นกลับไป", async () => {
    const user = userEvent.setup();
    const { onEdit } = renderStep();

    const acc = rowOf("A&G-Accounting");
    const receive = within(acc).getByLabelText(m.colReceiving);
    await user.clear(receive);
    await user.type(receive, "1");
    expect(onEdit).toHaveBeenLastCalledWith(ocrRowKey("d1", "l2"), {
      received_qty: 1,
    });

    await user.type(within(acc).getByLabelText(m.colFoc), "2");
    expect(onEdit).toHaveBeenLastCalledWith(ocrRowKey("d1", "l2"), {
      foc_qty: 2,
    });
  });
});
