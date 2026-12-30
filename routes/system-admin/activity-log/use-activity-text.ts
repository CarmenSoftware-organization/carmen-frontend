import { useTranslations } from "use-intl";
import type { ActivityLog } from "@/types/activity-log";
import {
  getChangedFields,
  getEvidence,
  getWrittenDescription,
  type ChangedField,
} from "./activity-record";

const MAX_FIELDS = 3;

/**
 * สรุปหนึ่งบรรทัดว่าอะไรเปลี่ยน ใช้ร่วมกันทั้งตาราง การ์ด และไฟล์ export
 * `muted` = ข้อความบอกว่าไม่มีข้อมูล ไม่ใช่ตัวข้อมูล
 */
export function useChangeSummary() {
  const t = useTranslations("systemAdmin.activityLog");

  const fieldText = ({ label, values, lines }: ChangedField): string => {
    if (values) return `${label}: ${values.old} → ${values.new}`;
    if (!lines) return label;
    // "Detail" คือตารางบรรทัดหลักของเอกสาร เรียกว่าบรรทัดตรง ๆ อ่านง่ายกว่า
    return label === "Detail"
      ? t("lineCount", { count: lines })
      : `${label} (${lines})`;
  };

  return (
    log: ActivityLog,
    maxFields = MAX_FIELDS,
  ): { text: string; muted: boolean } => {
    const written = getWrittenDescription(log);
    if (written) return { text: written, muted: false };

    const evidence = getEvidence(log);
    if (evidence.kind === "none") return { text: "", muted: true };

    const rows =
      evidence.kind === "snapshot" && evidence.count !== undefined
        ? t("rowCount", { count: evidence.count })
        : "";
    const isBulk = rows !== "";
    // สร้าง/ลบ: ทุกฟิลด์คือของใหม่หรือของที่หายไป ไล่ชื่อฟิลด์ไม่ได้บอกอะไร
    if (evidence.kind === "snapshot" && !evidence.beforeMissing)
      return { text: rows, muted: false };
    // มีแต่ค่าหลังแก้ทั้งแถว บอกไม่ได้ว่าฟิลด์ไหนเปลี่ยน
    if (evidence.kind === "snapshot" && !isBulk)
      return { text: t("beforeMissing"), muted: true };

    const fields = getChangedFields(log);
    if (fields.length === 0)
      return { text: rows || t("noChange"), muted: !rows };
    const more = fields.length - maxFields;
    const names =
      fields.slice(0, maxFields).map(fieldText).join(", ") +
      (more > 0 ? ` ${t("moreFields", { count: more })}` : "");
    return { text: [names, rows].filter(Boolean).join(" · "), muted: false };
  };
}
