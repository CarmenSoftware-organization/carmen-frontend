import { useTranslations } from "use-intl";
import {
  Controller,
  useFormState,
  useWatch,
  type UseFormReturn,
} from "react-hook-form";
import { Field, FieldInput, FieldLabel } from "@/components/ui/field";
import { FieldGrid } from "@/components/share/compact-section";
import { SettingField } from "@/components/share/setting-field";
import { DocAuditLine } from "@/components/share/doc-audit-line";
import { StatusSwitch } from "@/components/ui/status-switch";
import { Textarea } from "@/components/ui/textarea";
import { LookupWorkflow } from "@/components/lookup/lookup-workflow";
import { LookupUserLocation } from "@/components/lookup/lookup-user-location";
import { INVENTORY_TYPE } from "@/constant/location";
import { WORKFLOW_TYPE } from "@/types/workflows";
import type { Audit } from "@/types/audit";
import type { StoreRequisitionTemplate } from "@/types/store-requisition";
import type { SrtFormValues } from "./srt-form-schema";

interface SrtGeneralFieldsProps {
  readonly form: UseFormReturn<SrtFormValues>;
  readonly readOnly: boolean;
  readonly disabled: boolean;
  readonly isAdd?: boolean;
  /** แม่แบบที่บันทึกไว้ — ชื่อเวิร์กโฟลว์/คลังสำหรับโหมดดูและป้ายของ lookup */
  readonly template?: StoreRequisitionTemplate;
  readonly audit?: Audit;
  readonly docVersion?: number;
}

/** ป้ายคลังรูปเดียวกับ `LookupUserLocation` (`code — name`) */
function locationLabel(code?: string | null, name?: string | null) {
  if (!name) return null;
  return code ? `${code} — ${name}` : name;
}

/**
 * ช่องข้อมูลหัวแม่แบบ — ส่งเป็น `ribbon` ของการ์ดหัวเอกสาร (ทรงเดียวกับ `prt-general-fields.tsx`)
 *
 * โหมดดู: Workflow · From · To · Description เป็นข้อความ (ชื่ออยู่ที่ title, สถานะอยู่ที่ badge)
 * ตาราง audit ชิดขวา · โหมดแก้/สร้าง: Workflow · Name · From · To · Status · Description
 *
 * คลังต้นทางกรองเหมือนฟอร์มใบเบิก (`sr-request-details.tsx`): เฉพาะ inventory / consignment
 * (คลัง direct เบิกออกไม่ได้) · ปลายทางตัดคลังต้นทางออก และเลือกต้นทางซ้ำกับปลายทางเมื่อไร
 * ปลายทางถูกล้าง
 */
export function SrtGeneralFields({
  form,
  readOnly,
  disabled,
  isAdd,
  template,
  audit,
  docVersion,
}: SrtGeneralFieldsProps) {
  const t = useTranslations("storeOperation.storeRequisitionTemplate");
  const tfl = useTranslations("field");
  // subscribe เองด้วย useFormState — คอมโพเนนต์นี้ถูกส่งเป็น ribbon ของ FormToolbar ซึ่ง
  // React Compiler memo element ไว้ อ่าน `form.formState.errors` จาก prop จะไม่ re-render
  // ตอน validate (บทเรียนจากแม่แบบ PR)
  const { errors } = useFormState({ control: form.control });
  const watchedDescription = useWatch({
    control: form.control,
    name: "description",
  });
  const fromLocationId = useWatch({
    control: form.control,
    name: "from_location_id",
  });

  // ป้ายสำรองของ lookup เฉพาะตอนค่าในช่องยังเป็นคลังเดิมของแม่แบบ
  const savedLabel = (
    value: string,
    id?: string | null,
    code?: string | null,
    name?: string | null,
  ) =>
    value && value === id
      ? (locationLabel(code, name) ?? undefined)
      : undefined;

  // ml-4 หักล้าง -ml-4 ของ DocFormHeader ให้ช่องแรกเสมอกับ title (เหมือน PR)
  return (
    <div className="ml-4 flex min-w-0 flex-1 flex-wrap items-end gap-x-5 gap-y-3">
      <div className="min-w-0 flex-1 basis-72">
        {readOnly ? (
          <FieldGrid dense>
            <SettingField
              label={tfl("workflow")}
              value={template?.workflow_name}
            />
            <SettingField
              label={tfl("fromLocation")}
              value={locationLabel(
                template?.from_location_code,
                template?.from_location_name,
              )}
            />
            <SettingField
              label={tfl("toLocation")}
              value={locationLabel(
                template?.to_location_code,
                template?.to_location_name,
              )}
            />
            {/* data-wide = เต็มแถวบนมือถือ · ตั้งแต่ @md คอลัมน์เดียว (ตาราง audit กินที่ขวา) */}
            <div data-wide="" className="min-w-0 @md:col-span-1!">
              <SettingField
                label={tfl("description")}
                value={watchedDescription}
              />
            </div>
          </FieldGrid>
        ) : (
          <FieldGrid>
            <Field>
              <FieldLabel required>{tfl("workflow")}</FieldLabel>
              <Controller
                control={form.control}
                name="workflow_id"
                render={({ field }) => (
                  <LookupWorkflow
                    value={field.value}
                    onValueChange={field.onChange}
                    workflowType={WORKFLOW_TYPE.SR}
                    creatableOnly={isAdd}
                    disabled={disabled}
                    error={errors.workflow_id?.message}
                    className="w-full"
                  />
                )}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="srt-name" required>
                {tfl("name")}
              </FieldLabel>
              <FieldInput
                id="srt-name"
                placeholder={t("namePlaceholder")}
                disabled={disabled}
                maxLength={100}
                error={errors.name?.message}
                {...form.register("name")}
              />
            </Field>

            <Field>
              <FieldLabel required>{tfl("fromLocation")}</FieldLabel>
              <Controller
                control={form.control}
                name="from_location_id"
                render={({ field }) => (
                  <LookupUserLocation
                    value={field.value}
                    onValueChange={(val) => {
                      field.onChange(val);
                      if (val && val === form.getValues("to_location_id")) {
                        form.setValue("to_location_id", "", {
                          shouldDirty: true,
                        });
                      }
                    }}
                    defaultLabel={savedLabel(
                      field.value,
                      template?.from_location_id,
                      template?.from_location_code,
                      template?.from_location_name,
                    )}
                    disabled={disabled}
                    locationTypes={[
                      INVENTORY_TYPE.INVENTORY,
                      INVENTORY_TYPE.CONSIGNMENT,
                    ]}
                    popoverWidth="w-[min(92vw,31.25rem)]"
                    className="w-full text-xs"
                    error={errors.from_location_id?.message}
                  />
                )}
              />
            </Field>

            <Field>
              <FieldLabel required>{tfl("toLocation")}</FieldLabel>
              <Controller
                control={form.control}
                name="to_location_id"
                render={({ field }) => (
                  <LookupUserLocation
                    value={field.value}
                    onValueChange={field.onChange}
                    defaultLabel={savedLabel(
                      field.value,
                      template?.to_location_id,
                      template?.to_location_code,
                      template?.to_location_name,
                    )}
                    disabled={disabled || !fromLocationId}
                    excludeIds={
                      fromLocationId ? new Set([fromLocationId]) : undefined
                    }
                    popoverWidth="w-[min(92vw,31.25rem)]"
                    className="w-full text-xs"
                    error={errors.to_location_id?.message}
                  />
                )}
              />
            </Field>

            {/* ต้นทาง/ปลายทางติดกันในแถวแรก (คู่ที่อ่านด้วยกัน) — สถานะตามมาก่อนคำอธิบายที่กว้าง 2 ช่อง */}
            <Controller
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <StatusSwitch
                  id="srt-is-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={disabled}
                />
              )}
            />

            <Field className="@md:col-span-2">
              <FieldLabel htmlFor="srt-description">
                {tfl("description")}
              </FieldLabel>
              <Textarea
                id="srt-description"
                placeholder={tfl("optional")}
                rows={2}
                disabled={disabled}
                maxLength={256}
                className="resize-none"
                {...form.register("description")}
              />
            </Field>
          </FieldGrid>
        )}
      </div>
      {readOnly && (
        <DocAuditLine
          audit={audit}
          docVersion={docVersion}
          className="ms-auto hidden sm:table"
        />
      )}
    </div>
  );
}
