import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import en from "@/messages/en.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { CreditNoteDetail } from "@/types/credit-note";
import { renderForm } from "@/lib/test-utils/form-characterization";

/**
 * ปุ่ม "ส่ง" ท้ายใบลดหนี้ต้องตามสิทธิ์บันทึก — ส่งใบ = บันทึกก่อนแล้วค่อย submit
 * เดิมมีแค่สิทธิ์ view ก็กดส่งใบร่างแล้วยิง PATCH …/submit ออกไปได้
 */

const granted = new Set<string>();
vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    can: (p: string) => granted.has(p),
    canAny: () => true,
    canAll: () => true,
    guard: (_p: unknown, fn: () => void) => fn,
    isAdmin: false,
    permissions: [...granted],
    canWrite: true,
  }),
}));
vi.mock("@/hooks/use-permission-prefix", () => ({
  usePermissionPrefix: () => "procurement.credit_note",
}));

const { CnForm } = await import("./cn-form");

const DRAFT = {
  id: "00000000-0000-4000-8000-000000000001",
  cn_no: "CN26100001",
  doc_status: "draft",
  doc_version: 1,
  credit_note_detail: [],
} as unknown as CreditNoteDetail;

const COMPLETED = { ...DRAFT, doc_status: "completed" } as CreditNoteDetail;

const renderCn = (creditNote?: CreditNoteDetail) =>
  renderForm(
    <TooltipProvider>
      <CnForm creditNote={creditNote} />
    </TooltipProvider>,
  );

const submitButton = () =>
  screen.queryByRole("button", { name: en.common.submit });

describe("CnForm — ปุ่มส่งใบตามสิทธิ์", () => {
  beforeEach(() => granted.clear());

  it("ใบร่าง + มีสิทธิ์ update → มีปุ่มส่ง", () => {
    granted.add("procurement.credit_note.update");
    renderCn(DRAFT);
    expect(submitButton()).toBeInTheDocument();
  });

  it("ใบร่าง + มีแค่ view/create → ไม่มีปุ่มส่ง", () => {
    granted
      .add("procurement.credit_note.view")
      .add("procurement.credit_note.create");
    renderCn(DRAFT);
    expect(submitButton()).toBeNull();
  });

  it("ใบใหม่ + มีสิทธิ์ create → มีปุ่มส่ง", () => {
    granted.add("procurement.credit_note.create");
    renderCn();
    expect(submitButton()).toBeInTheDocument();
  });

  it("ใบใหม่ + มีแค่ view/update → ไม่มีปุ่มส่ง", () => {
    granted
      .add("procurement.credit_note.view")
      .add("procurement.credit_note.update");
    renderCn();
    expect(submitButton()).toBeNull();
  });

  it("ใบที่จบแล้ว → ไม่มีปุ่มส่งแม้สิทธิ์ครบ (พฤติกรรมเดิม)", () => {
    granted.add("procurement.credit_note.update");
    renderCn(COMPLETED);
    expect(submitButton()).toBeNull();
  });
});
