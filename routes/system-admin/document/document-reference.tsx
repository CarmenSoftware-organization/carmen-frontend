import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { cn } from "@/lib/utils";
import type { DocumentFile } from "@/types/document";
import { documentReferenceLabel } from "@/routes/system-admin/shared/document-reference-labels";
import { documentReferenceHref } from "../shared/document-reference-link";

interface DocumentReferenceProps {
  readonly doc: DocumentFile;
  readonly className?: string;
}

/**
 * "แนบมาจาก" ของไฟล์ — ชื่อโมดูล · เลขเอกสาร เป็นลิงก์ไปเอกสารต้นทางเมื่อสร้างลิงก์ได้
 * ใช้ทั้งในตาราง และแผงรายละเอียดของมุมมอง preview
 */
export function DocumentReference({ doc, className }: DocumentReferenceProps) {
  const t = useTranslations("systemAdmin.document");
  const tm = useTranslations("modules");
  const type = doc.reference_type ?? null;
  const base = cn("block max-w-64 truncate text-xs", className);

  // ตรวจ reference_type ก่อน: reference_exists เป็น null ทั้งตอนไม่มีที่มาและตอน lookup ล้มเหลว
  if (type == null) {
    return <span className={base}>{t("summary.directUpload")}</span>;
  }
  // PDF จากการพิมพ์รายงานไม่ได้แนบกับเอกสารใด — "เอกสารถูกลบ" / "ไม่ทราบที่มา" จึงไม่จริง
  if (type === "report-render-temp") {
    return <span className={base}>{tm("reportPrintout")}</span>;
  }
  if (doc.reference_exists === false) {
    return (
      <span className={cn(base, "text-muted-foreground")}>
        {t("referenceDeleted")}
      </span>
    );
  }
  const moduleLabel = documentReferenceLabel(
    type,
    tm,
    t("summary.directUpload"),
  );
  const text = doc.reference_no
    ? `${moduleLabel} · ${doc.reference_no}`
    : moduleLabel;
  // ที่ไม่พอให้ชื่อโมดูลหดก่อน — เลขเอกสารคือส่วนที่ใช้แยกแถวออกจากกัน
  const content = doc.reference_no ? (
    <span className="flex min-w-0">
      <span className="min-w-8 truncate">{moduleLabel}</span>
      <span className="shrink-0 whitespace-pre"> · </span>
      <span className="max-w-[70%] shrink-0 truncate">{doc.reference_no}</span>
    </span>
  ) : (
    moduleLabel
  );
  const href = documentReferenceHref(
    type,
    doc.reference_parent_id ?? null,
    doc.reference_id ?? null,
  );
  if (href) {
    return (
      <Link
        to={href}
        className={cn(
          base,
          "text-primary font-medium underline-offset-2 hover:underline",
        )}
        title={text}
      >
        {content}
      </Link>
    );
  }
  if (!doc.reference_id) {
    return (
      <span className={cn(base, "text-muted-foreground")}>
        {t("referenceUnknown")}
      </span>
    );
  }
  return (
    <span className={base} title={text}>
      {content}
    </span>
  );
}
