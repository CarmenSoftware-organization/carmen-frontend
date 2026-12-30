import { useTranslations } from "use-intl";
import { ListCard, ListCardRow } from "@/components/share/list-card";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import { formatFileSize } from "@/lib/format-file-size";
import type { DocumentFile } from "@/types/document";
import { getFileTypeInfo } from "./document-file-type";
import { DocumentReference } from "./document-reference";

interface DocumentCardProps {
  readonly item: DocumentFile;
  /** เลขลำดับแถว (`rowNumber()`) */
  readonly rowNo?: number;
  readonly onOpen: (item: DocumentFile) => void;
  /** ไม่ส่ง = ไม่มีสิทธิ์ลบ */
  readonly onDelete?: (item: DocumentFile) => void;
}

/** การ์ดไฟล์บนมือถือ — ข้อมูลและสิ่งที่ทำได้เท่ากับแถวในตาราง */
export default function DocumentCard({
  item,
  rowNo,
  onOpen,
  onDelete,
}: DocumentCardProps) {
  const t = useTranslations("systemAdmin.document");
  const tfl = useTranslations("field");
  const tc = useTranslations("common");
  const { dateFormat } = useProfile();
  const { icon: Icon, labelKey, className } = getFileTypeInfo(item.contentType);
  const at = item.audit?.created?.at ?? item.lastModified;

  return (
    <ListCard
      title={item.originalName}
      rowNo={rowNo}
      onOpen={() => onOpen(item)}
      onDelete={onDelete ? () => onDelete(item) : undefined}
      deleteLabel={`${tc("delete")}: ${item.originalName}`}
      deleteDisabledTitle={item.delete_blocked ? t("deleteBlocked") : undefined}
    >
      <ListCardRow label={tfl("type")}>
        <span className="inline-flex items-center gap-1.5">
          <Icon className={`size-3.5 shrink-0 ${className}`} aria-hidden />
          {t(labelKey)} · {formatFileSize(item.size)}
        </span>
      </ListCardRow>
      <ListCardRow label={t("attachedFrom")}>
        <DocumentReference doc={item} className="max-w-full" />
      </ListCardRow>
      <ListCardRow label={t("uploadedBy")}>
        {item.audit?.created?.name || "—"}
      </ListCardRow>
      <ListCardRow label={t("uploadedAt")}>
        <span className="tabular-nums">
          {at ? formatDate(at, dateFormat) : "—"}
        </span>
      </ListCardRow>
    </ListCard>
  );
}
