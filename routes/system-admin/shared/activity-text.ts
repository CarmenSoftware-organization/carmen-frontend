import { useTranslations } from "use-intl";
import type { ActivityLog } from "@/types/activity-log";

/** ชื่อเต็มของผู้ใช้ ไม่มีชื่อใช้ username */
export function getActorName(log: ActivityLog): string {
  return (
    [log.actor_firstname, log.actor_middlename, log.actor_lastname]
      .filter(Boolean)
      .join(" ") ||
    (log.actor_username ?? "")
  );
}

/** ครบทุกค่าของ enum_activity_action ฝั่ง backend — เรียงตามที่ใช้บ่อยในตัวกรอง */
export const ACTIVITY_ACTIONS = [
  "create",
  "update",
  "delete",
  "save",
  "submit",
  "approve",
  "review",
  "reject",
  "cancel",
  "void",
  "comment",
  "print",
  "email",
  "email_sent",
  "upload",
  "download",
  "import",
  "export",
  "copy",
  "move",
  "rename",
  "view",
  "login",
  "logout",
  "file_delete",
  "other",
] as const;

const KNOWN = new Set<string>(ACTIVITY_ACTIONS);

/** "Updated" / "Signed in" แทนค่าดิบ `update` / `login` ของ API · ค่าที่ไม่รู้จักแสดงตามจริง */
export function useActionText() {
  const t = useTranslations("systemAdmin.activityLog.actions");
  return (action: string): string => {
    const key = action?.toLowerCase() ?? "";
    return KNOWN.has(key) ? t(key) : action;
  };
}
