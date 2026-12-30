import { useMemo } from "react";
import { Trash2, User, Users } from "lucide-react";
import { useTranslations } from "use-intl";
import { statusMeta } from "@/components/dashboard-widget/status-meta";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { FieldSelect } from "@/components/ui/field";
import { SelectContent, SelectItem } from "@/components/ui/select";
import { useDashboardDatasetPreview } from "@/hooks/use-dashboard-dataset";
import { useInViewport } from "@/hooks/use-in-viewport";
import { cn } from "@/lib/utils";
import { groupDocLabel, TIME_RANGE_OPTIONS } from "./status-group";

function byStatusDatasetId(countDatasetId: string): string {
  return countDatasetId.replace(/-count$/, "-by-status");
}

/**
 * หนึ่งสถานะในแถบ — จุดสี + ป้ายสีกลาง (ภาษาเดียวกับ `StatusChip` ทั้งแอป) เหนือตัวเลข
 * ศูนย์จางลง ให้สถานะที่มีเอกสารเด่นขึ้นมาเอง · `value` null = โหลดไม่สำเร็จ (ไม่ใช่ศูนย์)
 */
function StatusStep({
  status,
  value,
  loading,
}: {
  readonly status: string;
  readonly value: number | null;
  readonly loading?: boolean;
}) {
  const t = useTranslations("status");
  const label = t.has(status) ? t(status) : status;

  return (
    <li className="min-w-0 border-l pl-4">
      <div className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full"
          style={{ backgroundColor: `var(${statusMeta(status).cssVar})` }}
        />
        <span className="text-muted-foreground truncate text-xs">
          <span className="inline-block lowercase first-letter:uppercase">
            {label}
          </span>
        </span>
      </div>
      {loading ? (
        <div className="bg-muted mt-1 h-8 w-12 animate-pulse rounded" />
      ) : (
        <div
          className={cn(
            "text-3xl leading-tight font-bold tabular-nums",
            value ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {value === null ? "—" : value.toLocaleString()}
        </div>
      )}
    </li>
  );
}

/**
 * Group widget — tile แม่มี header (title h3 + dropdown ช่วงเวลามุมขวา) + แถบสถานะ
 * แถบเดียวคั่นด้วยเส้น เรียงตามเส้นทางเอกสาร (ไม่ใช่การ์ดซ้อนในการ์ด).
 *
 * ยิง **1 call** ที่ tile แม่ผ่าน dataset `by-status` (GROUP BY status → ทุกสถานะ
 * ในครั้งเดียว) แล้วแจกค่าให้ลูก — ไม่ loop ยิงทีละสถานะ. reuse ได้ทุก doc type
 * ผ่าน datasetId (`document.{pr,po,sr,grn}-count`) + statuses.
 */
export function StatusGroupCard({
  title: storedTitle,
  datasetId,
  statuses,
  timeRange = "@today",
  ownerVisibility = "@everyone",
  onDelete,
  onTimeRangeChange,
}: {
  readonly title: string;
  readonly datasetId: string;
  readonly statuses: readonly string[];
  readonly timeRange?: string;
  readonly ownerVisibility?: string;
  readonly onDelete?: () => void;
  readonly onTimeRangeChange?: (value: string) => void;
}) {
  const t = useTranslations("dashboard.savedWidget");
  const tRange = useTranslations("dashboard.savedWidget.timeRange");
  const rangeLabelFor = (tok: string) => {
    const k = tok.replace(/^@/, "");
    return tRange.has(k) ? tRange(k) : tok;
  };
  const doc = groupDocLabel(datasetId);
  const title = doc ? t("groupTitle", { doc }) : storedTitle;
  const isMine = ownerVisibility === "@current_user";

  const params = useMemo(
    () => ({ time_range: timeRange, owner_visibility: ownerVisibility }),
    [timeRange, ownerVisibility],
  );
  // ใบแรกอยู่เหนือ fold เสมอ แต่ใบที่ 3-4 ไม่ — GROUP BY ต่อใบไม่ถูก จึงยิงตอน
  // เลื่อนถึงเหมือนการ์ดในกริด (`LazyWidget`)
  const { ref, inView } = useInViewport<HTMLDivElement>();
  const { data: detail, isError } = useDashboardDatasetPreview(
    byStatusDatasetId(datasetId),
    params,
    inView,
  );

  // categorical [{label:status, value:count}] → map status → count (สถานะที่ไม่มี
  // แถวในช่วงนั้นจะไม่อยู่ใน response → default 0)
  const counts = useMemo(() => {
    const rows = (detail?.data ?? []) as ReadonlyArray<{
      label: string;
      value: number;
    }>;
    return new Map(rows.map((r) => [r.label, r.value]));
  }, [detail]);

  return (
    <Card ref={ref} className="group/gcard relative gap-3 py-4">
      {onDelete && (
        <div className="absolute top-1 right-1 z-10 opacity-0 transition-opacity group-hover/gcard:opacity-100 focus-within:opacity-100">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onDelete}
            aria-label={t("deleteAria", { title })}
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      )}
      <CardHeader className="px-4 pb-0">
        {/* pr-6 = เว้นที่ให้ปุ่มลบมุมขวาบน ไม่ให้ date ทับ
            min-w-0 = แถวนี้เป็น grid item ของ CardHeader — ถ้าไม่มี ชื่อที่ truncate (nowrap) จะดันคอลัมน์
            ให้กว้างเท่าชื่อเต็ม แล้วตัวเลือกช่วงเวลาหลุดขอบการ์ดบนจอแคบ (390px) */}
        <div className="flex min-w-0 items-center justify-between gap-2 pr-6">
          <h3 className="text-foreground truncate text-base leading-tight font-semibold">
            {title}
          </h3>
          <div className="flex shrink-0 items-center gap-2">
            {/* visibility badge — ทั้งหมด / ของฉัน (child counts ก็กรองตามนี้) */}
            <span className="text-muted-foreground inline-flex items-center gap-1 text-xs font-medium">
              {isMine ? (
                <User className="size-3.5" aria-hidden="true" />
              ) : (
                <Users className="size-3.5" aria-hidden="true" />
              )}
              {isMine ? t("visMine") : t("visAll")}
            </span>
            {onTimeRangeChange ? (
              <FieldSelect
                value={timeRange}
                onValueChange={onTimeRangeChange}
                size="sm"
                className="w-auto gap-1"
              >
                <SelectContent align="end">
                  {TIME_RANGE_OPTIONS.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {rangeLabelFor(opt)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </FieldSelect>
            ) : (
              <span className="text-muted-foreground bg-muted inline-flex items-center rounded-md px-2 py-0.5 text-sm font-medium">
                {rangeLabelFor(timeRange)}
              </span>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-4">
        {isError && !detail && (
          <p role="alert" className="text-muted-foreground mb-2 text-xs">
            {t("dataErrorDescription")}
          </p>
        )}
        {/* การ์ดแคบพับเป็นหลายแถวแทนการเลื่อนข้าง (สถานะท้าย ๆ เคยตกขอบโดยไม่มีอะไรบอก)
            -ml-4 + overflow-hidden = ตัดเส้นคั่นของช่องแรกทุกแถวทิ้ง ไม่ว่าจะพับกี่แถว */}
        <div className="overflow-hidden">
          <ol className="-ml-4 grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-y-3">
            {statuses.map((s) => (
              <StatusStep
                key={s}
                status={s}
                value={detail ? (counts.get(s) ?? 0) : null}
                // ยังไม่เข้า viewport = ยังไม่ยิง — pulse ต่อไป (isLoading ของ query
                // ที่ disabled เป็น false)
                loading={!isError && !detail}
              />
            ))}
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}
