import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import en from "@/messages/en.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import { renderForm } from "@/lib/test-utils/form-characterization";

/**
 * ปุ่ม Add ของหน้ารายการ GRN / CN / PR template ต้องตามสิทธิ์ create —
 * เดิมไม่จางเลย กดแล้วเข้าหน้าสร้างใบได้ทั้งที่ไม่มีสิทธิ์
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
const dispatchPermissionDenied = vi.fn();
vi.mock("@/components/permission-denied-dialog", () => ({
  dispatchPermissionDenied: (...a: unknown[]) => dispatchPermissionDenied(...a),
}));
// jsdom ไม่มี window.matchMedia ที่ useIsMobile เรียกตอน mount
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
const navigate = vi.fn();
vi.mock("react-router", async (orig) => ({
  ...(await orig<typeof import("react-router")>()),
  useNavigate: () => navigate,
}));

const { default: GrnComponent } =
  await import("./goods-receive-note/grn-component");
const { default: CnComponent } = await import("./credit-note/cn-component");
const { default: PrtComponent } =
  await import("./purchase-request-template/prt-component");

const CASES = [
  {
    name: "GRN",
    Page: GrnComponent,
    key: "procurement.goods_received_note.create",
    label: en.procurement.goodsReceiveNote.add,
  },
  {
    name: "CN",
    Page: CnComponent,
    key: "procurement.credit_note.create",
    label: en.procurement.creditNote.add,
  },
  {
    name: "PR template",
    Page: PrtComponent,
    key: "procurement.purchase_request_template.create",
    label: en.procurement.purchaseRequestTemplate.add,
  },
] as const;

describe.each(CASES)(
  "หน้ารายการ $name — ปุ่ม Add ตามสิทธิ์ create",
  ({ Page, key, label }) => {
    beforeEach(() => {
      granted.clear();
      vi.clearAllMocks();
    });

    const renderPage = () =>
      renderForm(
        <TooltipProvider>
          <Page />
        </TooltipProvider>,
      );

    it("ไม่มี create → ปุ่มจาง กดแล้วเด้ง permission dialog ไม่เปิดหน้าสร้าง", async () => {
      granted.add(key.replace(/create$/, "view"));
      renderPage();
      const add = screen.getByRole("button", { name: label });
      expect(add).toHaveAttribute("aria-disabled", "true");
      await userEvent.click(add);
      expect(dispatchPermissionDenied).toHaveBeenCalledWith(key);
      expect(navigate).not.toHaveBeenCalled();
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("มี create → ปุ่มปกติ กดแล้วไม่เด้ง permission dialog", async () => {
      granted.add(key);
      renderPage();
      const add = screen.getByRole("button", { name: label });
      expect(add).not.toHaveAttribute("aria-disabled");
      await userEvent.click(add);
      expect(dispatchPermissionDenied).not.toHaveBeenCalled();
    });
  },
);
