import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useWriteGate } from "./use-write-gate";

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

const RESOURCE = "system_admin.running_code";
const onClick = vi.fn();
function Probe() {
  const gate = useWriteGate(RESOURCE);
  return (
    <button
      {...gate.fade("create")}
      onClick={() => {
        if (gate.pass("create")) onClick();
      }}
    >
      Add
    </button>
  );
}

beforeEach(() => {
  access.keys = new Set([`${RESOURCE}.create`]);
  access.canWrite = true;
  onClick.mockClear();
});

describe("useWriteGate", () => {
  it("ถือ create และสัญญาเขียนได้: ปุ่มทำงาน ไม่จาง", () => {
    render(<Probe />);
    const button = screen.getByRole("button", { name: "Add" });
    expect(button).not.toHaveAttribute("aria-disabled");
    expect(button).not.toHaveClass("opacity-50");
    expect(denied(() => fireEvent.click(button))).toEqual([]);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("ถือคีย์อื่นของ resource เดียวกันแต่ไม่มี create: ปุ่มจาง และเด้งกล่องด้วยคีย์ create", () => {
    access.keys = new Set([
      `${RESOURCE}.view`,
      `${RESOURCE}.update`,
      `${RESOURCE}.delete`,
    ]);
    render(<Probe />);
    const button = screen.getByRole("button", { name: "Add" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveClass("opacity-50");
    expect(denied(() => fireEvent.click(button))).toEqual([
      { permission: `${RESOURCE}.create`, reason: "permission" },
    ]);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("สัญญาเขียนไม่ได้: เด้งกล่องสัญญาหมดอายุ ไม่ใช่กล่องขอสิทธิ์ แม้จะถือ create", () => {
    access.canWrite = false;
    render(<Probe />);
    const button = screen.getByRole("button", { name: "Add" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(denied(() => fireEvent.click(button))).toEqual([
      { permission: `${RESOURCE}.create`, reason: "expired" },
    ]);
    expect(onClick).not.toHaveBeenCalled();
  });
});
