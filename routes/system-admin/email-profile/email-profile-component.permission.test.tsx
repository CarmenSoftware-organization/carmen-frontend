import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { EmailProfile } from "@/types/email-profile";
import EmailProfileComponent from "./email-profile-component";

/**
 * หน้าโปรไฟล์อีเมลไม่เคยเช็คสิทธิ์ปุ่มเขียนเลย ทุกการเขียน (บันทึก / ตั้งค่าเริ่มต้น / ทดสอบส่ง /
 * เชื่อม OAuth) วิ่งเข้า `config/app-config` ซึ่ง gateway ตรวจ `configuration.app_config.update`
 */
const API_KEY = "configuration.app_config.update";
const access = vi.hoisted(() => ({ keys: new Set<string>() }));
const save = vi.hoisted(() => vi.fn());
const profiles = vi.hoisted(
  () =>
    [
      { id: "p-1", name: "Default", username: "one" },
      { id: "p-2", name: "Second", username: "two" },
    ].map((p) => ({
      id: p.id,
      name: p.name,
      enabled: true,
      smtp: {
        host: "smtp.example.invalid",
        port: 587,
        secure: false,
        username: p.username,
        auth_type: "oauth2_delegated",
      },
      from_email: `${p.username}@example.invalid`,
      from_name: p.name,
    })) as unknown as EmailProfile[],
);

vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    canWrite: true,
    can: (key: string) => access.keys.has(key),
  }),
}));
vi.mock("use-intl", () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock("@/hooks/use-email-profiles", () => ({
  useEmailProfiles: () => ({
    value: { default_profile_id: "p-1", profiles },
    isLoading: false,
    isError: false,
    save,
    isSaving: false,
    testProfile: vi.fn(),
    isTesting: false,
  }),
}));
vi.mock("./email-profile-dialog", () => ({
  EmailProfileDialog: ({ open }: { open: boolean }) =>
    open ? <div>profile-dialog</div> : null,
}));
vi.mock("./email-profile-test-dialog", () => ({
  EmailProfileTestDialog: ({ open }: { open: boolean }) =>
    open ? <div>test-dialog</div> : null,
}));
vi.mock("./email-profile-oauth-dialog", () => ({
  EmailProfileOAuthDialog: ({ open }: { open: boolean }) =>
    open ? <div>oauth-dialog</div> : null,
}));
vi.mock("@/components/ui/delete-dialog", () => ({
  DeleteDialog: ({ open }: { open: boolean }) =>
    open ? <div>delete-dialog</div> : null,
}));
vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  TooltipContent: () => null,
}));
vi.mock("@/components/share/list-page-shell", () => ({
  ListPageShell: ({
    actions,
    children,
  }: {
    actions: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div>
      {actions}
      {children}
    </div>
  ),
}));

/** กดปุ่ม แล้วคืนคีย์ที่กล่อง "ไม่มีสิทธิ์ใช้งาน" ถูกเรียกด้วย */
function click(el: HTMLElement): string[] {
  const seen: string[] = [];
  const onDenied = (e: Event) =>
    seen.push((e as CustomEvent<{ permission: string }>).detail.permission);
  window.addEventListener("permission-denied", onDenied);
  fireEvent.click(el);
  window.removeEventListener("permission-denied", onDenied);
  return seen;
}
// แถวถูกเรนเดอร์สองชุด (รายการ + ตาราง) และปุ่มลบของโปรไฟล์ค่าเริ่มต้นถูกปิดตาย — หยิบตัวแรกที่กดได้
const first = (name: string) =>
  screen
    // ชื่อปุ่มในแถวต่อท้ายด้วยชื่อโปรไฟล์ ("edit: …")
    .getAllByRole("button", { name: new RegExp(`^${name}(:|$)`) })
    .find((b) => !(b as HTMLButtonElement).disabled)!;
const anyDialog = () =>
  ["profile-dialog", "test-dialog", "oauth-dialog", "delete-dialog"].some(
    (text) => screen.queryByText(text),
  );

beforeEach(() => {
  vi.clearAllMocks();
  access.keys = new Set(["system_admin.config_email.view"]);
});

describe("EmailProfileComponent — ด่านสิทธิ์", () => {
  it.each(["add", "setDefault", "connect", "testSend", "edit", "delete"])(
    "มีแค่ view: ปุ่ม %s จาง กดแล้วเด้งกล่องไม่มีสิทธิ์ และไม่เปิดกล่อง/ไม่บันทึก",
    (name) => {
      render(<EmailProfileComponent />);
      const button = first(name);
      expect(button).toHaveAttribute("aria-disabled", "true");
      expect(click(button)).toEqual([API_KEY]);
      expect(save).not.toHaveBeenCalled();
      expect(anyDialog()).toBe(false);
    },
  );

  it("ถือ system_admin.config_email.update แต่ไม่มีคีย์ที่ API ตรวจ: ยังถูกกัน", () => {
    access.keys.add("system_admin.config_email.update");
    render(<EmailProfileComponent />);
    expect(click(first("setDefault"))).toEqual([API_KEY]);
    expect(save).not.toHaveBeenCalled();
  });

  it("ถือ configuration.app_config.update: ทุกปุ่มทำงาน", () => {
    access.keys.add(API_KEY);
    render(<EmailProfileComponent />);
    expect(first("add")).not.toHaveAttribute("aria-disabled");
    expect(click(first("setDefault"))).toEqual([]);
    expect(save).toHaveBeenCalledTimes(1);
    expect(click(first("edit"))).toEqual([]);
    expect(screen.getByText("profile-dialog")).toBeInTheDocument();
    expect(click(first("testSend"))).toEqual([]);
    expect(screen.getByText("test-dialog")).toBeInTheDocument();
  });
});
