import { CalendarDays, Globe, Hash, Monitor, User } from "lucide-react";
import { useTranslations } from "use-intl";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useProfile } from "@/hooks/use-profile";
import { Button } from "@/components/ui/button";
import { useRestoreFocus } from "@/components/ui/use-restore-focus";
import { useClientText } from "../shared/client-label";
import { formatIp } from "../shared/describe-client";
import { getActorName, useActionText } from "../shared/activity-text";
import { ActivityActionLabel } from "../shared/activity-action-label";
import { formatDate } from "@/lib/date-utils";
import { getLogCreatedAt, type ActivityLog } from "@/types/activity-log";

function InfoRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 py-1.5">
      <Icon
        className="text-muted-foreground mt-0.5 size-3.5 shrink-0"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="text-muted-foreground text-micro">{label}</p>
        <div className="text-xs">{children}</div>
      </div>
    </div>
  );
}

interface UserActivityDetailSheetProps {
  log: ActivityLog | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** กรองรายการให้เหลือคนนี้ — ไม่ส่ง = กรองอยู่แล้ว หรือไม่รู้ว่าใคร */
  onShowUser?: () => void;
}

export function UserActivityDetailSheet({
  log,
  open,
  onOpenChange,
  onShowUser,
}: UserActivityDetailSheetProps) {
  const t = useTranslations("systemAdmin.userActivity");
  const { dateFormat } = useProfile();
  const clientText = useClientText();

  const actionText = useActionText();
  const { capture, restore } = useRestoreFocus();
  const actorName = log ? getActorName(log) : "";

  const datetimeFormat = dateFormat.includes("HH")
    ? dateFormat
    : `${dateFormat} HH:mm:ss`;

  // meta_data ที่เหลือ (email, ip, เวลา, user agent) ซ้ำกับแถวข้างบนทั้งหมด
  const requestId = log?.meta_data?.request_id;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className="overflow-hidden sm:max-w-md"
        onOpenAutoFocus={capture}
        onCloseAutoFocus={restore}
      >
        {log && (
          <>
            <SheetHeader className="animate-fade-in-left space-y-1">
              <SheetTitle className="text-sm">
                <ActivityActionLabel
                  action={log.action}
                  label={actionText(log.action)}
                  className="text-sm tracking-normal"
                />
              </SheetTitle>
              <SheetDescription className="sr-only">
                {[actorName, formatDate(getLogCreatedAt(log), datetimeFormat)]
                  .filter(Boolean)
                  .join(" · ")}
              </SheetDescription>
            </SheetHeader>

            <Separator className="animate-fade-in-left mx-4 [animation-delay:75ms]" />

            <ScrollArea className="animate-fade-in-left min-h-0 flex-1 px-4 pb-4 [animation-delay:150ms]">
              <InfoRow icon={CalendarDays} label={t("timestamp")}>
                <span className="tabular-nums">
                  {formatDate(getLogCreatedAt(log), datetimeFormat)}
                </span>
              </InfoRow>

              <InfoRow icon={User} label={t("user")}>
                <p className="font-semibold">{actorName || "—"}</p>
                {log.actor_username && log.actor_username !== actorName && (
                  <p className="text-muted-foreground break-all">
                    {log.actor_username}
                  </p>
                )}
                {onShowUser && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={onShowUser}
                  >
                    {t("showUser")}
                  </Button>
                )}
              </InfoRow>

              <InfoRow icon={Globe} label={t("ipAddress")}>
                <span className="tabular-nums">
                  {formatIp(log.ip_address) || t("notRecorded")}
                </span>
              </InfoRow>

              <InfoRow icon={Monitor} label={t("device")}>
                {clientText(log.user_agent) || t("notRecorded")}
                {log.user_agent && (
                  <p className="text-muted-foreground text-micro mt-0.5 break-words">
                    {log.user_agent}
                  </p>
                )}
              </InfoRow>

              {typeof requestId === "string" && requestId && (
                <InfoRow icon={Hash} label={t("requestId")}>
                  <span className="break-all">{requestId}</span>
                </InfoRow>
              )}
            </ScrollArea>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
