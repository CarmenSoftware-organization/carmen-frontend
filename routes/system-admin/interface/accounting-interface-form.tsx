import { useEffect } from "react";
import { useForm, type Resolver, type UseFormReturn } from "react-hook-form";
import { useNavigate, useParams } from "react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import { CompactSection, FieldGrid } from "@/components/share/compact-section";
import { scrollToFirstInvalidField } from "@/lib/form-helpers";
import { useInterfaceConfig } from "./use-interface-config";
import { InterfacePageLayout } from "./interface-page-layout";
import {
  EnumField,
  FIRST_SECTION_PAIR,
  TextField,
  ToggleField,
} from "./interface-fields";
import { useFormErrors } from "@/hooks/use-form-errors";

export const accountingSchema = z.object({
  enabled: z.boolean(),
  default_account_code: z.string(),
  default_department_code: z.string(),
  default_invoice_value: z.string(),
  export_format: z.enum(["csv", "xml", "json"]),
  endpoint: z.string(),
  posting_frequency: z.enum(["manual", "daily", "monthly"]),
});

export type AccountingFormValues = z.infer<typeof accountingSchema>;

export const EMPTY_ACCOUNTING: AccountingFormValues = {
  enabled: false,
  default_account_code: "",
  default_department_code: "",
  default_invoice_value: "",
  export_format: "csv",
  endpoint: "",
  posting_frequency: "manual",
};

export function toFormValues(
  value: Record<string, unknown> | undefined,
): AccountingFormValues {
  if (!value) return EMPTY_ACCOUNTING;
  const parsed = accountingSchema.safeParse({ ...EMPTY_ACCOUNTING, ...value });
  return parsed.success ? parsed.data : EMPTY_ACCOUNTING;
}

export function toApiValue(
  values: AccountingFormValues,
): Record<string, unknown> {
  return { ...values };
}

// derive dropdown options from the schema so the two never drift
const FORMATS = accountingSchema.shape.export_format.options;
const FREQUENCIES = accountingSchema.shape.posting_frequency.options;

/**
 * ฟิลด์ทั้งสาม section (Connection / Vendor fallbacks / Posting) ของฟอร์ม accounting —
 * แยกออกมาให้ฟอร์ม brand `external` ใช้ซ้ำโดยไม่ต้อง copy
 *
 * @param props.form - `useForm` ของฟอร์มแม่ (ถือ state เอง component นี้ไม่ถือ)
 * @param props.hideConnection - ซ่อน section Connection (brand `external` — ระบบภายนอกดึงเอง
 *   ไม่มีปลายทางให้ส่ง) · ค่า `enabled`/`endpoint` เดิมยังอยู่ใน form จึงถูกส่งกลับตอน Save ไม่หาย
 * @param props.hidePosting - ซ่อน section Posting (brand `external` — ระบบภายนอกดึงเองตามจังหวะของมัน
 *   รูปแบบไฟล์/ความถี่ในการส่งจึงไม่มีความหมาย) · ค่า `export_format`/`posting_frequency` เดิม
 *   ยังถูกส่งกลับตอน Save เช่นเดียวกับ Connection
 * @param props.hideInvoiceValue - ซ่อนช่อง Default invoice value ใน Vendor fallbacks (brand `external`)
 *   และใช้คำอธิบาย section ที่ไม่พูดถึงมูลค่าใบแจ้งหนี้ · ค่าเดิมยังถูกส่งกลับตอน Save
 * @returns React element ของหมวดที่ไม่ได้ถูกซ่อน (สูงสุดสามอัน)
 */
export function AccountingFields({
  form,
  hideConnection = false,
  hidePosting = false,
  hideInvoiceValue = false,
}: {
  readonly form: UseFormReturn<AccountingFormValues>;
  readonly hideConnection?: boolean;
  readonly hidePosting?: boolean;
  readonly hideInvoiceValue?: boolean;
}) {
  const errors = useFormErrors(form.control);
  const t = useTranslations("systemAdmin.interface");
  const ta = useTranslations("systemAdmin.interface.accounting");
  const connection = !hideConnection && (
    <CompactSection title={ta("connection")} description={ta("connectionDesc")}>
      <FieldGrid>
        <ToggleField
          label={t("enabled")}
          checked={form.watch("enabled")}
          onChange={(v) => form.setValue("enabled", v, { shouldDirty: true })}
        />
        <TextField
          label={t("endpoint")}
          field={form.register("endpoint")}
          viewValue={form.watch("endpoint")}
          error={errors.endpoint?.message}
          placeholder="https://gl.example.com"
        />
      </FieldGrid>
    </CompactSection>
  );
  const defaults = (
    <CompactSection
      title={ta("defaults")}
      description={
        hideInvoiceValue ? ta("defaultsDescNoInvoice") : ta("defaultsDesc")
      }
    >
      <FieldGrid>
        <TextField
          label={ta("defaultAccountCode")}
          field={form.register("default_account_code")}
          viewValue={form.watch("default_account_code")}
          error={errors.default_account_code?.message}
          placeholder="1000"
        />
        <TextField
          label={ta("defaultDepartmentCode")}
          field={form.register("default_department_code")}
          viewValue={form.watch("default_department_code")}
          error={errors.default_department_code?.message}
          placeholder="D1"
        />
        {!hideInvoiceValue && (
          <TextField
            label={ta("defaultInvoiceValue")}
            field={form.register("default_invoice_value")}
            viewValue={form.watch("default_invoice_value")}
            error={errors.default_invoice_value?.message}
            placeholder="0"
          />
        )}
      </FieldGrid>
    </CompactSection>
  );
  return (
    <>
      {/* การเชื่อมต่อ | ค่าสำรองของผู้ขาย — วางเคียงกันบนจอกว้าง · ซ่อนการเชื่อมต่อ = เหลือหมวดเดียว
          เต็มความกว้าง (`-mt-5` หักระยะบนของหมวดแรก) */}
      <div className={connection ? FIRST_SECTION_PAIR : "-mt-5"}>
        {connection}
        {defaults}
      </div>

      {!hidePosting && (
        <CompactSection title={ta("posting")} description={ta("postingDesc")}>
          <FieldGrid>
            <EnumField
              label={ta("exportFormat")}
              value={form.watch("export_format")}
              options={FORMATS}
              optionLabel={(f) => ta(`formatOption.${f}`)}
              onChange={(v) =>
                form.setValue("export_format", v, { shouldDirty: true })
              }
            />
            <EnumField
              label={ta("postingFrequency")}
              value={form.watch("posting_frequency")}
              options={FREQUENCIES}
              optionLabel={(f) => t(`frequencyOption.${f}`)}
              onChange={(v) =>
                form.setValue("posting_frequency", v, { shouldDirty: true })
              }
            />
          </FieldGrid>
        </CompactSection>
      )}
    </>
  );
}

/**
 * หน้า config ของ Accounting brand เดียว — ตั้งค่าการส่งข้อมูลไป GL/AP
 *
 * brand (Carmen GL / BlueLedgers / External) มาจาก route param — เก็บใน key
 * `interface_accounting_<brand>` ไม่ใช่ field ในฟอร์ม
 *
 * `default_account_code` / `default_department_code` / `default_invoice_value` เป็นค่า
 * fallback ที่ระบบใช้เมื่อ vendor ไม่ได้ตั้งค่าไว้ (ดู kb-carmen changelog sep2024)
 *
 * @returns React element ของหน้า accounting interface
 */
export default function AccountingInterfaceForm() {
  const t = useTranslations("systemAdmin.interface");
  const ta = useTranslations("systemAdmin.interface.accounting");
  const { brand } = useParams<{ brand: string }>();
  const navigate = useNavigate();
  const { value, isLoading, isError, refetch, save, isSaving } =
    useInterfaceConfig(`interface_accounting_${brand}`);

  const form = useForm<AccountingFormValues>({
    resolver: zodResolver(accountingSchema) as Resolver<AccountingFormValues>,
    defaultValues: EMPTY_ACCOUNTING,
  });

  useEffect(() => {
    if (value) form.reset(toFormValues(value));
  }, [value, form]);

  const submit = form.handleSubmit(
    (values) =>
      save(toApiValue(values), {
        onSuccess: () => {
          toast.success(t("saved"));
          // กลับหน้ารายการ interface — guard ของหน้านี้ดักเฉพาะคลิกลิงก์กับปุ่ม back
          // ไม่ดัก navigate() จากโค้ด จึงไม่ต้อง reset form ก่อน
          navigate("/system-admin/interface");
        },
      }),
    () => scrollToFirstInvalidField(),
  );

  return (
    <InterfacePageLayout
      title={ta(`brand.${brand}`)}
      description={ta("desc")}
      onSave={submit}
      // คืนค่าที่บันทึกไว้ ไม่ใช่ค่า default — ยกเลิกแล้วต้องได้ของเดิมกลับมา
      onCancel={() =>
        form.reset(value ? toFormValues(value) : EMPTY_ACCOUNTING)
      }
      isSaving={isSaving}
      isLoading={isLoading}
      isError={isError}
      isDirty={form.formState.isDirty}
      onRetry={refetch}
      errorMessage={t("loadError")}
      saveLabel={t("save")}
    >
      <AccountingFields form={form} />
    </InterfacePageLayout>
  );
}
