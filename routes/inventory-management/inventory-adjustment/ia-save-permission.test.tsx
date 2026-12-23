import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { TooltipProvider } from "@/components/ui/tooltip";
import { renderForm } from "@/lib/test-utils/form-characterization";
import type { AdjFormValues } from "./ia-form-schema";

/**
 * ปุ่ม Save ของใบปรับสต๊อกเป็น submitSlot ซึ่งข้ามด่านสิทธิ์ของ FormToolbar —
 * เดิมคนที่มีแค่ `inventory_adjustment.view` เปิดหน้า "ใบใหม่" แล้วกด Save ได้
 * และ POST /stock-ins ออกไปจริง (ยืนยันบนหน้าจอจริง 2026-12-23)
 */

vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    can: () => true,
    canAny: () => true,
    canAll: () => true,
    guard: (_p: unknown, fn: () => void) => fn,
    isAdmin: false,
    permissions: [],
    canWrite: true,
  }),
}));
vi.mock("@/hooks/use-permission-prefix", () => ({
  usePermissionPrefix: () => "inventory_management.inventory_adjustment",
}));
vi.mock("./use-ia-comments", () => ({
  stockInCommentCrud: { useComments: () => ({ comments: [], total: 0 }) },
  stockOutCommentCrud: { useComments: () => ({ comments: [], total: 0 }) },
}));

const { IaFormHero } = await import("./ia-form-hero");

const onSaveDenied = vi.fn();

function Hero({ saveDenied }: { readonly saveDenied: boolean }) {
  const form = useForm<AdjFormValues>();
  return (
    <TooltipProvider>
      <IaFormHero
        adjustmentType="stock-in"
        form={form}
        typeLabel="Stock In"
        mode="add"
        isReadOnly={false}
        isPending={false}
        deleteIsPending={false}
        saveDenied={saveDenied}
        onSaveDenied={onSaveDenied}
        formId="inventory-adjustment-form"
        onBack={vi.fn()}
        onCancel={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    </TooltipProvider>
  );
}

describe("inventory adjustment: Save follows the caller's permission", () => {
  beforeEach(() => vi.clearAllMocks());

  it("fades Save and stops it submitting the form when saving is denied", () => {
    renderForm(<Hero saveDenied />);
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toHaveAttribute("aria-disabled", "true");
    // type="button" + ไม่ผูก form = กดแล้วไม่ submit ฟอร์ม
    expect(save).toHaveAttribute("type", "button");
    expect(save).not.toHaveAttribute("form");
    fireEvent.click(save);
    expect(onSaveDenied).toHaveBeenCalledTimes(1);
  });

  it("keeps Save as the form's submit button when saving is allowed", () => {
    renderForm(<Hero saveDenied={false} />);
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).not.toHaveAttribute("aria-disabled");
    expect(save).toHaveAttribute("type", "submit");
    expect(save).toHaveAttribute("form", "inventory-adjustment-form");
    fireEvent.click(save);
    expect(onSaveDenied).not.toHaveBeenCalled();
  });
});
