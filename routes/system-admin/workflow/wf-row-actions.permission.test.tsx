import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { WorkflowDto } from "@/types/workflows";
import WfRowActions from "./wf-row-actions";

/**
 * เมนูของแถวในรายการลำดับขั้นไม่เคยเช็คสิทธิ์ — ผู้ที่ถือแค่ view กด เปิด/ปิดใช้งาน กับ ทำสำเนา
 * แล้วหน้าจอยิง PUT / POST ทันที (ไปตาย 403 ที่ API) gateway ตรวจ `system_admin.workflow`
 * แยก action: PUT = update · POST = create · DELETE = delete
 */
const RESOURCE = "system_admin.workflow";
const access = vi.hoisted(() => ({ keys: new Set<string>() }));
vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    canWrite: true,
    can: (key: string) => access.keys.has(key),
  }),
}));
// t(key) → key
vi.mock("use-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

const workflow = {
  id: "wf-1",
  name: "PR flow",
  is_active: true,
} as WorkflowDto;
const onToggleActive = vi.fn();
const onDuplicate = vi.fn();
const onDelete = vi.fn();

async function openMenu() {
  render(
    <WfRowActions
      workflow={workflow}
      onToggleActive={onToggleActive}
      onDuplicate={onDuplicate}
      onDelete={onDelete}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: /^rowActions/ }));
}

/** กดรายการเมนู แล้วคืนคีย์ที่กล่อง "ไม่มีสิทธิ์ใช้งาน" ถูกเรียกด้วย */
async function select(label: string): Promise<string[]> {
  const seen: string[] = [];
  const onDenied = (e: Event) =>
    seen.push((e as CustomEvent<{ permission: string }>).detail.permission);
  window.addEventListener("permission-denied", onDenied);
  await userEvent.click(screen.getByRole("menuitem", { name: label }));
  window.removeEventListener("permission-denied", onDenied);
  return seen;
}

beforeEach(() => {
  vi.clearAllMocks();
  access.keys = new Set([`${RESOURCE}.view`]);
});

describe("WfRowActions — ด่านสิทธิ์ต่อ action", () => {
  it.each([
    ["deactivate", "update", onToggleActive],
    ["duplicate", "create", onDuplicate],
    ["delete", "delete", onDelete],
  ])(
    "มีแค่ view: %s จาง กดแล้วเด้งกล่องไม่มีสิทธิ์ (%s) และไม่เรียก handler",
    async (label, action, handler) => {
      await openMenu();
      expect(screen.getByRole("menuitem", { name: label })).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      expect(await select(label)).toEqual([`${RESOURCE}.${action}`]);
      expect(handler).not.toHaveBeenCalled();
    },
  );

  it("ถือ update อย่างเดียว: เปิด/ปิดใช้งานได้ แต่ทำสำเนา (create) กับลบ (delete) ยังถูกกัน", async () => {
    access.keys = new Set([`${RESOURCE}.view`, `${RESOURCE}.update`]);
    await openMenu();
    expect(
      screen.getByRole("menuitem", { name: "deactivate" }),
    ).not.toHaveAttribute("aria-disabled");
    expect(screen.getByRole("menuitem", { name: "duplicate" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByRole("menuitem", { name: "delete" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(await select("deactivate")).toEqual([]);
    expect(onToggleActive).toHaveBeenCalledWith(workflow);
  });

  it("ถือครบ: ทุกรายการทำงาน", async () => {
    access.keys = new Set(
      ["view", "create", "update", "delete"].map((a) => `${RESOURCE}.${a}`),
    );
    await openMenu();
    expect(await select("duplicate")).toEqual([]);
    expect(onDuplicate).toHaveBeenCalledWith(workflow);
  });
});
