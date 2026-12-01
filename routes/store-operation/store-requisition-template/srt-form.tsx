import { useEffect, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router";
import { useListReturn } from "@/hooks/use-list-return";
import { useTranslations } from "use-intl";
import { scrollToFirstInvalidField } from "@/lib/form-helpers";
import { FormToolbar } from "@/components/share/form-toolbar";
import { FormPageShell } from "@/components/share/form-page-shell";
import { StatusBadge } from "@/components/ui/status-badge";
import { DocAuditButton } from "@/components/share/doc-audit-line";
import { DOC_HEADER_CARD } from "@/components/loader/doc-page-skeleton";
import { toast } from "sonner";
import { useCreateSrt, useUpdateSrt, useDeleteSrt } from "./use-srt";
import type { StoreRequisitionTemplate } from "@/types/store-requisition";
import type { FormMode } from "@/types/form";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { DiscardDialog } from "@/components/ui/discard-dialog";
import { useDiscardConfirm } from "@/hooks/use-discard-confirm";
import { useNavigationGuard } from "@/hooks/use-navigation-guard";
import { SrtGeneralFields } from "./srt-general-fields";
import { SrtItemFields } from "./srt-item-fields";
import {
  buildSrtPayload,
  createSrtSchema,
  getDefaultValues,
  type SrtFormValues,
} from "./srt-form-schema";

const SRT_LIST_PATH = "/store-operation/store-requisition-template";

interface SrtFormProps {
  readonly template?: StoreRequisitionTemplate;
}

/**
 * ฟอร์มแม่แบบใบเบิก — ทรงเดียวกับ `PrtForm` ทุกอย่าง (หัวเอกสารเป็นการ์ดเดียว ช่องหัวใบเป็น
 * ribbon, รายการเป็น section เดียวด้านล่าง) ต่างที่ช่องหัวใบมีคลังต้นทาง/ปลายทางเพิ่ม
 */
export function SrtForm({ template }: SrtFormProps) {
  const t = useTranslations("storeOperation.storeRequisitionTemplate");
  const tt = useTranslations("toast");
  const tv = useTranslations("validation");
  const tfl = useTranslations("field");
  const navigate = useNavigate();
  const { toList, returnState } = useListReturn(SRT_LIST_PATH);
  const [mode, setMode] = useState<FormMode>(template ? "view" : "add");
  const isView = mode === "view";
  const isEdit = mode === "edit";
  const isAdd = mode === "add";

  const createSrt = useCreateSrt();
  const updateSrt = useUpdateSrt();
  const deleteSrt = useDeleteSrt();
  const [showDelete, setShowDelete] = useState(false);
  const isPending = createSrt.isPending || updateSrt.isPending;

  const defaultValues = getDefaultValues(template);

  const srtSchema = createSrtSchema(tv, tfl);
  const form = useForm<SrtFormValues>({
    resolver: zodResolver(srtSchema) as Resolver<SrtFormValues>,
    defaultValues,
    mode: "onChange",
    reValidateMode: "onChange",
  });

  // หลังบันทึก ข้อมูลสดไหลกลับมาทาง prop (invalidate → refetch) ต้อง rebase เข้าฟอร์มด้วย
  // ไม่งั้นฟอร์มถือ doc_version/บรรทัดของรอบก่อน แล้วบันทึกรอบถัดไปชน 409 · เงื่อนไขคือ
  // "ไม่มีของค้าง" ไม่ใช่ "โหมดอ่าน" (ทรงเดียวกับแม่แบบ PR)
  useEffect(() => {
    if (!template || form.formState.isDirty) return;
    form.reset(getDefaultValues(template));
  }, [template, form]);

  const discard = useDiscardConfirm({
    isDirty: form.formState.isDirty,
    isPending,
  });

  // ระหว่าง submit ตอน create ปิด guard — ไม่งั้น sentinel ที่ guard ดันไว้ที่ /new ทำให้
  // navigate(replace) หลัง create ไม่กิน /new จริง → URL ค้างที่ /new
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navGuard = useNavigationGuard(
    (isAdd || isEdit) && form.formState.isDirty && !isSubmitting,
  );

  const onSubmit = (values: SrtFormValues) => {
    const payload = buildSrtPayload(values, defaultValues.items);

    if (isEdit && template) {
      updateSrt.mutate(
        { id: template.id, doc_version: template.doc_version, ...payload },
        {
          onSuccess: () => {
            toast.success(tt("updateSuccess", { entity: t("entity") }));
            setMode("view");
            // ล้าง dirty ให้ baseline = ค่าที่เพิ่งบันทึก ไม่งั้น effect rebase ข้างบนไม่ทำงาน
            form.reset(form.getValues());
          },
        },
      );
    } else if (isAdd) {
      setIsSubmitting(true);
      createSrt.mutate(payload, {
        onSuccess: (data) => {
          toast.success(tt("createSuccess", { entity: t("entity") }));
          navigate(`${SRT_LIST_PATH}/${data.data.id}`, {
            replace: true,
            ...returnState,
          });
          setMode("view");
        },
        onError: () => setIsSubmitting(false),
      });
    }
  };

  const handleCancel = () => {
    discard.confirm(() => {
      if (isEdit && template) {
        form.reset(defaultValues);
        setMode("view");
      } else {
        toList();
      }
    });
  };

  // Back = กลับหน้า list เสมอ ไม่ใช่ history back
  const handleBack = () => {
    if (isEdit || isAdd) {
      discard.confirm(() => toList());
    } else {
      toList();
    }
  };

  return (
    <FormPageShell
      width="wide"
      header={
        // โครงตอนโหลดอยู่ใน srt-form-skeleton.tsx
        <div className={DOC_HEADER_CARD}>
          <FormToolbar
            inlineBack
            entity={template?.name || t("entity")}
            badges={
              template && (
                <div className="border-border/60 ms-1 flex items-center gap-2 border-s ps-3 @max-md/doc-header:ms-0 @max-md/doc-header:border-s-0 @max-md/doc-header:ps-0">
                  <StatusBadge active={template.is_active} size="xs" />
                </div>
              )
            }
            subtitle={
              // มือถือ: ตาราง audit ใน ribbon ซ่อนอยู่ เหลือไอคอนให้กดดู
              isView && template?.audit ? (
                <DocAuditButton
                  audit={template.audit}
                  docVersion={template.doc_version}
                  className="-my-1 self-start sm:hidden"
                />
              ) : undefined
            }
            ribbon={
              <SrtGeneralFields
                form={form}
                readOnly={isView}
                disabled={isPending}
                isAdd={isAdd}
                template={template}
                audit={template?.audit}
                docVersion={template?.doc_version}
              />
            }
            mode={mode}
            formId="srt-form"
            isPending={isPending}
            onBack={handleBack}
            onEdit={() => setMode("edit")}
            onCancel={handleCancel}
            onDelete={template ? () => setShowDelete(true) : undefined}
            deleteIsPending={deleteSrt.isPending}
            // ไม่เปิดปุ่ม Activity — `tb_store_requisition_template` ยังไม่อยู่ใน
            // activity-registry ของ backend (skill activity-sheet: เปิดแล้วจะได้ sheet ว่าง)
          />
        </div>
      }
    >
      <form
        id="srt-form"
        onSubmit={form.handleSubmit(onSubmit, () =>
          scrollToFirstInvalidField(),
        )}
      >
        <SrtItemFields form={form} readOnly={isView} disabled={isPending} />
      </form>

      <DiscardDialog {...discard.dialogProps} variant="warning" />

      <DiscardDialog
        open={navGuard.isOpen}
        onOpenChange={(o) => {
          if (!o) navGuard.cancel();
        }}
        onConfirm={navGuard.confirm}
        onCancel={navGuard.cancel}
        variant="warning"
      />

      {template && (
        <DeleteDialog
          open={showDelete}
          onOpenChange={(open) =>
            !open && !deleteSrt.isPending && setShowDelete(false)
          }
          title={t("deleteTitle")}
          description={t("deleteConfirm", { name: template.name })}
          isPending={deleteSrt.isPending}
          onConfirm={() => {
            deleteSrt.mutate(template.id, {
              onSuccess: () => {
                toast.success(tt("deleteSuccess", { entity: t("entity") }));
                toList();
              },
            });
          }}
        />
      )}
    </FormPageShell>
  );
}
