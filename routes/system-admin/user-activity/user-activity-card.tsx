import { CalendarDays } from "lucide-react";
import { PersonAvatar } from "@/components/share/person-avatar";
import { useProfile } from "@/hooks/use-profile";
import { ClientLabel } from "../shared/client-label";
import { formatIp } from "../shared/describe-client";
import { getActorName, useActionText } from "../shared/activity-text";
import { ActivityActionLabel } from "../shared/activity-action-label";
import { formatDate } from "@/lib/date-utils";
import { getLogCreatedAt, type ActivityLog } from "@/types/activity-log";
import { ListCardRowNo } from "@/components/share/list-card";

interface UserActivityCardProps {
  log: ActivityLog;
  /** เลขลำดับแถว (`rowNumber()`) */
  readonly rowNo?: number;
  onClick?: () => void;
}

export function UserActivityCard({
  log,
  rowNo,
  onClick,
}: UserActivityCardProps) {
  const { dateFormat } = useProfile();

  const actionText = useActionText();
  const actorName = getActorName(log) || "—";

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick?.();
        }
      }}
      className="bg-card hover:border-primary/30 focus-visible:ring-ring cursor-pointer space-y-2 rounded-xl border p-3 transition-colors focus-visible:ring-2 focus-visible:outline-none"
    >
      {/* Header: action badge + timestamp */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListCardRowNo rowNo={rowNo} />
          <ActivityActionLabel
            action={log.action}
            label={actionText(log.action)}
          />
        </div>
        <div className="text-muted-foreground flex items-center gap-1">
          <CalendarDays className="size-3 shrink-0" aria-hidden="true" />
          <span className="text-micro tabular-nums">
            {formatDate(getLogCreatedAt(log), `${dateFormat} HH:mm:ss`)}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="space-y-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <PersonAvatar
            fallback="icon"
            avatarUrl={log.actor_avatar}
            className="size-3 shrink-0"
            fallbackClassName="bg-transparent text-muted-foreground"
            iconClassName="size-full"
          />
          <span className="truncate text-xs font-semibold">{actorName}</span>
          {log.actor_username && actorName !== log.actor_username && (
            <span className="text-muted-foreground text-micro truncate">
              ({log.actor_username})
            </span>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="border-muted/10 text-muted-foreground text-micro flex items-center justify-between gap-3 border-t pt-1">
        <ClientLabel userAgent={log.user_agent} />
        {log.ip_address && (
          <span className="shrink-0 tabular-nums">
            {formatIp(log.ip_address)}
          </span>
        )}
      </div>
    </div>
  );
}
