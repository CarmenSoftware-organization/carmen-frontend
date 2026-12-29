import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { EmailTemplate } from "@/types/email-template";
import EmailTemplateComponent from "./email-template-component";

/**
 * หน้าข้อความอีเมลไม่เคยเช็คสิทธิ์ปุ่มเขียนเลย — ผู้ที่ถือแค่ `system_admin.config_email.view`
 * กด "ตั้งเป็นค่าเริ่มต้น" แล้วหน้าจอยิง PUT ทันที ทุกการเขียนของหน้านี้คือ
 * `PUT config/app-config/email_templates` ซึ่ง gateway ตรวจ `configuration.app_config.update`
 * (คีย์ `system_admin.config_email.update` ไม่มี endpoint ไหนตรวจ ถือไว้ก็ยังโดน 403)
 */
const API_KEY = "configuration.app_config.update";
const access = vi.hoisted(() => ({ keys: new Set<string>() }));
const save = vi.hoisted(() => vi.fn());
const templates = vi.hoisted(
  () =>
    [
      { id: "t-1", name: "PO default", doc_type: "purchase_order" },
      { id: "t-2", name: "PO second", doc_type: "purchase_order" },
    ].map((t) => ({
      ...t,
      enabled: true,
      subject_template: "Subject",
      body_template: "<p>Body</p>",
      default_cc: [],
      note: "",
    })) as unknown as EmailTemplate[],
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
vi.mock("@/hooks/use-email-templates", () => ({
  useEmailTemplates: () => ({
    value: { defaults: { purchase_order: "t-1" }, templates },
    isLoading: false,
    isError: false,
    save,
    isSaving: false,
  }),
}));
vi.mock("./email-template-dialog", () => ({
  EmailTemplateDialog: ({ open }: { open: boolean }) =>
    open ? <div>template-dialog</div> : null,
}));
vi.mock("@/components/ui/delete-dialog", () => ({
  DeleteDialog: ({ open }: { open: boolean }) =>
    open ? <div>delete-dialog</div> : null,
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
// แถวถูกเรนเดอร์สองชุด (รายการสำหรับกล่องแคบ + ตารางสำหรับกล่องกว้าง) — หยิบตัวแรกพอ
// ชื่อปุ่มในแถวต่อท้ายด้วยชื่อข้อความ ("edit: …")
const first = (name: string) =>
  screen.getAllByRole("button", { name: new RegExp(`^${name}(:|$)`) })[0];

beforeEach(() => {
  vi.clearAllMocks();
  access.keys = new Set(["system_admin.config_email.view"]);
});

describe("EmailTemplateComponent — ด่านสิทธิ์", () => {
  it.each(["add", "setDefault", "edit", "delete"])(
    "มีแค่ view: ปุ่ม %s จาง กดแล้วเด้งกล่องไม่มีสิทธิ์ และไม่เปิดกล่อง/ไม่บันทึก",
    (name) => {
      render(<EmailTemplateComponent />);
      const button = first(name);
      expect(button).toHaveAttribute("aria-disabled", "true");
      expect(click(button)).toEqual([API_KEY]);
      expect(save).not.toHaveBeenCalled();
      expect(screen.queryByText("template-dialog")).toBeNull();
      expect(screen.queryByText("delete-dialog")).toBeNull();
    },
  );

  it("ถือ system_admin.config_email.update แต่ไม่มีคีย์ที่ API ตรวจ: ยังถูกกัน (ไม่งั้นกดได้แล้วไปตาย 403)", () => {
    access.keys.add("system_admin.config_email.update");
    render(<EmailTemplateComponent />);
    expect(click(first("setDefault"))).toEqual([API_KEY]);
    expect(save).not.toHaveBeenCalled();
  });

  it("ถือ configuration.app_config.update: ทุกปุ่มทำงาน", () => {
    access.keys.add(API_KEY);
    render(<EmailTemplateComponent />);
    expect(first("add")).not.toHaveAttribute("aria-disabled");
    expect(click(first("setDefault"))).toEqual([]);
    expect(save).toHaveBeenCalledTimes(1);
    expect(click(first("edit"))).toEqual([]);
    expect(screen.getByText("template-dialog")).toBeInTheDocument();
    expect(click(first("delete"))).toEqual([]);
    expect(screen.getByText("delete-dialog")).toBeInTheDocument();
  });
});
