import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { format } from "date-fns";
import {
  DateRangePicker,
  type DateRange,
} from "@/components/ui/date-range-picker";
import { FilterInlineContext } from "@/components/ui/filter-inline-context";
import { FilterDate } from "@/components/filter/filter-date";

vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({ dateFormat: "dd/MM/yyyy" }),
}));

/**
 * เลือกช่วงวันที่ต้องได้สองคลิก: วันเริ่ม แล้ววันสิ้นสุด
 *
 * ของเดิม popover ปิดทันทีหลังคลิกแรก เพราะ react-day-picker v9 คืน
 * `{ from: d, to: d }` ตั้งแต่คลิกแรก — เลือกได้แค่วันเดียว ต้องเปิดใหม่ถึงจะขยายช่วงได้
 * (ตัวกรองวันที่ของทุก list บนมือถือ, ช่วงวันที่ของหน้า Transaction และแท็บ History
 * ของสินค้าใช้ popover นี้) แบบ inline ในเมนูตัวกรองบนจอใหญ่ยังส่งค่าทุกคลิกเหมือนเดิม
 */

/** วันในเดือน ธ.ค. 2026 ที่มีวันที่อยู่แล้ว (ทำให้ปฏิทินเปิดที่เดือนนี้) */
const DEC = (day: number) => new Date(2026, 11, day);
const ANCHOR: DateRange = {
  from: DEC(1).toISOString(),
  to: DEC(3).toISOString(),
};

/** ปุ่มวันในปฏิทิน (ชื่อของปุ่มคือวันที่เต็ม เช่น "Thursday, December 10th, 2026") */
function dayButton(date: Date) {
  return screen.getByRole("button", {
    name: new RegExp(format(date, "MMMM do, yyyy")),
  });
}

/** วันในเดือน (local) ของค่าที่ส่งออกมา — ไม่ขึ้นกับ timezone ของเครื่องที่รันเทสต์ */
const dayOf = (iso: string) => new Date(iso).getDate();

function Harness({
  initial,
  onChange,
}: {
  readonly initial?: DateRange;
  readonly onChange: (v: DateRange) => void;
}) {
  const [value, setValue] = useState<DateRange | undefined>(initial);
  return (
    <DateRangePicker
      value={value}
      onValueChange={(v) => {
        setValue(v);
        onChange(v);
      }}
      numberOfMonths={1}
    />
  );
}

/** ปุ่มเปิดปฏิทิน (ข้อความบนปุ่มคือช่วงวันที่ปัจจุบัน) */
async function openPicker() {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /\/12\/2026/ }));
  return user;
}

describe("DateRangePicker (popover)", () => {
  it("stays open after the first day and sends the range after the second", async () => {
    const onChange = vi.fn();
    render(<Harness initial={ANCHOR} onChange={onChange} />);
    const user = await openPicker();

    await user.click(dayButton(DEC(10)));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("grid")).toBeInTheDocument();

    await user.click(dayButton(DEC(15)));
    expect(onChange).toHaveBeenCalledTimes(1);
    const sent = onChange.mock.calls[0][0] as DateRange;
    expect([dayOf(sent.from), dayOf(sent.to)]).toEqual([10, 15]);
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
  });

  it("starts a new range on open instead of extending the old one", async () => {
    const onChange = vi.fn();
    render(<Harness initial={ANCHOR} onChange={onChange} />);
    const user = await openPicker();

    // ค่าเดิมคือ 1–3 ธ.ค. — v9 เดิมจะต่อเป็น 1–20 ทันที
    await user.click(dayButton(DEC(20)));
    await user.click(dayButton(DEC(22)));
    const sent = onChange.mock.calls[0][0] as DateRange;
    expect([dayOf(sent.from), dayOf(sent.to)]).toEqual([20, 22]);
  });

  it("swaps the days when the second click is before the first", async () => {
    const onChange = vi.fn();
    render(<Harness initial={ANCHOR} onChange={onChange} />);
    const user = await openPicker();

    await user.click(dayButton(DEC(18)));
    await user.click(dayButton(DEC(11)));
    const sent = onChange.mock.calls[0][0] as DateRange;
    expect([dayOf(sent.from), dayOf(sent.to)]).toEqual([11, 18]);
  });

  it("gives a one-day range when the same day is clicked twice", async () => {
    const onChange = vi.fn();
    render(<Harness initial={ANCHOR} onChange={onChange} />);
    const user = await openPicker();

    await user.click(dayButton(DEC(12)));
    await user.click(dayButton(DEC(12)));
    const sent = onChange.mock.calls[0][0] as DateRange;
    expect([dayOf(sent.from), dayOf(sent.to)]).toEqual([12, 12]);
  });

  it("drops a half-picked range when closed with Escape", async () => {
    const onChange = vi.fn();
    render(<Harness initial={ANCHOR} onChange={onChange} />);
    const user = await openPicker();

    await user.click(dayButton(DEC(10)));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();

    // เปิดใหม่ คลิกแรกต้องเป็นวันเริ่มใหม่ ไม่ใช่วันสิ้นสุดของรอบก่อน
    await openPicker();
    await user.click(dayButton(DEC(14)));
    expect(onChange).not.toHaveBeenCalled();
    await user.click(dayButton(DEC(16)));
    const sent = onChange.mock.calls[0][0] as DateRange;
    expect([dayOf(sent.from), dayOf(sent.to)]).toEqual([14, 16]);
  });

  it("still clears with the X button", async () => {
    const onChange = vi.fn();
    render(<Harness initial={ANCHOR} onChange={onChange} />);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Clear" }));
    expect(onChange).toHaveBeenCalledWith({ from: "", to: "" });
  });
});

describe("DateRangePicker (inline, list filter menu)", () => {
  it("still sends every click: one day first, then the extended range", async () => {
    const onChange = vi.fn();
    render(
      <FilterInlineContext.Provider value={true}>
        <Harness initial={ANCHOR} onChange={onChange} />
      </FilterInlineContext.Provider>,
    );
    const user = userEvent.setup();

    // ค่าเดิม 1–3 ธ.ค. — คลิก 10 ต่อช่วงเป็น 1–10 ตามพฤติกรรมเดิมของ v9
    await user.click(dayButton(DEC(10)));
    const first = onChange.mock.calls[0][0] as DateRange;
    expect([dayOf(first.from), dayOf(first.to)]).toEqual([1, 10]);
  });

  it("gives one day on the first click when nothing is picked yet", async () => {
    const onChange = vi.fn();
    render(
      <FilterInlineContext.Provider value={true}>
        <Harness onChange={onChange} />
      </FilterInlineContext.Provider>,
    );
    const user = userEvent.setup();
    const today = new Date();
    const day = new Date(today.getFullYear(), today.getMonth(), 15);

    await user.click(dayButton(day));
    const sent = onChange.mock.calls[0][0] as DateRange;
    expect([dayOf(sent.from), dayOf(sent.to)]).toEqual([15, 15]);
  });
});

describe("FilterDate (list filter sheet on mobile)", () => {
  it("writes the filter only after both days are picked", async () => {
    const onChange = vi.fn();
    function FilterHarness() {
      // กลางเดือน: FilterDate อ่าน "yyyy-MM-dd" เป็นเที่ยงคืน UTC ในเครื่องที่อยู่
      // ตะวันตกของ UTC วันที่ 1 จะกลายเป็นเดือนก่อน ปฏิทินเลยเปิดผิดเดือน
      const [value, setValue] = useState(
        "grn_date|date_range:2026-12-05,2026-12-07",
      );
      return (
        <FilterDate
          value={value}
          fieldKey="grn_date"
          onChange={(v) => {
            setValue(v);
            onChange(v);
          }}
        />
      );
    }
    render(<FilterHarness />);
    const user = await openPicker();

    await user.click(dayButton(DEC(10)));
    expect(onChange).not.toHaveBeenCalled();
    await user.click(dayButton(DEC(15)));
    expect(onChange).toHaveBeenCalledWith(
      "grn_date|date_range:2026-12-10,2026-12-15",
    );
  });
});
