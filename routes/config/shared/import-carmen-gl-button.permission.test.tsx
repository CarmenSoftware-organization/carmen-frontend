import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { IntlProvider } from "use-intl";
import en from "@/messages/en.json";
import { CoaImportCarmenGlButton } from "../chart-of-accounts/coa-import-carmen-gl-button";
import { CostCenterImportCarmenGlButton } from "../cost-center/cost-center-import-carmen-gl-button";

/**
 * ปุ่มดึงข้อมูลจาก Carmen GL เคยเช็คแค่ entitlement + สัญญายังเขียนได้ — ไม่เช็คสิทธิ์ของคน
 * ทั้งที่ API ตรวจ `create` ของ resource นั้น คนที่มีแค่ view จึงเห็นปุ่มแล้วกดได้ 403
 */
const access = vi.hoisted(() => ({
  keys: new Set<string>(),
  canWrite: true,
  entitlement: "entitled",
}));
vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    canWrite: access.canWrite,
    can: (key: string) => access.keys.has(key),
  }),
}));
vi.mock("@/hooks/use-interface-entitlement", () => ({
  useInterfaceEntitlement: () => ({ entitlementOf: () => access.entitlement }),
}));
vi.mock("../chart-of-accounts/use-coa", () => ({
  useImportCoaFromCarmenGl: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("../cost-center/use-cost-center-import", () => ({
  useImportCostCenterFromCarmenGl: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
}));

const buttons = [
  {
    name: "Chart of Accounts",
    Button: CoaImportCarmenGlButton,
    key: "configuration.chart_of_accounts.create",
    label: en.config.chartOfAccounts.importCarmenGl.action,
  },
  {
    name: "Cost Center",
    Button: CostCenterImportCarmenGlButton,
    key: "configuration.cost_center.create",
    label: en.config.costCenter.importCarmenGl.action,
  },
];

const renderButton = (Button: React.ComponentType) =>
  render(
    <IntlProvider locale="en" messages={en}>
      <Button />
    </IntlProvider>,
  );

beforeEach(() => {
  access.keys = new Set();
  access.canWrite = true;
  access.entitlement = "entitled";
});

describe.each(buttons)(
  "$name — ปุ่มดึงจาก Carmen GL",
  ({ Button, key, label }) => {
    it("ถือ create: ปุ่มขึ้น", () => {
      access.keys = new Set([key]);
      renderButton(Button);
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    });

    it("ไม่ถือ create (มีแค่ view/update/delete): ไม่ขึ้นปุ่ม", () => {
      const prefix = key.replace(/\.create$/, "");
      access.keys = new Set(
        ["view", "update", "delete"].map((action) => `${prefix}.${action}`),
      );
      renderButton(Button);
      expect(screen.queryByRole("button", { name: label })).toBeNull();
    });

    it("ถือ create แต่สัญญาเขียนไม่ได้ หรือ BU ไม่มี interface: ไม่ขึ้นปุ่มเหมือนเดิม", () => {
      access.keys = new Set([key]);
      access.canWrite = false;
      const { unmount } = renderButton(Button);
      expect(screen.queryByRole("button", { name: label })).toBeNull();
      unmount();

      access.canWrite = true;
      access.entitlement = "not_entitled";
      renderButton(Button);
      expect(screen.queryByRole("button", { name: label })).toBeNull();
    });
  },
);
