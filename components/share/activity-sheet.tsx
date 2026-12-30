import { Fragment, useState } from "react";
import { useTranslations } from "use-intl";
import {
  HistoryTimeline,
  HistoryTimelineDay,
  HistoryTimelineItem,
  type HistoryTimelineMarker,
} from "@/components/share/history-timeline";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useActivityLogByRecord } from "@/hooks/use-activity-log";
import { useProfile } from "@/hooks/use-profile";
import { formatDate, formatElapsed } from "@/lib/date-utils";
import { getLogCreatedAt, type ActivityLog } from "@/types/activity-log";
import { ActivityChanges } from "./activity-changes";
import { humanize } from "./activity-format";

/**
 * action → key หัวข้อใน namespace `history` (action นอกรายการนี้ตกไปที่ humanize)
 *
 * ครอบทั้ง action ของ CRUD และของ workflow เพราะ backend เขียนทั้งสองชุดลง
 * activity log เดียวกัน — เอกสารจริงส่วนใหญ่มีแถว workflow มากกว่าแถว CRUD
 * ถ้าไม่ครอบไว้ หัวข้อจะค้างเป็นภาษาอังกฤษจาก humanize แม้ผู้ใช้สลับเป็นไทย
 *
 * รายการนี้ตรงกับค่าที่ registry ของ micro-business บันทึกจริง
 * (`common/activity/activity-registry.ts`) ซึ่งเป็นสับเซตของ enum
 * `enum_activity_action` ฝั่ง DB — ค่าอย่าง `view` / `login` / `export` มีในเอนัม
 * แต่ไม่มี handler ไหนเขียนให้เอกสารหรือข้อมูลหลัก จึงไม่ต้องมีหัวข้อ
 */
const ACTION_TITLE_KEY: Record<string, string> = {
  create: "actionCreated",
  update: "actionUpdated",
  delete: "actionDeleted",
  save: "actionSaved",
  submit: "actionSubmitted",
  approve: "actionApproved",
  review: "actionReviewed",
  reject: "actionRejected",
  cancel: "actionCancelled",
  void: "actionVoided",
  print: "actionPrinted",
  comment: "actionCommented",
  file_delete: "actionFileDeleted",
};

/**
 * action ที่ทำลายข้อมูลหรือออกนอกทางปกติของ workflow — ย้อมจุด marker เป็นสีเตือน
 * เจตนาเดียวกับ `ALERT_ACTIONS` ของ workflow history (กวาดตาไทม์ไลน์แล้วเจอทันที
 * ว่ารายการนี้เคยถูกปฏิเสธ ยกเลิก หรือถูกลบอะไรไป) แต่คำศัพท์ไม่ตรงกัน — activity
 * log เก็บ action เป็นรูปฐาน (`delete` / `reject` / `cancel`) ส่วน
 * `workflow_history` เก็บเป็นรูปอดีต (`rejected` / `cancelled`) จึงก๊อปมาแปลงรูป
 * ไม่ได้ตรง ๆ
 *
 * `send_back` ไม่อยู่ในเซตนี้เพราะไม่มีใน enum ของคอลัมน์ `action` จึงไม่มีทาง
 * ถูกบันทึก — การตีกลับถูกเก็บใน `workflow_history` ซึ่งมีหน้าเฉพาะของมันอยู่แล้ว
 */
const ALERT_ACTIONS = new Set([
  "delete",
  "reject",
  "cancel",
  "void",
  "file_delete",
]);

function actorNameOf(log: ActivityLog): string {
  const fullName = [
    log.actor_firstname,
    log.actor_middlename,
    log.actor_lastname,
  ]
    .filter(Boolean)
    .join(" ");
  return fullName || log.actor_username || "—";
}

/**
 * ชื่อไฟล์ของ action `file_delete` — อ่านจาก `meta_data.file_name`
 * ถ้า gateway ไม่ส่ง meta_data มาให้ตกไปใช้ description (ข้อความที่ backend เขียนไว้)
 * action อื่นไม่แสดงอะไรเพิ่ม เพราะ description ของมันเผยชื่อตารางภายใน
 */
function fileNameOf(log: ActivityLog): string | null {
  if (log.action?.toLowerCase() !== "file_delete") return null;
  const name = log.meta_data?.file_name;
  if (typeof name === "string" && name.trim()) return name;
  return log.description?.trim() || null;
}

/**
 * หัวข้อของ action `other` — อ่านจาก description เพราะ `other` เป็นถุงรวมของเหตุการณ์
 * ที่ไม่มีค่าในเอนัม (เช่น PO "Marked as sent to vendor", JV "Scheduled posting failed…")
 * คำว่า "Other" เฉย ๆ ไม่บอกอะไรเลย · ต่างจาก action อื่นที่ description ถูกสร้างอัตโนมัติ
 * เป็น "update on tb_xxx (uuid)" — ทุกจุดที่เขียน `other` ฝั่ง backend เขียนประโยคเอง
 * ไม่มีชื่อตาราง (ตรวจ 2026-12-15: purchase-order.service, gl-posting.service)
 */
function otherTitleOf(log: ActivityLog): string | null {
  if (log.action?.toLowerCase() !== "other") return null;
  return log.description?.trim() || null;
}

interface ActivitySheetProps {
  readonly entityId: string | undefined;
  readonly label?: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

/**
 * Sheet แสดงประวัติกิจกรรมของรายการเดียวเป็นไทม์ไลน์ เรียงล่าสุดขึ้นก่อน
 * แตะที่แถวเพื่อกางดูว่าฟิลด์ไหนและแถวลูกใดเปลี่ยนไป (โหลด diff ตอนกางเท่านั้น
 * เพราะ snapshot ของเอกสารมีขนาดใหญ่) เปิดได้ทีละแถว
 *
 * ใช้ได้กับทุก entity ที่ backend บันทึกกิจกรรมให้ — ทั้งเอกสารธุรกรรมและข้อมูลหลัก
 * โดยไม่ต้องบอกว่าเป็นตารางไหน เพราะ `useActivityLogByRecord` ยิงด้วย entity id
 * ล้วน (UUID ไม่ซ้ำข้ามตาราง) และชื่อตารางลูกที่ใช้ตั้งหัวข้อ diff อ่านจาก
 * `entity_type` ที่มากับ response รายตัวอยู่แล้ว
 *
 * ใช้ไทม์ไลน์ชุดเดียวกับ workflow history เพราะในหน้าเอกสารผู้ใช้เปิดทั้งสอง sheet
 * จากแถบเดียวกัน — คนละภาษาภาพในหน้าเดียวอ่านสะดุด
 *
 * ปกติไม่เรียกตรง ๆ — เรียกผ่าน `openActivity()` ของ `activity-sheet-host` แทน
 * @param props - คุณสมบัติของ sheet
 * @param props.entityId - รหัสของรายการที่จะดูประวัติ
 * @param props.label - เลขที่เอกสารหรือชื่อรายการ ใช้แสดงในคำอธิบายหัว sheet
 * @param props.open - สถานะเปิด/ปิดของ sheet
 * @param props.onOpenChange - callback เมื่อสถานะเปิด/ปิดเปลี่ยน
 * @returns React element ของ activity sheet
 * @example
 * <ActivitySheet
 *   entityId={purchaseOrder?.id}
 *   label={purchaseOrder?.po_no}
 *   open={open}
 *   onOpenChange={setOpen}
 * />
 */
export function ActivitySheet({
  entityId,
  label,
  open,
  onOpenChange,
}: ActivitySheetProps) {
  const t = useTranslations("activity");
  // key หัวข้อกับข้อความช่วงเวลาเป็นคำของไทม์ไลน์ ไม่ใช่ศัพท์ของ activity
  // จึงอยู่คนละ namespace กับ `t`
  const tHistory = useTranslations("history");
  const { dateFormat } = useProfile();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // fetch ต่อเมื่อ sheet เปิด — ผู้ใช้ส่วนใหญ่ไม่เคยกดปุ่มนี้
  const { data, isLoading, isError } = useActivityLogByRecord(
    open ? entityId : undefined,
    { perpage: 50 },
  );

  // backend เรียงเก่า→ใหม่ แต่คนอ่านอยากเห็นสิ่งที่เพิ่งทำก่อน
  const logs = [...(data?.data ?? [])].reverse();

  const steps = logs.map((log, i) => {
    const action = log.action?.toLowerCase() ?? "";
    const at = getLogCreatedAt(log);
    // แถวที่อยู่ "ใต้" แถวนี้คือกิจกรรมที่เก่ากว่า — ช่องว่างระหว่างสองแถวคือ
    // เวลาที่เอกสารถูกปล่อยไว้ก่อนจะถูกแตะอีกครั้ง
    const older = logs[i + 1];
    const titleKey = ACTION_TITLE_KEY[action];
    // create คือจุดกำเนิดเอกสารเสมอ จึงชนะ current แม้จะเป็นแถวล่าสุด
    const marker: HistoryTimelineMarker =
      action === "create" ? "origin" : i === 0 ? "current" : "default";

    return {
      id: log.id,
      at,
      day: formatDate(at, dateFormat),
      // action ที่ไม่รู้จักต้องไม่ไปยืมหัวข้อของ action อื่น
      title: titleKey
        ? tHistory(titleKey)
        : (otherTitleOf(log) ?? humanize(log.action ?? "")),
      actor: actorNameOf(log),
      fileName: fileNameOf(log),
      marker,
      tone: ALERT_ACTIONS.has(action)
        ? ("alert" as const)
        : ("default" as const),
      elapsed: older
        ? formatElapsed(getLogCreatedAt(older), at, tHistory)
        : null,
    };
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full overflow-hidden sm:max-w-xl lg:max-w-2xl"
      >
        <SheetHeader className="space-y-1">
          <SheetTitle className="text-sm">{t("title")}</SheetTitle>
          <SheetDescription className="text-xs">
            {label ? `${label} · ${t("description")}` : t("description")}
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1 px-4 pb-4">
          {isLoading && (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          )}

          {isError && (
            <p className="text-destructive text-xs">{t("loadError")}</p>
          )}

          {!isLoading && !isError && steps.length === 0 && (
            <p className="text-muted-foreground text-xs">{t("empty")}</p>
          )}

          {steps.length > 0 && (
            <HistoryTimeline groupByDay>
              {steps.map((step, i) => (
                <Fragment key={step.id}>
                  {step.day && step.day !== steps[i - 1]?.day && (
                    <HistoryTimelineDay>{step.day}</HistoryTimelineDay>
                  )}
                  {/* ไม่แสดง log.description — backend สร้างเป็น
                      "update on tb_purchase_request (uuid)" ซึ่งเผยชื่อตาราง
                      ภายในและไม่ได้บอกอะไรเกินจากหัวข้อ */}
                  <HistoryTimelineItem
                    at={step.at}
                    marker={step.marker}
                    tone={step.tone}
                    title={step.title}
                    elapsed={step.elapsed}
                    open={expandedId === step.id}
                    onOpenChange={(next) =>
                      setExpandedId(next ? step.id : null)
                    }
                    // Radix ไม่ mount เนื้อหาของ CollapsibleContent ตอนหุบ
                    // ActivityChanges จึงยังไม่ยิง request จนกว่าจะกาง — snapshot
                    // ของเอกสารก้อนใหญ่ ยิงทุกแถวตอนเปิด sheet ไม่ไหว
                    // (activity-sheet.test.tsx ล็อกพฤติกรรมนี้ไว้)
                    expandable={<ActivityChanges logId={step.id} />}
                  >
                    {step.actor}
                    {step.fileName && (
                      <span className="block break-words">{step.fileName}</span>
                    )}
                  </HistoryTimelineItem>
                </Fragment>
              ))}
            </HistoryTimeline>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
