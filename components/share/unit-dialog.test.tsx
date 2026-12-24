import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import {
  fakeMutation,
  firstPayload,
  renderForm,
} from "@/lib/test-utils/form-characterization";
import type { Unit } from "@/types/unit";

/**
 * ทศนิยมของหน่วยใหม่ต้องเริ่มจากค่าที่ BU ตั้งไว้ในหน้า Company Profile
 * (`unit.default-decimal-place`) ส่วนการแก้หน่วยเดิมต้องโชว์ค่าของหน่วยนั้นเอง —
 * ค่าตั้งต้นของ BU ต้องไม่ไปทับหน่วยที่มีอยู่แล้ว
 */

const h = vi.hoisted(() => ({
  config: [] as unknown,
  create: undefined as unknown,
  update: undefined as unknown,
}));

vi.mock("@/hooks/use-unit", () => ({
  useCreateUnit: () => h.create,
  useUpdateUnit: () => h.update,
}));
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({ defaultBu: { id: "bu-1" } }),
}));
vi.mock("@/hooks/use-business-unit", () => ({
  useBusinessUnit: () => ({ data: { config: h.config } }),
}));

const { UnitDialog } = await import("./unit-dialog");

const buDefault = (value: string) => [
  {
    key: "unit.default-decimal-place",
    label: "Default unit decimal places",
    datatype: "number",
    value,
  },
];

const decimalInput = () =>
  screen.getByLabelText(/Decimal Places/) as HTMLInputElement;

beforeEach(() => {
  h.config = [];
  h.create = fakeMutation({ id: "new-unit" });
  h.update = fakeMutation();
});

describe("UnitDialog — ทศนิยมตั้งต้นของหน่วยใหม่", () => {
  it("สร้างหน่วย: เริ่มที่ค่าที่ BU ตั้งไว้ และส่งค่านั้นไปตอนบันทึก", async () => {
    h.config = buDefault("3");
    renderForm(<UnitDialog open onOpenChange={() => {}} />);

    expect(decimalInput().value).toBe("3");

    fireEvent.change(screen.getByLabelText(/^Name/), {
      target: { value: "KG" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    const create = h.create as ReturnType<typeof fakeMutation>;
    await waitFor(() => expect(create.mutate).toHaveBeenCalledTimes(1));
    expect(firstPayload(create)).toMatchObject({
      name: "KG",
      decimal_place: 3,
    });
  });

  it("สร้างหน่วย: BU ตั้งเป็น 0 ก็ได้ 0 (ไม่ถูกมองว่ายังไม่ตั้ง)", () => {
    h.config = buDefault("0");
    renderForm(<UnitDialog open onOpenChange={() => {}} />);
    expect(decimalInput().value).toBe("0");
  });

  it("สร้างหน่วย: BU ยังไม่เคยตั้ง = 2", () => {
    renderForm(<UnitDialog open onOpenChange={() => {}} />);
    expect(decimalInput().value).toBe("2");
  });

  it("แก้หน่วยเดิม: โชว์ทศนิยมของหน่วยนั้น ไม่ใช่ค่าตั้งต้นของ BU", () => {
    h.config = buDefault("3");
    const unit: Unit = {
      id: "u-1",
      name: "BOX",
      description: "",
      decimal_place: 1,
      is_active: true,
      doc_version: 4,
    } as Unit;
    renderForm(<UnitDialog open onOpenChange={() => {}} unit={unit} />);
    expect(decimalInput().value).toBe("1");
  });
});
