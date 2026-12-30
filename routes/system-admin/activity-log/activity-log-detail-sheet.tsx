import {
  CalendarDays,
  ChevronRight,
  ExternalLink,
  Globe,
  Hash,
  History,
  Monitor,
  User,
} from "lucide-react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { ActivityChanges } from "@/components/share/activity-changes";
import {
  HIDDEN_FIELDS,
  formatValue,
  humanize,
  relationLabel,
  rowLabelOf,
} from "@/components/share/activity-format";
import { openActivity } from "@/components/share/activity-sheet-host";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useRestoreFocus } from "@/components/ui/use-restore-focus";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import { getLogCreatedAt, type ActivityLog } from "@/types/activity-log";
import { ActivityActionLabel } from "../shared/activity-action-label";
import { useEntityLabel } from "../shared/activity-entity-label";
import { getActorName, useActionText } from "../shared/activity-text";
import { useClientText } from "../shared/client-label";
import { formatIp } from "../shared/describe-client";
import { documentReferenceHref } from "../shared/document-reference-link";
import {
  getEvidence,
  getRecordName,
  getWrittenDescription,
  type ActivityEvidence,
} from "./activity-record";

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

function hasData(data: Record<string, unknown> | null) {
  return !!data && Object.keys(data).length > 0;
}

/** ค่าภาพเดียว (สร้าง · ลบ · แก้โดยไม่มีค่าก่อนแก้) — ไม่วาดลูกศร เพราะไม่มีสองฝั่งให้เทียบ */
function SnapshotValues({
  evidence,
  entityType,
}: {
  readonly evidence: Extract<ActivityEvidence, { kind: "snapshot" }>;
  readonly entityType: string;
}) {
  const t = useTranslations("systemAdmin.activityLog");
  const { dateFormat } = useProfile();
  const { values, count, beforeMissing } = evidence;

  const entries = Object.entries(values).filter(
    ([key, value]) =>
      !HIDDEN_FIELDS.has(key) &&
      // รหัสอยู่ใน "ข้อมูลดิบ" แล้ว ส่วนคนสร้างอยู่บนหัวของ log ตอนสร้าง
      key !== "id" &&
      key !== "created_by_id" &&
      value !== null &&
      value !== "" &&
      !(typeof value === "object" && Object.keys(value).length === 0),
  );
  const isRows = (v: unknown): v is Record<string, unknown>[] =>
    Array.isArray(v) && v.every((r) => r && typeof r === "object");

  return (
    <div className="space-y-2">
      {count !== undefined ? (
        <p className="text-muted-foreground text-micro">
          {t("bulkHint", { count })}
        </p>
      ) : (
        beforeMissing && (
          <p className="text-muted-foreground text-micro">
            {t("beforeMissingHint")}
          </p>
        )
      )}
      <dl>
        {entries.map(([key, value]) => (
          <div
            key={key}
            className="text-micro grid grid-cols-[minmax(0,9rem)_1fr] gap-2 py-0.5"
          >
            <dt className="text-muted-foreground truncate" title={key}>
              {isRows(value) ? relationLabel(key, entityType) : humanize(key)}
            </dt>
            <dd className="min-w-0 font-medium break-words">
              {isRows(value)
                ? value.map((row, i) => (
                    <p key={String(row.id ?? i)}>
                      {rowLabelOf(row, String(row.id ?? `#${i + 1}`))}
                    </p>
                  ))
                : formatValue(value, dateFormat)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function RawBlock({
  label,
  data,
}: {
  readonly label: string;
  readonly data: Record<string, unknown> | null;
}) {
  if (!hasData(data)) return null;
  return (
    <div className="space-y-1">
      <p className="text-muted-foreground text-micro font-semibold">{label}</p>
      <pre
        // กล่องเลื่อนในตัวเอง ต้องโฟกัสได้ ไม่งั้นคนใช้คีย์บอร์ดเลื่อนดูไม่ได้
        tabIndex={0}
        aria-label={label}
        className="bg-muted/50 text-micro-legal focus-visible:ring-ring max-h-60 overflow-auto rounded-md border p-2 leading-relaxed focus-visible:ring-2 focus-visible:outline-none"
      >
        {JSON.stringify(data, null, 2)}
      </pre>
    </div>
  );
}

/** หน้าของเอกสารต้นทาง — แถวลูกพาไปที่หัวเอกสาร · ลบไปแล้วไม่มีหน้าให้เปิด */
function recordHref(log: ActivityLog): string | undefined {
  if (log.action === "delete") return undefined;
  const parentKey = log.entity_type.replace(/_detail$/, "_id");
  const parentId = log.entity_type.endsWith("_detail")
    ? (log.new_data?.[parentKey] ?? log.old_data?.[parentKey])
    : null;
  return documentReferenceHref(
    log.entity_type,
    typeof parentId === "string" ? parentId : null,
    log.entity_id,
  );
}

interface ActivityLogDetailSheetProps {
  log: ActivityLog | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ActivityLogDetailSheet({
  log,
  open,
  onOpenChange,
}: ActivityLogDetailSheetProps) {
  const { capture, restore } = useRestoreFocus();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className="w-full overflow-hidden sm:max-w-xl"
        onOpenAutoFocus={capture}
        onCloseAutoFocus={restore}
      >
        {log && (
          <DetailBody
            key={log.id}
            log={log}
            onClose={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function DetailBody({
  log,
  onClose,
}: {
  readonly log: ActivityLog;
  readonly onClose: () => void;
}) {
  const t = useTranslations("systemAdmin.activityLog");
  const { dateFormat } = useProfile();
  const actionText = useActionText();
  const entityLabel = useEntityLabel();
  const clientText = useClientText();

  const datetimeFormat = dateFormat.includes("HH")
    ? dateFormat
    : `${dateFormat} HH:mm:ss`;
  const actorName = getActorName(log);
  const recordName = getRecordName(log);
  const typeLabel = entityLabel(log.entity_type) || "—";
  const written = getWrittenDescription(log);
  const evidence = getEvidence(log);
  const href = recordHref(log);
  const hasHistory = !!log.entity_id && log.entity_type !== "auth";

  return (
    <>
      <SheetHeader className="space-y-1">
        <SheetTitle className="pr-8 text-sm break-words">
          {recordName || typeLabel}
        </SheetTitle>
        <SheetDescription asChild>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <ActivityActionLabel
              action={log.action}
              label={actionText(log.action)}
              className="text-xs tracking-normal"
            />
            {recordName && <span>{typeLabel}</span>}
          </div>
        </SheetDescription>
        {(href || hasHistory) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {href && (
              <Button size="sm" variant="outline" asChild>
                <Link to={href}>
                  <ExternalLink aria-hidden="true" />
                  {t("openRecord")}
                </Link>
              </Button>
            )}
            {hasHistory && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onClose();
                  openActivity(log.entity_id, recordName || typeLabel);
                }}
              >
                <History aria-hidden="true" />
                {t("fullHistory")}
              </Button>
            )}
          </div>
        )}
      </SheetHeader>

      <Separator className="mx-4" />

      <ScrollArea className="min-h-0 flex-1 px-4 pb-4">
        <div className="space-y-4">
          {written && <p className="text-xs break-words">{written}</p>}

          <section className="grid gap-x-5 sm:grid-cols-2">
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
            </InfoRow>
            <InfoRow icon={Globe} label={t("ipAddress")}>
              <span className="tabular-nums">
                {formatIp(log.ip_address) || t("notRecorded")}
              </span>
            </InfoRow>
            <InfoRow icon={Monitor} label={t("device")}>
              <span title={log.user_agent ?? undefined}>
                {clientText(log.user_agent) || t("notRecorded")}
              </span>
            </InfoRow>
          </section>

          {evidence.kind !== "none" && (
            <section className="space-y-1">
              <h3 className="text-xs font-semibold">
                {evidence.kind === "diff" ? t("changes") : t("recordedValues")}
              </h3>
              {evidence.kind === "diff" ? (
                <ActivityChanges logId={log.id} />
              ) : (
                <SnapshotValues
                  evidence={evidence}
                  entityType={log.entity_type}
                />
              )}
            </section>
          )}

          <Collapsible>
            <CollapsibleTrigger className="group focus-visible:ring-ring flex min-h-8 items-center gap-1.5 rounded-sm text-xs font-semibold focus-visible:ring-2 focus-visible:outline-none">
              <ChevronRight
                className="size-3.5 transition-transform group-data-[state=open]:rotate-90 motion-reduce:transition-none"
                aria-hidden="true"
              />
              {t("rawData")}
              <span className="text-muted-foreground font-normal">
                {t("rawHint")}
              </span>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-3 pt-1">
              {log.entity_id && (
                <InfoRow icon={Hash} label={t("entityId")}>
                  <span className="break-all">{log.entity_id}</span>
                </InfoRow>
              )}
              <RawBlock label={t("oldData")} data={log.old_data} />
              <RawBlock label={t("newData")} data={log.new_data} />
              <RawBlock label={t("metadata")} data={log.meta_data} />
            </CollapsibleContent>
          </Collapsible>
        </div>
      </ScrollArea>
    </>
  );
}
