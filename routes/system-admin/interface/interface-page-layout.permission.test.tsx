import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { InterfacePageLayout } from "./interface-page-layout";

/**
 * leaf ของหน้า Interface ไม่มี permission (คุมด้วยใบ INF) ปุ่ม แก้ไข/บันทึก จึงไม่เคยถูก gate —
 * ผู้ที่ไม่มีสิทธิ์เลยกดแก้ไข กรอก แล้วกดบันทึกได้ ไปตาย 403 ที่ API เพราะ gateway ตรวจ
 * `configuration.app_config.update` ตอน `PUT app-config/interface_<key>`
 */
const UPDATE = "configuration.app_config.update";
const access = vi.hoisted(() => ({
  keys: new Set<string>(),
  isAdmin: false,
  entitlement: "active" as "active" | "expired",
}));
vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    canWrite: true,
    isAdmin: access.isAdmin,
    can: (key: string) => access.keys.has(key),
  }),
}));
// t(key) → key
vi.mock("use-intl", () => ({
  useTranslations: () => (key: string) => key,
}));
// DocFormHeader (ลูกของ FormToolbar) เรียก useProfile — เทสต์นี้ไม่มี QueryClientProvider
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({ buCode: undefined }),
}));
vi.mock("@/hooks/use-navigation-guard", () => ({
  useNavigationGuard: () => ({
    isOpen: false,
    confirm: () => {},
    cancel: () => {},
  }),
}));
vi.mock("@/hooks/use-interface-entitlement", () => ({
  useInterfaceEntitlement: () => ({ entitlementOf: () => access.entitlement }),
}));

const onSave = vi.fn((e?: React.SyntheticEvent) => e?.preventDefault());

function renderLayout() {
  return render(
    <MemoryRouter>
      <InterfacePageLayout
        title="POS"
        description="desc"
        onSave={onSave as unknown as () => void}
        isSaving={false}
        isLoading={false}
        isError={false}
        isDirty={false}
        onRetry={() => {}}
        errorMessage="err"
        onCancel={() => {}}
        saveLabel="save"
      >
        <input aria-label="host" />
      </InterfacePageLayout>
    </MemoryRouter>,
  );
}

/** กดปุ่ม แล้วคืนคีย์ที่กล่อง "ไม่มีสิทธิ์ใช้งาน" ถูกเรียกด้วย */
async function click(name: string): Promise<string[]> {
  const seen: string[] = [];
  const onDenied = (e: Event) =>
    seen.push((e as CustomEvent<{ permission: string }>).detail.permission);
  window.addEventListener("permission-denied", onDenied);
  await userEvent.click(screen.getByRole("button", { name }));
  window.removeEventListener("permission-denied", onDenied);
  return seen;
}

beforeEach(() => {
  vi.clearAllMocks();
  access.keys = new Set();
  access.isAdmin = false;
  access.entitlement = "active";
});

describe("InterfacePageLayout — ปุ่มแก้ไข/บันทึกตามสิทธิ์ที่ API ตรวจ", () => {
  it("ไม่มีสิทธิ์เลย: แก้ไขจาง กดแล้วเด้งกล่องไม่มีสิทธิ์ และฟอร์มยังเป็นโหมดอ่าน", async () => {
    renderLayout();
    expect(screen.getByRole("button", { name: "edit" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(await click("edit")).toEqual([UPDATE]);
    expect(screen.getByLabelText("host")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "save" })).toBeNull();
  });

  it("ถือ view ของ app_config อย่างเดียวก็ยังแก้ไม่ได้", async () => {
    access.keys = new Set(["configuration.app_config.view"]);
    renderLayout();
    expect(await click("edit")).toEqual([UPDATE]);
    expect(screen.getByLabelText("host")).toBeDisabled();
  });

  it("ถือ configuration.app_config.update: แก้ไขได้ กรอกได้ และบันทึกเรียก onSave", async () => {
    access.keys = new Set([UPDATE]);
    renderLayout();
    expect(screen.getByRole("button", { name: "edit" })).not.toHaveAttribute(
      "aria-disabled",
    );
    expect(await click("edit")).toEqual([]);
    expect(screen.getByLabelText("host")).toBeEnabled();
    expect(await click("save")).toEqual([]);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("ผู้ดูแล BU ผ่านได้โดยไม่ต้องถือคีย์", async () => {
    access.isAdmin = true;
    renderLayout();
    expect(await click("edit")).toEqual([]);
    expect(screen.getByLabelText("host")).toBeEnabled();
  });

  it("ใบ INF หมดอายุยังมาก่อนสิทธิ์: ปุ่มแก้ไขถูกปิดจริง ไม่ใช่เด้งกล่องขอสิทธิ์", () => {
    access.keys = new Set([UPDATE]);
    access.entitlement = "expired";
    renderLayout();
    const edit = screen.getByRole("button", { name: "edit" });
    expect(edit).toBeDisabled();
    expect(edit).not.toHaveAttribute("aria-disabled", "true");
  });
});
