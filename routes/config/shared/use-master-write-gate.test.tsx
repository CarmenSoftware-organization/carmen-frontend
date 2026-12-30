import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MasterAddButton } from "./master-add-button";

const access = vi.hoisted(() => ({
  keys: new Set<string>(),
  canWrite: true,
}));
vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    canWrite: access.canWrite,
    can: (key: string) => access.keys.has(key),
  }),
}));

interface Denied {
  permission: string;
  reason?: string;
}

/** รายละเอียดของกล่อง "ไม่มีสิทธิ์ใช้งาน" ที่ถูกเรียกระหว่างรัน `act` */
function denied(act: () => void): Denied[] {
  const seen: Denied[] = [];
  const onDenied = (e: Event) => {
    const { permission, reason } = (e as CustomEvent<Denied>).detail;
    seen.push({ permission, reason });
  };
  window.addEventListener("permission-denied", onDenied);
  act();
  window.removeEventListener("permission-denied", onDenied);
  return seen;
}

const onClick = vi.fn();
const renderButton = () =>
  render(
    <MasterAddButton permissionPrefix="accounting.config.gl" onClick={onClick}>
      Add
    </MasterAddButton>,
  );

beforeEach(() => {
  access.keys = new Set(["accounting.config.gl.create"]);
  access.canWrite = true;
  onClick.mockClear();
});

describe("MasterAddButton / useMasterWriteGate", () => {
  it("ถือ create และสัญญาเขียนได้: ปุ่มทำงาน", () => {
    renderButton();
    const button = screen.getByRole("button", { name: "Add" });
    expect(button).not.toHaveAttribute("aria-disabled");
    expect(denied(() => fireEvent.click(button))).toEqual([]);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("ถือคีย์อื่นของ resource เดียวกันแต่ไม่มี create: ปุ่มจาง และเด้งกล่องด้วยคีย์ create", () => {
    access.keys = new Set([
      "accounting.config.gl.view",
      "accounting.config.gl.update",
      "accounting.config.gl.delete",
    ]);
    renderButton();
    const button = screen.getByRole("button", { name: "Add" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(denied(() => fireEvent.click(button))).toEqual([
      { permission: "accounting.config.gl.create", reason: "permission" },
    ]);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("สัญญาเขียนไม่ได้: เด้งกล่องสัญญาหมดอายุ ไม่ใช่กล่องขอสิทธิ์ แม้จะถือ create", () => {
    access.canWrite = false;
    renderButton();
    const button = screen.getByRole("button", { name: "Add" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(denied(() => fireEvent.click(button))).toEqual([
      { permission: "accounting.config.gl.create", reason: "expired" },
    ]);
    expect(onClick).not.toHaveBeenCalled();
  });
});
