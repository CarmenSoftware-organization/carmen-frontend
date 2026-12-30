import { Monitor, Smartphone, Terminal, type LucideIcon } from "lucide-react";
import { useTranslations } from "use-intl";
import { describeClient, type ClientKind } from "./describe-client";

const ICON: Record<ClientKind, LucideIcon> = {
  desktop: Monitor,
  mobile: Smartphone,
  app: Smartphone,
  script: Terminal,
};

/** ชื่ออุปกรณ์เป็นข้อความล้วน — ใช้ร่วมกันทั้งตาราง การ์ด แผงรายละเอียด และไฟล์ export */
export function useClientText() {
  const t = useTranslations("systemAdmin.userActivity");
  return (userAgent: string | null): string => {
    const client = describeClient(userAgent);
    if (!client) return "";
    if (client.kind === "app") return t("mobileApp");
    // สคริปต์บอกตรง ๆ ว่าไม่ใช่เบราว์เซอร์ คนที่ไม่รู้จัก curl จะได้รู้ว่าแถวนี้ต่าง
    const detail =
      client.kind === "script"
        ? [t("script"), client.os].filter(Boolean).join(", ")
        : client.os;
    return [client.name, detail].filter(Boolean).join(" · ");
  };
}

export function ClientLabel({
  userAgent,
}: {
  readonly userAgent: string | null;
}) {
  const t = useTranslations("systemAdmin.userActivity");
  const clientText = useClientText();
  const client = describeClient(userAgent);

  if (!client)
    return <span className="text-muted-foreground">{t("notRecorded")}</span>;

  const Icon = ICON[client.kind];
  const text = clientText(userAgent);
  return (
    // data-slot กัน clamp ของ DataGrid เปลี่ยน span เป็น -webkit-box (ดู activity-action-label)
    <span
      data-slot="client"
      className="flex min-w-0 items-center gap-1.5"
      title={text}
    >
      <Icon
        className="text-muted-foreground size-3.5 shrink-0"
        aria-hidden="true"
      />
      <span className="truncate">{text}</span>
    </span>
  );
}
