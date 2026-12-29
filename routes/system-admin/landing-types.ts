import type { LucideIcon } from "@/components/share/landing/landing-card";
import {
  Activity,
  BellRing,
  Building2,
  Cable,
  CalendarRange,
  Folder,
  Gauge,
  Mail,
  MailOpen,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Users,
  Workflow,
} from "lucide-react";

export type { LucideIcon };

export type VisualKey =
  | "roles"
  | "assign"
  | "period"
  | "workflows"
  | "docs"
  | "userActivity"
  | "monitor"
  | "interface"
  | "notify"
  | "code"
  | "company"
  | "settings"
  | "askAi"
  | "emailProfile"
  | "emailTemplate";

export type ModuleDef = {
  readonly key: string;
  readonly visualKey: VisualKey;
  readonly href: string;
  readonly icon: LucideIcon;
};

export type ChapterDef = {
  readonly key:
    "business" | "process" | "access" | "observe" | "messages" | "config";
  readonly modules: readonly ModuleDef[];
};

/**
 * ทุกหน้าในเมนูซ้ายของ System Admin ต้องมีการ์ดที่นี่ — เพิ่มหน้าใหม่ใน `constant/module-list.ts`
 * แล้วเพิ่มที่นี่ด้วย (ลูกของ Workflow ไม่นับ: หน้า Workflow มี landing ของตัวเอง)
 *
 * ขนาดและลำดับของหมวดมีผลกับ layout: หมวดตัดข้ามคอลัมน์ไม่ได้ หมวดที่ยาวกว่าเพื่อน (เคยมีหมวด
 * 5 ใบ) จะดันความสูงของทุกคอลัมน์จนจอกว้างเหลือคอลัมน์เปล่า จึงคุมไว้หมวดละ 2–3 ใบ และวางหมวด
 * 2 ใบ (access, observe) ติดกันให้ซ้อนในคอลัมน์เดียวได้ — ลำดับ 3-3-2-2-3-2 เต็มจอทั้ง 2–6 คอลัมน์
 */
export const CHAPTERS: readonly ChapterDef[] = [
  {
    key: "business",
    modules: [
      {
        key: "companyProfile",
        visualKey: "company",
        href: "/system-admin/company-profile",
        icon: Building2,
      },
      {
        key: "defaultSetting",
        visualKey: "settings",
        href: "/system-admin/default-setting",
        icon: SlidersHorizontal,
      },
      {
        key: "askAi",
        visualKey: "askAi",
        href: "/system-admin/ask-ai",
        icon: Sparkles,
      },
    ],
  },
  {
    key: "process",
    modules: [
      {
        key: "period",
        visualKey: "period",
        href: "/system-admin/period",
        icon: CalendarRange,
      },
      {
        key: "workflows",
        visualKey: "workflows",
        href: "/system-admin/workflow",
        icon: Workflow,
      },
      {
        key: "docs",
        visualKey: "docs",
        href: "/system-admin/document",
        icon: Folder,
      },
    ],
  },
  {
    key: "access",
    modules: [
      {
        key: "roles",
        visualKey: "roles",
        href: "/system-admin/role",
        icon: Shield,
      },
      {
        key: "assign",
        visualKey: "assign",
        href: "/system-admin/user",
        icon: Users,
      },
    ],
  },
  {
    key: "observe",
    modules: [
      {
        key: "userActivity",
        visualKey: "userActivity",
        href: "/system-admin/user-activity",
        icon: Activity,
      },
      {
        key: "monitor",
        visualKey: "monitor",
        href: "/system-admin/activity-log",
        icon: Gauge,
      },
    ],
  },
  {
    key: "messages",
    modules: [
      {
        key: "notifyTemplate",
        visualKey: "notify",
        href: "/system-admin/notification-template",
        icon: BellRing,
      },
      {
        key: "emailProfile",
        visualKey: "emailProfile",
        href: "/system-admin/email-profile",
        icon: Mail,
      },
      {
        key: "emailTemplate",
        visualKey: "emailTemplate",
        href: "/system-admin/email-template",
        icon: MailOpen,
      },
    ],
  },
  {
    key: "config",
    modules: [
      {
        key: "interface",
        visualKey: "interface",
        href: "/system-admin/interface",
        icon: Cable,
      },
      {
        key: "code",
        visualKey: "code",
        href: "/system-admin/running-code",
        icon: Terminal,
      },
    ],
  },
];

export type TFn = (key: string) => string;
