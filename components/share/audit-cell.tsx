import { cn } from "@/lib/utils";
import { CELL_SUB_CLASS } from "@/components/ui/data-grid/cell-text";
import { formatDate } from "@/lib/date-utils";
import type { AuditEntry } from "@/types/audit";

interface AuditCellProps {
  readonly entry: AuditEntry | undefined;
  readonly dateTimeFormat: string;
}

export function AuditCell({ entry, dateTimeFormat }: AuditCellProps) {
  if (!entry?.at) {
    return <span className="text-muted-foreground text-xs">—</span>;
  }
  return (
    // data-slot: ตัวห่อ rowClamp ของ DataGrid ใส่ line-clamp-2 ให้ลูกที่ไม่มี data-slot
    // ซึ่งเปลี่ยน display ทับ flex-col — วันที่กับชื่อจึงไหลต่อกันเป็นข้อความบรรทัดเดียว
    // แล้วตัดคำกลางเวลา ("11:24:35ศิริวรรณ") · เซลล์นี้สูงสองบรรทัดพอดีอยู่แล้ว ไม่ต้องให้ตัด
    <div data-slot="audit-cell" className="flex min-w-0 flex-col gap-0">
      <span className="text-foreground text-xs whitespace-nowrap">
        {formatDate(entry.at, dateTimeFormat)}
      </span>
      {entry.name && (
        <span className={cn(CELL_SUB_CLASS, "truncate")}>{entry.name}</span>
      )}
    </div>
  );
}
