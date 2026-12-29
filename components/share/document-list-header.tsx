import { Badge } from "@/components/ui/badge";
import { ModuleTileIcon } from "@/components/ui/module-tile";
import { MockBadge } from "@/components/ui/mock-badge";

interface DocumentListHeaderProps {
  readonly title: string;
  readonly description: string;
  readonly count?: number;
  /** หน้านี้ยังเป็นข้อมูลตัวอย่าง → แสดงป้าย MOCK ข้างชื่อ */
  readonly mock?: boolean;
}

/**
 * หัวหน้า list ของทุกโมดูล — icon ของ module + title + จำนวนรายการ + คำอธิบาย
 *
 * เป็นจุดเดียวที่คุมหน้าตาหัวหน้า list ทั้งแอป อย่า render icon/h1/badge เองในหน้าใหม่
 */
export function DocumentListHeader({
  title,
  description,
  count,
  mock = false,
}: DocumentListHeaderProps) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <ModuleTileIcon />
        {/* รับโฟกัสเมื่อแถวที่เปิด dialog ถูกลบไปแล้ว — ดู AlertDialogContent */}
        <h1
          tabIndex={-1}
          data-focus-fallback
          className="text-lg font-semibold tracking-tight outline-none"
        >
          {title}
        </h1>
        {mock && <MockBadge />}
        {count !== undefined && count > 0 && (
          <Badge variant="secondary" size="sm" className="tabular-nums">
            {count.toLocaleString()}
          </Badge>
        )}
      </div>
      <p className="text-muted-foreground text-xs">{description}</p>
    </div>
  );
}
