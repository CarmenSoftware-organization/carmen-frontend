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

/** "Signed in" / "Signed out" แทนค่าดิบ `login` / `logout` ของ API */
export function useActionText() {
  const t = useTranslations("systemAdmin.userActivity");
  return (action: string): string =>
    action === "login" || action === "logout" ? t(action) : action;
}
