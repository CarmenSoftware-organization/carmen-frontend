import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";

/**
 * ปุ่มท้ายใบรับของ (Commit / Void) ต้องตามสิทธิ์ — เดิมไม่เช็คเลย มีแค่สิทธิ์ view
 * ก็กดยกเลิกใบ (DELETE …/void) และเข้า flow ยืนยันรับสินค้าได้
 */

const granted = new Set<string>();
vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({ can: (p: string) => granted.has(p) }),
}));

const { GrnFooterAction } = await import("./grn-footer-action");

const COMMIT = "procurement.goods_received_note.commit";
const DELETE = "procurement.goods_received_note.delete";
const commitLabel = en.procurement.goodsReceiveNote.commit;
const voidLabel = en.common.void;

function renderFooter(
  over: Partial<Parameters<typeof GrnFooterAction>[0]> = {},
) {
  const handlers = { onCommit: vi.fn(), onVoid: vi.fn() };
  render(
    <IntlProvider locale="en" messages={en}>
      <GrnFooterAction
        isActionPending={false}
        hasRecord
        isView
        isCommitted={false}
        isVoid={false}
        {...handlers}
        {...over}
      />
    </IntlProvider>,
  );
  return handlers;
}

const buttonNames = () =>
  screen
    .queryAllByRole("button")
    .map((b) => b.getAttribute("aria-label") ?? b.textContent);

describe("GrnFooterAction — ปุ่มตามสิทธิ์", () => {
  beforeEach(() => granted.clear());

  it("มีทั้ง commit และ delete → Commit + Void กดแล้วเรียก handler", async () => {
    granted.add(COMMIT).add(DELETE);
    const h = renderFooter();
    await userEvent.click(screen.getByRole("button", { name: commitLabel }));
    await userEvent.click(screen.getByRole("button", { name: voidLabel }));
    expect(h.onCommit).toHaveBeenCalledTimes(1);
    expect(h.onVoid).toHaveBeenCalledTimes(1);
  });

  it("ไม่มี commit → เหลือ Void อย่างเดียว", () => {
    granted.add(DELETE);
    renderFooter();
    expect(buttonNames()).toEqual([voidLabel]);
  });

  it("ไม่มี delete → เหลือ Commit อย่างเดียว", () => {
    granted.add(COMMIT);
    renderFooter();
    expect(buttonNames()).toEqual([commitLabel]);
  });

  it("มีแค่ view/create/update → ไม่มีปุ่มท้ายใบเลย", () => {
    granted
      .add("procurement.goods_received_note.view")
      .add("procurement.goods_received_note.create")
      .add("procurement.goods_received_note.update");
    renderFooter();
    expect(buttonNames()).toEqual([]);
  });

  it("ใบ committed / voided / โหมดแก้ → ไม่มีปุ่มแม้สิทธิ์ครบ (พฤติกรรมเดิม)", () => {
    granted.add(COMMIT).add(DELETE);
    renderFooter({ isCommitted: true });
    renderFooter({ isVoid: true });
    renderFooter({ isView: false });
    expect(buttonNames()).toEqual([]);
  });
});
