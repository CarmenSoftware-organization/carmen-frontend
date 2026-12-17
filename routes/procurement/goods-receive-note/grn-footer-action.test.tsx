import { render, screen } from "@testing-library/react";
import { IntlProvider } from "use-intl";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import {
  FormPrimaryProvider,
  useFormPrimaryClaimed,
} from "@/components/share/form-primary-action";
import { GrnFooterAction } from "./grn-footer-action";

const COMMIT = en.procurement.goodsReceiveNote.commit;
const VOID = en.common.void;

function ClaimProbe() {
  return <output>{useFormPrimaryClaimed() ? "claimed" : "free"}</output>;
}

const renderFooter = (
  over: Partial<Parameters<typeof GrnFooterAction>[0]> = {},
) =>
  render(
    <IntlProvider locale="en" messages={en}>
      <FormPrimaryProvider>
        <ClaimProbe />
        <GrnFooterAction
          isActionPending={false}
          hasRecord
          isView
          isCommitted={false}
          isVoid={false}
          canCommit
          canVoid
          {...over}
        />
      </FormPrimaryProvider>
    </IntlProvider>,
  );

describe("GrnFooterAction — ปุ่ม Commit / Void ตามสิทธิ์ของ role", () => {
  it("มีทั้งสองสิทธิ์: เห็นทั้ง Commit และ Void และ Commit เป็นปุ่มหลักของหน้า", () => {
    renderFooter();
    expect(screen.getByRole("button", { name: COMMIT })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: VOID })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("claimed");
  });

  it("ไม่มีสิทธิ์ commit: เหลือแต่ Void และหัวฟอร์มได้ปุ่มหลักคืน", () => {
    renderFooter({ canCommit: false });
    expect(screen.queryByRole("button", { name: COMMIT })).toBeNull();
    expect(screen.getByRole("button", { name: VOID })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("free");
  });

  it("ไม่มีสิทธิ์ void: เหลือแต่ Commit", () => {
    renderFooter({ canVoid: false });
    expect(screen.getByRole("button", { name: COMMIT })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: VOID })).toBeNull();
  });

  it("ไม่มีทั้งสองสิทธิ์: ไม่วาดปุ่มเลย", () => {
    renderFooter({ canCommit: false, canVoid: false });
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.getByRole("status")).toHaveTextContent("free");
  });

  it("ใบที่ commit แล้วไม่มีปุ่ม แม้มีสิทธิ์ครบ", () => {
    renderFooter({ isCommitted: true });
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});
