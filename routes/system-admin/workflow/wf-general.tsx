import {
  Controller,
  useFormState,
  useWatch,
  type UseFormReturn,
} from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { FieldGrid } from "@/components/share/compact-section";
import { useTranslations } from "use-intl";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldInput,
  FieldLabel,
} from "@/components/ui/field";
import { getWorkflowTypeLabels } from "@/constant/workflow";
import { WORKFLOW_TYPE } from "@/types/workflows";
import type { WorkflowCreateModel } from "./wf-form-schema";

interface WfGeneralProps {
  readonly form: UseFormReturn<WorkflowCreateModel>;
  readonly isDisabled: boolean;
  /** id ของ `<form>` — ช่องอยู่บนหัวหน้านอกฟอร์ม ผูกไว้ให้กด Enter ในช่องชื่อแล้วบันทึกได้ */
  readonly formId?: string;
}

/**
 * ช่องข้อมูลหลักของ workflow ตอนแก้ — ส่งเป็น `ribbon` ของการ์ดหัวเอกสาร (ทรงเดียวกับ
 * `prt-general-fields.tsx`) จึงเห็นชื่อได้ทุกแท็บและทุกขั้น เดิมอยู่ในแท็บภาพรวม พอเลือกขั้นหรือเปิดแท็บอื่น
 * ก็ไม่เหลือชื่อให้เห็นเลย · ตอนดูเฉย ๆ ชื่อ คำอธิบาย และสถานะเป็นข้อความบนหัวหน้า
 */
export function WfGeneral({ form, isDisabled, formId }: WfGeneralProps) {
  const t = useTranslations("systemAdmin.workflow");
  const tfl = useTranslations("field");
  // subscribe เอง — React Compiler memo element ที่ส่งเป็น ribbon ไว้ อ่าน `form.formState.errors`
  // จาก prop แล้วช่องไม่ขึ้นแดงตอนกด Save
  const { errors } = useFormState({ control: form.control });

  // มีแต่ PO ที่มีเอกสารต้นทางให้รับลายเซ็นต่อ — PR/SR ติ๊กไปก็ไม่มีใครอ่าน (backend ลบ key ทิ้ง)
  const workflowType = useWatch({
    control: form.control,
    name: "workflow_type",
  });
  const isPurchaseOrder = workflowType === WORKFLOW_TYPE.PO;
  const typeLabels = getWorkflowTypeLabels(t);
  const namePlaceholder = t("workflowNamePlaceholder", {
    type: typeLabels[workflowType] ?? typeLabels[WORKFLOW_TYPE.PR],
  });

  // ml-4 หักล้าง -ml-4 ของ DocFormHeader ให้ช่องแรกเสมอกับขอบการ์ด
  return (
    <div className="ml-4 min-w-0 flex-1">
      <FieldGrid>
        <Field>
          <FieldLabel htmlFor="wf-name" required>
            {t("workflowName")}
          </FieldLabel>
          <FieldInput
            id="wf-name"
            form={formId}
            placeholder={namePlaceholder}
            disabled={isDisabled}
            maxLength={100}
            error={errors.name?.message}
            {...form.register("name")}
          />
        </Field>

        {/* ช่องธรรมดาสูงเท่าช่องกรอกข้าง ๆ เหมือนหน้าสร้าง — StatusSwitch เป็นกล่องมีขอบซ้อนในการ์ด */}
        <Controller
          control={form.control}
          name="is_active"
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor="wf-is-active">{t("status")}</FieldLabel>
              <div className="flex min-h-8 items-center gap-2">
                <Switch
                  id="wf-is-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={isDisabled}
                />
                <span className="text-xs">
                  {tfl(field.value ? "active" : "inactive")}
                </span>
              </div>
            </Field>
          )}
        />

        <Field className="@md:col-span-2">
          <FieldLabel htmlFor="wf-description">{tfl("description")}</FieldLabel>
          <Textarea
            id="wf-description"
            rows={2}
            placeholder={t("optionalDescription")}
            disabled={isDisabled}
            maxLength={256}
            className="resize-none"
            {...form.register("description")}
          />
        </Field>

        {isPurchaseOrder && (
          <Field orientation="horizontal" className="@md:col-span-2">
            <Controller
              control={form.control}
              name="data.inherit_signature_from_pr"
              render={({ field }) => (
                <Checkbox
                  id="wf-inherit-signature"
                  checked={field.value ?? false}
                  onCheckedChange={field.onChange}
                  disabled={isDisabled}
                />
              )}
            />
            <FieldContent>
              <FieldLabel htmlFor="wf-inherit-signature">
                {t("inheritSignatureFromPr")}
              </FieldLabel>
              <FieldDescription>
                {t("inheritSignatureFromPrHint")}
              </FieldDescription>
            </FieldContent>
          </Field>
        )}
      </FieldGrid>
    </div>
  );
}
