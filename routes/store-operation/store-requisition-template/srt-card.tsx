import { useTranslations } from "use-intl";
import {
  ListCard,
  ListCardAuditRows,
  ListCardRow,
  ListCardActiveRow,
} from "@/components/share/list-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import type { StoreRequisitionTemplate } from "@/types/store-requisition";

interface SrtCardProps {
  /** เลขลำดับแถว (`rowNumber()`) → `ListCard rowNo` */
  readonly rowNo?: number;
  readonly item: StoreRequisitionTemplate;
  readonly onEdit: (item: StoreRequisitionTemplate) => void;
  readonly onDelete: (item: StoreRequisitionTemplate) => void;
  /**
   * การ์ดกระชับสำหรับมือถือ (ทรงเดียวกับการ์ดแม่แบบ PR) — ชื่อ + ชิป Active บนหัว แล้วเป็น
   * บรรทัดสรุปไม่มี label: ต้นทาง → ปลายทาง · คำอธิบาย / ผู้สร้าง + วันที่แก้ล่าสุด
   */
  readonly compact?: boolean;
}

export default function SrtCard({
  item,
  onEdit,
  onDelete,
  compact = false,
  rowNo,
}: SrtCardProps) {
  const tfl = useTranslations("field");
  const { dateFormat } = useProfile();
  const route =
    item.from_location_name || item.to_location_name
      ? `${item.from_location_name ?? "—"} → ${item.to_location_name ?? "—"}`
      : null;

  if (compact) {
    const summary = [route, item.description].filter(Boolean).join(" · ");
    const by = item.audit?.created?.name;
    const at = item.audit?.updated?.at ?? item.audit?.created?.at;
    return (
      <ListCard
        rowNo={rowNo}
        title={item.name || "..."}
        badge={<StatusBadge active={item.is_active} className="shrink-0" />}
        onOpen={() => onEdit(item)}
        onDelete={() => onDelete(item)}
      >
        {summary && (
          <div className="text-muted-foreground truncate" title={summary}>
            {summary}
          </div>
        )}
        {(by || at) && (
          <div className="flex min-w-0 items-baseline justify-between gap-3">
            <span className="truncate font-medium" title={by ?? undefined}>
              {by}
            </span>
            {at && (
              <span
                className="text-muted-foreground shrink-0 tabular-nums"
                title={tfl("updated")}
              >
                {formatDate(at, dateFormat)}
              </span>
            )}
          </div>
        )}
      </ListCard>
    );
  }

  return (
    <ListCard
      rowNo={rowNo}
      title={item.name || "..."}
      onOpen={() => onEdit(item)}
      onDelete={() => onDelete(item)}
    >
      <ListCardActiveRow active={item.is_active} />
      {item.workflow_name && (
        <ListCardRow label={tfl("workflow")}>{item.workflow_name}</ListCardRow>
      )}
      {item.from_location_name && (
        <ListCardRow label={tfl("fromLocation")}>
          {item.from_location_name}
        </ListCardRow>
      )}
      {item.to_location_name && (
        <ListCardRow label={tfl("toLocation")}>
          {item.to_location_name}
        </ListCardRow>
      )}
      {item.description && (
        <ListCardRow label={tfl("description")}>{item.description}</ListCardRow>
      )}
      <ListCardAuditRows audit={item.audit} />
    </ListCard>
  );
}
