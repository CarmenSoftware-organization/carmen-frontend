import { useEffect } from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "use-intl";
import {
  Field,
  FieldDatePicker,
  FieldInput,
  FieldLabel,
  FieldSelect,
} from "@/components/ui/field";
import { SelectContent, SelectItem } from "@/components/ui/select";
import {
  InputSuffixAddon,
  InputSuffixField,
  InputSuffixAmount,
} from "@/components/ui/input/input-suffix";
import { Input } from "@/components/ui/input";
import { LookupVendor } from "@/components/lookup/lookup-vendor";
import { LookupCurrency } from "@/components/lookup/lookup-currency";
import { resolvePaymentDueDate } from "./grn-due-date";
import { LookupCreditTerm } from "@/components/lookup/lookup-credit-term";
import { FieldGrid } from "@/components/share/compact-section";
import { SettingField } from "@/components/share/setting-field";
import { useProfile } from "@/hooks/use-profile";
import { useIsBaseCurrency } from "@/hooks/use-is-base-currency";
import { formatDate } from "@/lib/date-utils";
import type { GrnFormValues } from "./grn-form-schema";

interface GrnFormHeaderProps {
  readonly form: UseFormReturn<GrnFormValues>;
  readonly disabled: boolean;
  /** โหมดดู: ทุกช่องเป็นข้อความ (ป้ายจาง + ค่าเด่น) ไม่ใช่ input ที่ disable */
  readonly isView?: boolean;
  readonly fromWizard?: boolean;
  /** ใบ saved: ผู้ขายกับวันที่รับล็อกไว้ แม้ช่องอื่นจะแก้ได้ */
  readonly lockIdentity?: boolean;
  /** ใบ committed: สกุลเงิน/เรตล็อก — ต้นทุนสต๊อกลงเป็นสกุลหลักไปแล้วและไม่ถูกลงใหม่ */
  readonly lockCommercial?: boolean;
}

export function GrnFormHeader({
  form,
  disabled,
  isView = false,
  fromWizard = false,
  lockIdentity = false,
  lockCommercial = false,
}: GrnFormHeaderProps) {
  "use no memo";
  const t = useTranslations("procurement.goodsReceiveNote");
  const tc = useTranslations("common");
  const tfl = useTranslations("field");
  const errors = form.formState.errors;

  const vendorName = useWatch({ control: form.control, name: "vendor_name" });
  const docType = useWatch({ control: form.control, name: "doc_type" });
  const isPo = docType === "purchase_order";
  const invoiceDate = useWatch({ control: form.control, name: "invoice_date" });
  const viewFieldGap = "gap-1";
  const { dateFormat } = useProfile();

  // ค่าที่ใช้ตอนช่องเป็นข้อความ — โหมดดูทั้งใบ หรือโหมดแก้ที่ช่องนั้นถูกล็อก
  // (ผู้ขายของใบจาก PO / ใบ saved, วันที่รับของใบ saved, สกุลเงินใบ committed)
  // กรอบมีเฉพาะช่องที่กรอกได้จริง (กฎ 7 ของ carmen-blue-ui-design)
  const values = useWatch({ control: form.control });
  const date = (v?: string | null) => formatDate(v, dateFormat) || null;
  const rate = Number(values.exchange_rate);
  const rateText = Number.isFinite(rate)
    ? rate.toLocaleString(undefined, {
        minimumFractionDigits: 5,
        maximumFractionDigits: 5,
      })
    : null;
  const vendorLocked = isView || isPo || lockIdentity;
  const grnDateLocked = isView || lockIdentity;
  const currencyLocked = isView || lockCommercial;

  // สกุลเงินหลักของ BU → เรตล็อกเป็น 1 (flag ชัด ๆ ไม่ใช้ disabled เพราะรวม isPending)
  const isBaseCurrency = useIsBaseCurrency();
  const isBase = isBaseCurrency(values.currency_id);
  const exchangeRate = values.exchange_rate;
  // ครอบทั้งกรณีเปลี่ยนสกุลเป็นสกุลหลัก และใบเก่าที่เก็บเรต ≠ 1 ไว้ · โหมดข้อความไม่แก้ค่า
  // นับเป็นการแก้ (dirty) เฉพาะเมื่อผู้ใช้เปลี่ยนสกุลเงินเอง — แก้ตอนโหลดไม่ทำให้ขึ้นเตือนยังไม่บันทึก
  useEffect(() => {
    if (!isBase || currencyLocked) return;
    if (Number(exchangeRate) !== 1) {
      form.setValue("exchange_rate", 1, {
        shouldDirty: form.getFieldState("currency_id").isDirty,
      });
    }
  }, [isBase, currencyLocked, exchangeRate, form]);

  const syncDueDate = (invoiceDate?: string | null, days?: number | null) => {
    const due = resolvePaymentDueDate(
      invoiceDate,
      days,
      form.getValues("payment_due_date"),
    );
    if (due !== undefined) {
      form.setValue("payment_due_date", due, { shouldDirty: true });
    }
  };

  return (
    // FieldGrid: คอลัมน์ตามความกว้างกล่อง (container query) ไม่ใช่ความกว้างจอ
    // ผู้ขาย + คำอธิบายกิน 2 ช่อง · ลำดับช่องเท่าเดิมทั้งสองโหมด สลับแล้วไม่ย้ายที่
    <FieldGrid dense={isView}>
      {vendorLocked ? (
        <SettingField label={tfl("vendor")} value={vendorName} fullWidth />
      ) : (
        <Field className={`${viewFieldGap} @md:col-span-2`}>
          <FieldLabel required>{tfl("vendor")}</FieldLabel>
          <Controller
            control={form.control}
            name="vendor_id"
            render={({ field }) => (
              <LookupVendor
                value={field.value ?? ""}
                onValueChange={field.onChange}
                onItemChange={(v) => form.setValue("vendor_name", v.name ?? "")}
                defaultLabel={vendorName || undefined}
                disabled={disabled || isPo || lockIdentity}
                error={errors.vendor_id?.message}
                className="text-xs"
              />
            )}
          />
        </Field>
      )}
      {grnDateLocked ? (
        <SettingField label={tfl("grnDate")} value={date(values.grn_date)} />
      ) : (
        <Field className={viewFieldGap}>
          <FieldLabel required>{tfl("grnDate")}</FieldLabel>
          <Controller
            control={form.control}
            name="grn_date"
            render={({ field }) => (
              <FieldDatePicker
                value={field.value ?? ""}
                onValueChange={field.onChange}
                // เลขใบออกตามวันที่นี้ตอน save ไปแล้ว และการลงสต๊อกใหม่หลังแก้
                // เทียบแค่จำนวน/ต้นทุน วันที่ของรายการเคลื่อนไหวจะไม่ขยับตาม
                disabled={disabled || lockIdentity}
                placeholder={tc("selectDate")}
                className="w-full text-xs"
                error={errors.grn_date?.message}
              />
            )}
          />
        </Field>
      )}

      {currencyLocked ? (
        <SettingField
          label={tfl("currency")}
          value={values.currency_name}
          trailing={rateText}
        />
      ) : (
        <Field className={viewFieldGap}>
          <FieldLabel htmlFor="grn-exchange-rate" required>
            {tfl("currency")}
          </FieldLabel>
          <InputSuffixField
            className="w-full"
            disabled={disabled || lockCommercial}
            error={!!errors.currency_id?.message}
          >
            <InputSuffixAddon>
              <Controller
                control={form.control}
                name="currency_id"
                render={({ field }) => (
                  <LookupCurrency
                    value={field.value ?? ""}
                    onValueChange={field.onChange}
                    onItemChange={(currency) => {
                      form.setValue("currency_name", currency.code ?? "");
                      form.setValue(
                        "exchange_rate",
                        currency.exchange_rate ?? 1,
                      );
                    }}
                    disabled={disabled || fromWizard || lockCommercial}
                    className="h-full w-24 rounded-none border-0 bg-transparent px-2 text-xs shadow-none focus-visible:ring-0"
                  />
                )}
              />
            </InputSuffixAddon>
            <Controller
              control={form.control}
              name="exchange_rate"
              render={({ field }) => (
                <InputSuffixAmount
                  id="grn-exchange-rate"
                  decimals={5}
                  disabled={disabled || lockCommercial}
                  readOnly={isBase}
                  title={isBase ? tfl("baseCurrencyRateLocked") : undefined}
                  value={isBase ? 1 : Number(field.value) || 0}
                  onValueChange={field.onChange}
                />
              )}
            />
          </InputSuffixField>
        </Field>
      )}

      {isView ? (
        <SettingField
          label={t("postType")}
          value={values.post_type ? t(values.post_type) : null}
        />
      ) : (
        <Field className={viewFieldGap}>
          <FieldLabel>{t("postType")}</FieldLabel>
          <Controller
            control={form.control}
            name="post_type"
            render={({ field }) => (
              <FieldSelect
                value={field.value}
                onValueChange={field.onChange}
                disabled={disabled}
                className="w-full text-xs"
                error={errors.post_type?.message}
              >
                <SelectContent>
                  <SelectItem value="ap">{t("ap")}</SelectItem>
                  <SelectItem value="consignment">
                    {t("consignment")}
                  </SelectItem>
                  <SelectItem value="cash">{t("cash")}</SelectItem>
                </SelectContent>
              </FieldSelect>
            )}
          />
        </Field>
      )}

      {isView ? (
        <SettingField
          label={tfl("creditTerm")}
          value={values.credit_term_name}
        />
      ) : (
        <Field className={viewFieldGap}>
          <FieldLabel>{tfl("creditTerm")}</FieldLabel>
          <Controller
            control={form.control}
            name="credit_term_id"
            render={({ field }) => (
              <LookupCreditTerm
                value={field.value ?? ""}
                onValueChange={(value, creditTerm) => {
                  field.onChange(value);
                  if (creditTerm) {
                    form.setValue("credit_term_name", creditTerm.name ?? "");
                    form.setValue("credit_term_days", creditTerm.value ?? 0);
                    syncDueDate(
                      form.getValues("invoice_date"),
                      creditTerm.value ?? 0,
                    );
                  }
                }}
                className="w-full text-xs"
                disabled={disabled}
              />
            )}
          />
        </Field>
      )}

      {isView ? (
        <SettingField label={tfl("invoiceNo")} value={values.invoice_no} />
      ) : (
        <Field className={viewFieldGap}>
          <FieldLabel htmlFor="grn-invoice-no" required>
            {tfl("invoiceNo")}
          </FieldLabel>
          {/* เลขซ้ำที่ backend ตีกลับ (useServerFieldErrors ใน grn-form) ใช้ทางเดียวกับ error ของ schema:
              กรอบแดง + ไอคอน แล้ว hover ดูข้อความ (บอกเลขใบที่ชน) — ไม่วางข้อความใต้ช่อง */}
          <FieldInput
            id="grn-invoice-no"
            placeholder={t("invoiceNoPlaceholder")}
            className="w-full"
            disabled={disabled}
            error={errors.invoice_no?.message}
            {...form.register("invoice_no")}
          />
        </Field>
      )}

      {isView ? (
        <SettingField
          label={t("invoiceDate")}
          value={date(values.invoice_date)}
        />
      ) : (
        <Field className={viewFieldGap}>
          <FieldLabel required>{t("invoiceDate")}</FieldLabel>
          <Controller
            control={form.control}
            name="invoice_date"
            render={({ field }) => (
              <FieldDatePicker
                value={field.value ?? ""}
                onValueChange={(v) => {
                  field.onChange(v);
                  syncDueDate(v, form.getValues("credit_term_days"));
                }}
                disabled={disabled}
                placeholder={tc("selectDate")}
                className="w-full text-xs"
                error={errors.invoice_date?.message}
              />
            )}
          />
        </Field>
      )}

      {isView ? (
        <SettingField
          label={t("dueDate")}
          value={date(values.payment_due_date)}
        />
      ) : (
        <Field className={viewFieldGap}>
          <FieldLabel required>{t("dueDate")}</FieldLabel>
          <Controller
            control={form.control}
            name="payment_due_date"
            render={({ field }) => (
              <FieldDatePicker
                value={field.value ?? ""}
                onValueChange={field.onChange}
                disabled={disabled}
                placeholder={tc("selectDate")}
                // เลือกเองทับค่าที่คำนวณให้ได้ แต่ห้ามก่อนวันที่ใบแจ้งหนี้ —
                // ครบกำหนดจ่ายก่อนวันที่ออกใบแจ้งหนี้ไม่มีอยู่จริง
                fromDate={invoiceDate ? new Date(invoiceDate) : undefined}
                className="w-full text-xs"
              />
            )}
          />
        </Field>
      )}
      {isView ? (
        <SettingField
          label={tfl("description")}
          value={values.description}
          fullWidth
        />
      ) : (
        <Field className={`${viewFieldGap} @md:col-span-2`}>
          <FieldLabel htmlFor="grn-description">
            {tfl("description")}
          </FieldLabel>
          <Input
            id="grn-description"
            placeholder={t("descriptionPlaceholder")}
            maxLength={256}
            disabled={disabled}
            className="text-xs"
            {...form.register("description")}
          />
        </Field>
      )}
    </FieldGrid>
  );
}
