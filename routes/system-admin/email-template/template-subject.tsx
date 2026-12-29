import { useTranslations } from "use-intl";
import { EMAIL_PLACEHOLDERS } from "@/lib/email-template";
import { cn } from "@/lib/utils";
import type { EmailDocType } from "@/types/email-template";

interface TemplateSubjectProps {
  readonly subject: string;
  readonly docType: EmailDocType;
}

/**
 * หัวเรื่องที่แยกตัวแปร `{{po_no}}` เป็นชิป — กวาดตาแล้วรู้ว่าส่วนไหนเปลี่ยนตามเอกสาร
 *
 * ตัวแปรที่เอกสารชนิดนั้นไม่มี (เช่นเปลี่ยนชนิดเอกสารแล้วลืมแก้หัวเรื่อง) เป็นสีเตือน เพราะ
 * `fillTemplate` ไม่แทนค่าให้ ผู้ขายจะได้ `{{…}}` ดิบ ๆ ในหัวเรื่อง
 */
export function TemplateSubject({ subject, docType }: TemplateSubjectProps) {
  const t = useTranslations("systemAdmin.emailTemplate");
  const known = EMAIL_PLACEHOLDERS[docType];
  return subject.split(/(\{\{\w+\}\})/).map((part, i) => {
    const key = /^\{\{(\w+)\}\}$/.exec(part)?.[1];
    if (!key) return part;
    const unknown = !known.includes(key);
    return (
      <span
        key={i}
        title={unknown ? t("unknownVariable") : undefined}
        className={cn(
          "rounded border px-1 font-mono",
          unknown
            ? "border-warning text-warning-ink"
            : "bg-muted text-muted-foreground",
        )}
      >
        {key}
        {unknown && <span className="sr-only"> ({t("unknownVariable")})</span>}
      </span>
    );
  });
}
