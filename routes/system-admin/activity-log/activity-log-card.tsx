import { CalendarDays, FileText, Globe } from "lucide-react";
import { PersonAvatar } from "@/components/share/person-avatar";
import { useProfile } from "@/hooks/use-profile";
import { cn } from "@/lib/utils";
import { ActivityActionLabel } from "../shared/activity-action-label";
import { useEntityLabel } from "../shared/activity-entity-label";
import { getActorName, useActionText } from "../shared/activity-text";
import { formatIp } from "../shared/describe-client";
import { getRecordName } from "./activity-record";
import { useChangeSummary } from "./use-activity-text";
import { formatDate } from "@/lib/date-utils";
import { getLogCreatedAt, type ActivityLog } from "@/types/activity-log";
import { ListCardRowNo } from "@/components/share/list-card";

interface ActivityLogCardProps {
  log: ActivityLog;
  /** เลขลำดับแถว (`rowNumber()`) */
  readonly rowNo?: number;
  onClick?: () => void;
}

export function ActivityLogCard({ log, rowNo, onClick }: ActivityLogCardProps) {
  const { dateFormat } = useProfile();

  const actionText = useActionText();
  const entityLabel = useEntityLabel();
  const summary = useChangeSummary()(log);
  const actorName = getActorName(log) || "—";
  const recordName = getRecordName(log);
  const ip = formatIp(log.ip_address);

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
            {formatDate(getLogCreatedAt(log), `${dateFormat} HH:mm`)}
          </span>
        </div>
      </div>

      {/* Body: key info */}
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

        <div className="flex min-w-0 items-center gap-1.5">
          <FileText
            className="text-muted-foreground size-3 shrink-0"
            aria-hidden="true"
          />
          <span className="truncate text-xs">
            {[entityLabel(log.entity_type), recordName]
              .filter(Boolean)
              .join(" · ") || "—"}
          </span>
        </div>

        {summary.text && (
          <p
            className={cn(
              "text-micro line-clamp-2 pl-[1.125rem]",
              summary.muted && "text-muted-foreground",
            )}
          >
            {summary.text}
          </p>
        )}
      </div>

      {/* Footer: IP */}
      {ip && (
        <div className="flex items-center gap-1.5 border-t pt-1">
          <Globe
            className="text-muted-foreground size-3 shrink-0"
            aria-hidden="true"
          />
          <span className="text-muted-foreground text-micro">{ip}</span>
        </div>
      )}
    </div>
  );
}
