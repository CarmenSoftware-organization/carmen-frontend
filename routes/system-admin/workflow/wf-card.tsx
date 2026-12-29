import { Clock, Lock } from "lucide-react";
import { useLocale } from "use-intl";

import { StatusBadge } from "@/components/ui/status-badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardAction,
  CardContent,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { WorkflowDto } from "@/types/workflows";
import { formatRelativeTime } from "@/lib/relative-time";
import { cn } from "@/lib/utils";
import WfFlowStrip from "./wf-flow-strip";
import WfScopeLine from "./wf-scope-line";
import WfRowActions from "./wf-row-actions";
import { ListCardRowNo } from "@/components/share/list-card";

interface WfCardProps {
  readonly item: WorkflowDto;
  /** เลขลำดับแถว (`rowNumber()`) */
  readonly rowNo?: number;
  readonly onEdit: (item: WorkflowDto) => void;
  readonly onToggleActive?: (item: WorkflowDto) => void;
  readonly onDuplicate?: (item: WorkflowDto) => void;
  readonly onDelete?: (item: WorkflowDto) => void;
  readonly isPending?: boolean;
}

export default function WfCard({
  item,
  rowNo,
  onEdit,
  onToggleActive,
  onDuplicate,
  onDelete,
  isPending,
}: WfCardProps) {
  const locale = useLocale();
  const updated = item.audit?.updated;
  const updatedRelative = updated?.at
    ? formatRelativeTime(updated.at, locale)
    : null;
  const inactive = !item.is_active;

  return (
    <Card
      className={cn(
        "hover:border-primary/30 has-[[data-card-open]:focus-visible]:ring-ring relative gap-0 py-0 transition-colors has-[[data-card-open]:focus-visible]:ring-2",
        // ถอยด้วยพื้นกับเส้นประ ไม่ลดความทึบ — ตัวอักษรจะตก AA
        inactive && "bg-muted/30 border-dashed",
      )}
    >
      <CardHeader className="p-4">
        <div className="flex items-start gap-2">
          <ListCardRowNo rowNo={rowNo} />
          <div className="min-w-0 flex-1">
            <CardTitle
              className={cn(
                "flex items-center gap-1.5 truncate text-sm",
                inactive && "text-muted-foreground",
              )}
            >
              {inactive && (
                <Lock
                  className="text-muted-foreground size-3 shrink-0"
                  aria-hidden="true"
                />
              )}
              {/* ปุ่มจริงอยู่ที่ชื่อแล้วขยายเต็มการ์ด — ทั้งใบเป็นปุ่มไม่ได้เพราะมีเมนู ⋯ อยู่ข้างใน */}
              <button
                type="button"
                data-card-open
                onClick={() => onEdit(item)}
                className={cn(
                  "cursor-pointer truncate text-left outline-none after:absolute after:inset-0",
                  inactive && "decoration-muted-foreground/40 line-through",
                )}
              >
                {item.name || "..."}
              </button>
            </CardTitle>
          </div>
        </div>
        <CardAction>
          <div className="relative z-10 flex items-center gap-1">
            <StatusBadge active={item.is_active} />
            {onToggleActive && onDuplicate && onDelete && (
              <WfRowActions
                workflow={item}
                onToggleActive={onToggleActive}
                onDuplicate={onDuplicate}
                onDelete={onDelete}
                isPending={isPending}
              />
            )}
          </div>
        </CardAction>
      </CardHeader>
      <Separator />
      <CardContent className="space-y-1.5 p-4 text-xs">
        <WfFlowStrip workflow={item} />
        <WfScopeLine workflow={item} className="block" />
        {updatedRelative && (
          <div className="text-muted-foreground flex items-center gap-1 text-xs">
            <Clock className="size-2.5" aria-hidden="true" />
            <span>{updatedRelative}</span>
            {updated?.name && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{updated.name}</span>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
