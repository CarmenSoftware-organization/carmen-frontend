import { useState } from "react";
import {
  FileText,
  Pencil,
  Plus,
  Star,
  Tags,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import { ListPageShell } from "@/components/share/list-page-shell";
import { DocumentListActions } from "@/components/share/document-list-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusDotBadge } from "@/components/ui/status-dot-badge";
import { useEmailTemplates } from "@/hooks/use-email-templates";
import { htmlToPlainText } from "@/lib/email-template";
import {
  EMAIL_DOC_TYPES,
  type EmailDocType,
  type EmailTemplate,
} from "@/types/email-template";
import { EmailTemplateDialog } from "./email-template-dialog";
import { TemplateSubject } from "./template-subject";
import { useWriteGate } from "../shared/use-write-gate";

const DOC_TYPE_ICON: Record<EmailDocType, LucideIcon> = {
  po: FileText,
  rfp: Tags,
};

/**
 * กลุ่มตามชนิดเอกสารเรียงเป็นคอลัมน์เมื่อกว้างพอ (skill carmen-blue-ui-design · lists.md) —
 * จอแคบเรียงลง · ขั้นต่ำ 36rem ให้แถวยังโชว์หัวเรื่อง สถานะ และปุ่มครบ
 */
const GROUP_GRID =
  "grid grid-cols-[repeat(auto-fit,minmax(min(100%,36rem),1fr))] items-start gap-5";

/**
 * หน้าตั้งค่าข้อความอีเมลของหน่วยธุรกิจ — สร้าง/แก้/ลบ และตั้งค่าเริ่มต้นต่อชนิดเอกสาร
 *
 * เก็บรวมเป็นอาเรย์เดียวใน app-config key `email_templates` (ไม่มี list endpoint
 * ไม่มี pagination)
 *
 * ค่าเริ่มต้นแยกต่อชนิดเอกสาร — หน้าจึงแบ่งกลุ่มตามเอกสาร ไม่งั้นเห็นป้าย "ค่าเริ่มต้น" หลายอัน
 * ในตารางเดียวแล้วไม่รู้ว่าเป็นของเอกสารไหน
 */
export default function EmailTemplateComponent() {
  const t = useTranslations("systemAdmin.emailTemplate");
  const tc = useTranslations("common");
  const tt = useTranslations("toast");

  const { value, isLoading, isError, save, isSaving } = useEmailTemplates();
  const { templates, defaults } = value;

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EmailTemplate | null>(null);
  /** ชนิดเอกสารตั้งต้นของข้อความใหม่ — กด "เพิ่ม" จากกลุ่มไหน ฟอร์มเลือกชนิดนั้นให้ */
  const [newDocType, setNewDocType] = useState<EmailDocType>();
  const [deleteTarget, setDeleteTarget] = useState<EmailTemplate | null>(null);
  // ทุกการเขียนของหน้านี้คือ PUT/POST ที่ `config/app-config` ซึ่ง gateway ตรวจ
  // `configuration.app_config.update` — ไม่ใช่ `system_admin.config_email.update` ที่ไม่มี endpoint ไหนตรวจ
  const gate = useWriteGate("configuration.app_config");
  const writeDenied = !gate.allowed("update");
  const guarded = (fn: () => void) => () => {
    if (gate.pass("update")) fn();
  };

  const openAdd = (docType?: EmailDocType) => {
    setEditing(null);
    setNewDocType(docType);
    setDialogOpen(true);
  };

  const handleSave = (template: EmailTemplate) => {
    const isEdit = templates.some((x) => x.id === template.id);
    // ส่งทั้งชุดเสมอ — save เขียนทับ value ทั้งก้อน ไม่ใช่ partial update
    const nextTemplates = isEdit
      ? templates.map((x) => (x.id === template.id ? template : x))
      : [...templates, template];

    // ตัวแรกของชนิดเอกสารนั้น → เป็นค่าเริ่มต้นให้อัตโนมัติ
    const sameType = nextTemplates.filter(
      (x) => x.doc_type === template.doc_type,
    );
    const nextDefaults = { ...defaults };
    if (!defaults[template.doc_type] && sameType.length >= 1) {
      nextDefaults[template.doc_type] = sameType[0].id;
    }

    save(
      { defaults: nextDefaults, templates: nextTemplates },
      {
        onSuccess: () => {
          toast.success(
            isEdit
              ? tt("updateSuccess", { entity: t("entity") })
              : tt("createSuccess", { entity: t("entity") }),
          );
          setDialogOpen(false);
        },
      },
    );
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const nextTemplates = templates.filter((x) => x.id !== deleteTarget.id);
    const nextDefaults = { ...defaults };
    if (defaults[deleteTarget.doc_type] === deleteTarget.id) {
      // ตัวที่เป็นค่าเริ่มต้นถูกลบ → เลื่อนให้ตัวที่เหลือของชนิดเดียวกันตัวแรก
      // (ไม่มีเหลือ = ไม่มีค่าเริ่มต้น dialog ส่งเอกสารจะให้เลือกเอง)
      nextDefaults[deleteTarget.doc_type] =
        nextTemplates.find((x) => x.doc_type === deleteTarget.doc_type)?.id ??
        null;
    }

    save(
      { defaults: nextDefaults, templates: nextTemplates },
      {
        onSuccess: () => {
          toast.success(tt("deleteSuccess", { entity: t("entity") }));
          setDeleteTarget(null);
        },
      },
    );
  };

  const handleSetDefault = (template: EmailTemplate) => {
    save(
      {
        defaults: { ...defaults, [template.doc_type]: template.id },
        templates,
      },
      {
        onSuccess: () =>
          toast.success(t("setDefaultSuccess", { name: template.name })),
      },
    );
  };

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      actions={
        !isError && !isLoading ? (
          <DocumentListActions
            onAdd={guarded(() => openAdd())}
            addDisabled={writeDenied}
            addLabel={t("add")}
            hideExportPrint
          />
        ) : undefined
      }
    >
      {isError && <ErrorState message={t("loadError")} />}

      {!isError && isLoading && (
        <div role="status" aria-busy="true" className={GROUP_GRID}>
          <span className="sr-only">{tc("loading")}</span>
          {EMAIL_DOC_TYPES.map((docType) => (
            <div key={docType} className="space-y-2">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
          ))}
        </div>
      )}

      {!isError && !isLoading && (
        <div className={GROUP_GRID}>
          {EMAIL_DOC_TYPES.map((docType) => {
            const Icon = DOC_TYPE_ICON[docType];
            const headingId = `email-template-${docType}`;
            const defaultId = defaults[docType];
            // ค่าเริ่มต้นอยู่บนสุด ที่เหลือคงลำดับเดิม
            const group = templates
              .filter((x) => x.doc_type === docType)
              .sort(
                (x, y) =>
                  Number(y.id === defaultId) - Number(x.id === defaultId),
              );
            return (
              <section key={docType} aria-labelledby={headingId}>
                <div className="mb-2 flex items-center gap-2">
                  <span className="bg-muted text-muted-foreground flex size-6 items-center justify-center rounded-md">
                    <Icon className="size-3.5" aria-hidden="true" />
                  </span>
                  <h2 id={headingId} className="text-sm font-semibold">
                    {t(`docType.${docType}`)}
                  </h2>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {group.length}
                  </span>
                </div>
                {group.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-4">
                    <p className="text-muted-foreground min-w-0 flex-1 basis-56 text-xs">
                      {t("empty")}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={guarded(() => openAdd(docType))}
                      aria-label={`${t("add")}: ${t(`docType.${docType}`)}`}
                      {...gate.fade("update")}
                    >
                      <Plus aria-hidden="true" />
                      {t("add")}
                    </Button>
                  </div>
                ) : (
                  <div className="@container">
                    {/* subgrid: สถานะกับปุ่มตรงแนวกันทุกแถว ทั้งที่แถวค่าเริ่มต้นมีปุ่มน้อยกว่า */}
                    <ul
                      aria-labelledby={headingId}
                      className="bg-card grid divide-y rounded-xl border @2xl:grid-cols-[minmax(0,1fr)_auto_auto]"
                    >
                      {group.map((template) => {
                        const isDefault = template.id === defaultId;
                        // ชื่อปุ่มบอกข้อความด้วย — ไม่งั้น screen reader ได้ยิน "Edit" ซ้ำทุกแถว
                        const labelFor = (action: string) =>
                          `${action}: ${template.name}`;
                        const cc = template.default_cc?.join(", ");
                        return (
                          <li
                            key={template.id}
                            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 text-xs @2xl:col-span-full @2xl:grid @2xl:grid-cols-subgrid"
                          >
                            <div className="w-full min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h3 className="font-medium">{template.name}</h3>
                                {isDefault && (
                                  <Badge variant="success-light" size="xs">
                                    {t("defaultBadge")}
                                  </Badge>
                                )}
                              </div>
                              <p className="line-clamp-2 break-words">
                                <TemplateSubject
                                  docType={docType}
                                  subject={
                                    template.subject_template ||
                                    htmlToPlainText(template.body_template)
                                  }
                                />
                              </p>
                              {cc && (
                                <p
                                  className="text-muted-foreground truncate"
                                  title={cc}
                                >
                                  {t("dialog.defaultCc")}: {cc}
                                </p>
                              )}
                              {template.note && (
                                <p
                                  className="text-muted-foreground truncate"
                                  title={template.note}
                                >
                                  {template.note}
                                </p>
                              )}
                            </div>
                            <StatusDotBadge
                              tone={template.enabled ? "success" : "neutral"}
                            >
                              {template.enabled
                                ? t("statusEnabled")
                                : t("statusDisabled")}
                            </StatusDotBadge>
                            <div className="flex items-center justify-end gap-1">
                              {!isDefault && (
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={guarded(() =>
                                    handleSetDefault(template),
                                  )}
                                  disabled={isSaving}
                                  aria-label={labelFor(t("setDefault"))}
                                  {...gate.fade("update")}
                                >
                                  <Star className="size-3" aria-hidden="true" />
                                  {t("setDefault")}
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={guarded(() => {
                                  setEditing(template);
                                  setDialogOpen(true);
                                })}
                                aria-label={labelFor(tc("edit"))}
                                {...gate.fade("update")}
                              >
                                <Pencil
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={guarded(() =>
                                  setDeleteTarget(template),
                                )}
                                aria-label={labelFor(tc("delete"))}
                                {...gate.fade("update")}
                              >
                                <Trash2
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <EmailTemplateDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        template={editing}
        docType={newDocType}
        onSave={handleSave}
        isSaving={isSaving}
      />

      <DeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && !isSaving && setDeleteTarget(null)}
        title={t("deleteTitle")}
        description={t("deleteConfirm", { name: deleteTarget?.name ?? "" })}
        isPending={isSaving}
        onConfirm={handleDelete}
      />
    </ListPageShell>
  );
}
