import {
  Controller,
  useFormState,
  type UseFormReturn,
  type FieldPath,
} from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SettingField } from "@/components/share/setting-field";
import { cn } from "@/lib/utils";
import type { BusinessUnitConfigItem } from "@/types/business-unit";
import { ConfigAccountListField } from "./config-account-list-field";
import type { BusinessSettingFormValues } from "./company-profile-form-schema";

type Form = UseFormReturn<BusinessSettingFormValues>;
type FormName = FieldPath<BusinessSettingFormValues>;

export const CONFIG_ENUM_EMPTY = "__config_enum_empty__";

/**
 * ข้อความ error ของช่องเดียว — subscribe ผ่าน `useFormState` ห้ามอ่าน `form.formState.errors`
 * จาก prop: `form` เป็น reference เดิมตลอด React Compiler จึงใช้ผลเดิมของช่องซ้ำ กด Save แล้ว
 * โฟกัสเด้งมาที่ช่องแต่ไม่มีกรอบแดงหรือข้อความบอกว่าผิดอะไร
 */
function useFieldError(form: Form, name: FormName): string | undefined {
  // RHF แก้ object `errors` ตัวเดิมตอน revalidate รายช่อง — ให้ compiler จำค่าไว้แล้ว error จะค้าง
  "use no memo";
  const { errors } = useFormState({ control: form.control, name });
  let cur: unknown = errors;
  for (const part of name.split(".")) {
    if (cur && typeof cur === "object") {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  const msg = (cur as { message?: unknown } | undefined)?.message;
  return typeof msg === "string" ? msg : undefined;
}

const descId = (name: string) => `${name}-desc`;
const errorId = (name: string) => `${name}-error`;

/** id ที่ช่องกรอกต้องอ้างใน `aria-describedby` — error ก่อนคำอธิบาย ไม่มีทั้งคู่ = undefined */
function describedBy(
  name: string,
  description: string | undefined,
  error: string | undefined,
): string | undefined {
  return (
    [error && errorId(name), description && descId(name)]
      .filter(Boolean)
      .join(" ") || undefined
  );
}

function FieldErrorText({
  name,
  error,
  className,
}: {
  readonly name: string;
  readonly error: string | undefined;
  readonly className?: string;
}) {
  if (!error) return null;
  return (
    <p
      id={errorId(name)}
      role="alert"
      className={cn("text-destructive text-xs", className)}
    >
      {error}
    </p>
  );
}

/**
 * @param helperBelow - คำอธิบายไว้ใต้ช่องกรอก (helper text) แทนใต้ label — ใช้ในฟอร์ม
 *   company profile: คำอธิบายยาวไม่เท่ากัน ถ้าอยู่เหนือช่อง กรอบของสองช่องในแถว
 *   เดียวกันจะเหลื่อมกัน (ConfigField ของ default-setting ยังใช้แบบเหนือช่อง)
 */
function EditShell({
  label,
  description,
  htmlFor,
  fullWidth,
  helperBelow,
  required,
  children,
}: {
  readonly label: string;
  readonly description?: string;
  readonly htmlFor?: string;
  readonly fullWidth?: boolean;
  readonly helperBelow?: boolean;
  readonly required?: boolean;
  readonly children: React.ReactNode;
}) {
  const helper = description && (
    <p
      id={htmlFor ? descId(htmlFor) : undefined}
      className="text-muted-foreground text-micro leading-snug"
    >
      {description}
    </p>
  );
  return (
    <div className={cn("min-w-0 space-y-1", fullWidth && "@md:col-span-2")}>
      <Label
        htmlFor={htmlFor}
        className="text-foreground text-xs font-semibold"
      >
        {label}
        {required && (
          <span aria-hidden className="text-destructive">
            *
          </span>
        )}
      </Label>
      {!helperBelow && helper}
      {children}
      {helperBelow && helper}
    </div>
  );
}

export function EditableField({
  editing,
  form,
  name,
  label,
  description,
  type = "text",
  displayValue,
  fullWidth,
  mono,
  maxLength,
  required,
}: {
  readonly editing: boolean;
  readonly form: Form;
  readonly name: FormName;
  readonly label: string;
  readonly description?: string;
  readonly type?: "text" | "number" | "textarea";
  readonly displayValue?: string | number | null;
  readonly fullWidth?: boolean;
  readonly mono?: boolean;
  readonly maxLength?: number;
  /** ช่องที่ schema บังคับ — ขึ้น * และบอก screen reader (ตรวจจริงที่ schema ที่เดียว) */
  readonly required?: boolean;
}) {
  const error = useFieldError(form, name);
  // โหมดดูไม่โชว์ description — ส่วนใหญ่แค่ทวน label ("Hotel Email: Contact email of
  // the hotel") ช่วยตอนกรอก แต่ตอนอ่านเป็นแค่เสียงรบกวน
  if (!editing) {
    return (
      <SettingField
        label={label}
        value={displayValue}
        mono={mono}
        fullWidth={fullWidth}
      />
    );
  }
  // default cap ต่อชนิด — number ไม่ cap (counter ไม่ applicable)
  const resolvedMaxLength =
    maxLength ??
    (type === "textarea" ? 256 : type === "text" ? 100 : undefined);
  return (
    <EditShell
      label={label}
      description={description}
      htmlFor={name}
      fullWidth={fullWidth}
      helperBelow
      required={required}
    >
      {type === "textarea" ? (
        <Textarea
          id={name}
          maxLength={resolvedMaxLength}
          {...form.register(name)}
          aria-invalid={!!error}
          aria-required={required}
          aria-describedby={describedBy(name, description, error)}
          className="min-h-16"
        />
      ) : (
        <Input
          id={name}
          type={type === "number" ? "number" : "text"}
          maxLength={resolvedMaxLength}
          {...form.register(name, { valueAsNumber: type === "number" })}
          aria-invalid={!!error}
          aria-required={required}
          aria-describedby={describedBy(name, description, error)}
          className={cn("h-8 text-xs", mono && "font-mono text-xs")}
        />
      )}
      <FieldErrorText name={name} error={error} />
    </EditShell>
  );
}

/**
 * Select ผูก RHF (Controller) — คืนเฉพาะตัว control (ไม่มี label/shell)
 *
 * merge ค่าปัจจุบันเข้า options เผื่อ backend คืนค่านอกรายการ (จะได้ไม่หาย)
 */
function SelectControl({
  form,
  name,
  options,
  placeholder,
  id,
  exampleOf,
  ariaLabel,
  ariaDescribedBy,
}: {
  readonly form: Form;
  readonly name: FormName;
  readonly options: readonly string[];
  readonly placeholder?: string;
  readonly id?: string;
  readonly exampleOf?: (option: string) => string | null;
  readonly ariaLabel?: string;
  readonly ariaDescribedBy?: string;
}) {
  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => {
        const current = typeof field.value === "string" ? field.value : "";
        const merged =
          current && !options.includes(current)
            ? [current, ...options]
            : options;
        return (
          <Select value={current || undefined} onValueChange={field.onChange}>
            <SelectTrigger
              id={id}
              size="sm"
              className="w-full text-sm"
              aria-label={ariaLabel}
              aria-describedby={ariaDescribedBy}
            >
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {merged.map((o) => {
                const ex = exampleOf?.(o);
                return (
                  <SelectItem key={o} value={o} className="text-xs">
                    {o}
                    {/* ตัวอย่างโชว์เฉพาะในรายการ — ใน trigger มันโดนตัดครึ่ง
                        (Radix คัดลอก ItemText ทั้งก้อนไปแสดงที่ trigger) */}
                    {ex && (
                      <span className="text-muted-foreground text-xs tabular-nums in-data-[slot=select-value]:hidden">
                        → {ex}
                      </span>
                    )}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        );
      }}
    />
  );
}

export function SelectField({
  editing,
  form,
  name,
  label,
  description,
  options,
  placeholder,
  displayValue,
  fullWidth,
  mono,
  exampleOf,
}: {
  readonly editing: boolean;
  readonly form: Form;
  readonly name: FormName;
  readonly label: string;
  readonly description?: string;
  readonly options: readonly string[];
  readonly placeholder?: string;
  readonly displayValue?: string | null;
  readonly fullWidth?: boolean;
  readonly mono?: boolean;
  /** ตัวอย่างผลลัพธ์ของแต่ละตัวเลือก — โชว์ทั้งตอนดู (ของค่าปัจจุบัน) และใน dropdown */
  readonly exampleOf?: (option: string) => string | null;
}) {
  if (!editing) {
    return (
      <SettingField
        label={label}
        value={displayValue}
        fullWidth={fullWidth}
        mono={mono}
        example={displayValue ? exampleOf?.(displayValue) : null}
        // ช่อง pattern (mono) = โชว์ผลลัพธ์เป็นหลัก · timezone ชื่อโซนคือค่าหลักอยู่แล้ว
        specimen={mono}
      />
    );
  }
  return (
    <EditShell
      label={label}
      description={description}
      htmlFor={name}
      fullWidth={fullWidth}
      helperBelow
    >
      <SelectControl
        form={form}
        name={name}
        options={options}
        placeholder={placeholder}
        id={name}
        exampleOf={exampleOf}
        ariaDescribedBy={describedBy(name, description, undefined)}
      />
    </EditShell>
  );
}

/**
 * Field number-format — view แสดงสรุป, edit = locales (dropdown) + minimumIntegerDigits
 *
 * @param localeOptions - รายการ locale มาตรฐานสำหรับ dropdown
 * @param showDigits - แสดงช่อง minimumIntegerDigits หรือไม่ (default true) —
 *   ฝั่งจำนวนเงินปิดไว้ เพราะ `formatAmount` ไม่ได้อ่านค่านี้แล้ว เหลือช่องไว้ก็
 *   เป็นช่องที่กรอกไปแล้วไม่มีผลกับอะไรเลย
 */
export function NumberFormatField({
  editing,
  form,
  name,
  label,
  description,
  displayValue,
  localeOptions,
  localesPlaceholder,
  digitsPlaceholder,
  showDigits = true,
  example,
}: {
  readonly editing: boolean;
  readonly form: Form;
  readonly name: "amount_format" | "recipe_format";
  readonly label: string;
  readonly description?: string;
  readonly displayValue?: string | null;
  readonly localeOptions: readonly string[];
  readonly localesPlaceholder: string;
  readonly digitsPlaceholder: string;
  readonly showDigits?: boolean;
  /** ตัวอย่างตัวเลขที่จัดรูปแบบตามค่าปัจจุบัน (โหมดดูเท่านั้น) */
  readonly example?: string | null;
}) {
  const localesName = `${name}.locales` as FormName;
  const digitsName = `${name}.minimumIntegerDigits` as FormName;
  const digitsError = useFieldError(form, digitsName);
  if (!editing) {
    return (
      <SettingField
        label={label}
        value={displayValue}
        example={example}
        specimen
      />
    );
  }
  return (
    <EditShell
      label={label}
      description={description}
      htmlFor={localesName}
      helperBelow
    >
      <div className={showDigits ? "grid grid-cols-2 gap-2" : undefined}>
        <SelectControl
          form={form}
          name={localesName}
          id={localesName}
          options={localeOptions}
          placeholder={localesPlaceholder}
          // ป้ายเดียวคุมสองช่อง — ชื่อที่อ่านต้องบอกด้วยว่าเป็นช่องไหน
          ariaLabel={`${label} — ${localesPlaceholder}`}
          ariaDescribedBy={describedBy(localesName, description, undefined)}
        />
        {showDigits && (
          <Input
            id={digitsName}
            type="number"
            // "any": ค่าผิดต้องไปถึง schema ไม่ใช่ถูกเบราว์เซอร์กันไว้ (ดู `ConfigNumberField`)
            step="any"
            {...form.register(digitsName, { valueAsNumber: true })}
            aria-label={`${label} — ${digitsPlaceholder}`}
            aria-invalid={!!digitsError}
            aria-describedby={
              describedBy(digitsName, undefined, digitsError) ??
              describedBy(localesName, description, undefined)
            }
            placeholder={digitsPlaceholder}
            className="h-8"
          />
        )}
      </div>
      {showDigits && <FieldErrorText name={digitsName} error={digitsError} />}
    </EditShell>
  );
}

/**
 * config ตัวเลขหนึ่งรายการ ในหน้าตาเดียวกับช่องอื่นของ Company Profile — โหมดดูเป็น
 * `SettingField` โหมดแก้เป็นป้าย + ช่องกรอก + คำอธิบายใต้ช่อง (`ConfigField` เป็นหน้าตาของหน้า
 * Default Setting วางปนกับ `NumberFormatField` ในการ์ดเดียวกันแล้วป้ายกับค่าคนละน้ำหนัก)
 *
 * value ของ config เก็บเป็น string เสมอ จึง register ตรง ๆ ไม่ใช้ `valueAsNumber` ·
 * ขอบเขตและจำนวนเต็มตรวจใน form schema ตาม registry ที่เดียว — ช่องจึงไม่ใส่ `min`/`max`
 * และใช้ `step="any"`: ใส่แล้วเบราว์เซอร์จะกัน submit ด้วยกล่องเตือนของตัวเอง (ภาษาตามเครื่อง
 * ไม่ใช่ภาษาของแอป) ก่อนข้อความใต้ช่องจะได้ขึ้น
 *
 * @param index - ตำแหน่งใน merged config (จาก `groupConfigForRender`)
 * @param example - ตัวอย่างผลลัพธ์ของค่าปัจจุบัน (โหมดดูเท่านั้น)
 */
export function ConfigNumberField({
  editing,
  form,
  index,
  item,
  label,
  description,
  example,
}: {
  readonly editing: boolean;
  readonly form: Form;
  readonly index: number;
  readonly item: BusinessUnitConfigItem;
  readonly label: string;
  readonly description?: string;
  readonly example?: string | null;
}) {
  const name = `config.${index}.value` as FormName;
  const error = useFieldError(form, name);
  if (!editing) {
    return <SettingField label={label} value={item.value} example={example} />;
  }
  return (
    <EditShell
      label={label}
      description={description}
      htmlFor={name}
      helperBelow
    >
      <Input
        id={name}
        type="number"
        inputMode="numeric"
        step="any"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(name, description, error)}
        {...form.register(name)}
        className="h-8 text-xs tabular-nums"
      />
      <FieldErrorText name={name} error={error} />
    </EditShell>
  );
}

/**
 * รหัสเอกสารหน้าป้าย (PR, GRN, …) — กว้างขั้นต่ำเท่ารหัส 3 ตัว ป้ายของรหัส 2 กับ 3 ตัวอักษร
 * จึงเริ่มที่ระดับเดียวกันเมื่อเรียงลงมาในคอลัมน์
 */
export function ConfigCode({ code }: { readonly code: string }) {
  return (
    <span className="bg-muted text-muted-foreground text-micro min-w-7 shrink-0 rounded px-1 py-0.5 text-center font-mono font-semibold">
      {code}
    </span>
  );
}

/**
 * config หนึ่งรายการ (หน้า Default Setting) — ช่องหนึ่งของ `FieldGrid`: ป้ายบน ค่า/คอนโทรลล่าง
 * value เก็บเป็น string เสมอ: boolean → Switch, enum (มี options) → Select, อื่นๆ → text input
 *
 * คีย์ดิบ (`item.key`) ไม่โชว์แล้ว — เป็นภาษา dev ผู้ใช้อ่านไม่ออก เหลือไว้ใน `title`
 * ของป้ายให้ทีม support ชี้เมาส์ดูได้
 *
 * @param yesLabel/noLabel - ป้าย boolean ในโหมด view
 * @param label - override label ที่แสดง (เช่น i18n ของ seeded item); ไม่มี → ใช้ item.label
 * @param description - คำอธิบายสั้นใต้ป้าย
 * @param code - รหัสเอกสารหน้าแถว (เช่น "PR")
 * @param options - สำหรับ enum: รายการ {value,label} ที่ resolve แล้ว; ไม่มี → fallback text input
 * @param emptyIsDefault - enum ที่ค่าว่าง = "ใช้ค่าของระบบ" → โหมดดูแสดงค่าจาง
 *   ให้แถวที่ตั้งเองเด่นกว่า (แบบฟอร์มการพิมพ์ 12 แถวที่ส่วนใหญ่เป็นค่าระบบ)
 */
export function ConfigField({
  editing,
  form,
  index,
  item,
  yesLabel,
  noLabel,
  label,
  description,
  code,
  options,
  disabled,
  emptyIsDefault,
  suffix,
  showKey,
}: {
  readonly editing: boolean;
  readonly form: Form;
  readonly index: number;
  readonly item: BusinessUnitConfigItem;
  readonly yesLabel: string;
  readonly noLabel: string;
  readonly label?: string;
  readonly description?: string;
  readonly code?: string;
  readonly options?: readonly { value: string; label: string }[];
  readonly disabled?: boolean;
  readonly emptyIsDefault?: boolean;
  /** datatype "number": หน่วยท้ายค่า เช่น "%" */
  readonly suffix?: string;
  /** โชว์ `item.key` ใต้ป้าย (เปิดเฉพาะ env dev/local ให้ทีมอ้างอิง key ได้ทันที) */
  readonly showKey?: boolean;
}) {
  const isBool = item.datatype === "boolean";
  const isEnum = item.datatype === "enum" && options != null;
  const isNumber = item.datatype === "number";
  const isAccountList = item.datatype === "account-list";
  const name = `config.${index}.value` as FormName;
  const error = useFieldError(form, name);
  const describes = describedBy(name, description, error);
  const displayLabel = label ?? item.label;

  let control: React.ReactNode;
  if (isAccountList) {
    control = (
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <ConfigAccountListField
            id={name}
            editing={editing}
            value={typeof field.value === "string" ? field.value : ""}
            onChange={field.onChange}
          />
        )}
      />
    );
  } else if (!editing) {
    let displayValue: string;
    let muted = false;
    if (isBool) {
      displayValue = item.value === "true" ? yesLabel : noLabel;
      muted = item.value !== "true";
    } else if (isEnum) {
      const lookupValue = item.value === "" ? CONFIG_ENUM_EMPTY : item.value;
      displayValue =
        options.find((o) => o.value === lookupValue)?.label ?? item.value;
      muted = !!emptyIsDefault && item.value === "";
    } else if (isNumber && item.value !== "") {
      displayValue = `${item.value}${suffix ?? ""}`;
      // 0 = ไม่มี (เช่น ไม่เก็บค่าบริการ) — จางแบบเดียวกับ boolean "No" ให้ค่าที่ตั้งจริงเด่นกว่า
      muted = Number(item.value) === 0;
    } else {
      displayValue = item.value;
    }
    control = (
      <span
        className={cn(
          "inline-flex items-center gap-2 text-xs",
          muted ? "text-muted-foreground" : "text-foreground font-medium",
        )}
      >
        {!muted && (
          <span
            aria-hidden
            className="bg-primary size-1.5 shrink-0 rounded-full"
          />
        )}
        {displayValue || "—"}
      </span>
    );
  } else if (isBool) {
    control = (
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <Switch
            id={name}
            aria-describedby={describes}
            checked={field.value === "true"}
            onCheckedChange={(v) => field.onChange(v ? "true" : "false")}
          />
        )}
      />
    );
  } else if (isEnum) {
    control = (
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => {
          const current = typeof field.value === "string" ? field.value : "";
          return (
            <Select
              value={current === "" ? CONFIG_ENUM_EMPTY : current}
              onValueChange={(v) =>
                field.onChange(v === CONFIG_ENUM_EMPTY ? "" : v)
              }
              disabled={disabled}
            >
              <SelectTrigger
                id={name}
                size="sm"
                className="w-full text-sm"
                aria-describedby={describes}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.map((o) => (
                  <SelectItem key={o.value} value={o.value} className="text-xs">
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          );
        }}
      />
    );
  } else if (isNumber) {
    control = (
      <div className="relative">
        <Input
          id={name}
          type="number"
          inputMode="decimal"
          step="any"
          aria-invalid={error ? true : undefined}
          aria-describedby={describes}
          {...form.register(name)}
          className={cn("h-8 tabular-nums", suffix && "pr-8")}
        />
        {suffix && (
          <span
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs"
          >
            {suffix}
          </span>
        )}
      </div>
    );
  } else {
    control = (
      <Input
        id={name}
        aria-describedby={describes}
        {...form.register(name)}
        className="h-8"
      />
    );
  }

  // ช่องหนึ่งของ `FieldGrid` — ป้ายบน ค่า/คอนโทรลล่าง (เดิมเป็นแถวเต็มความกว้าง ป้ายชิดซ้าย
  // ค่าชิดขวา บนจอกว้างค่าจึงลอยห่างจากป้ายเป็นคืบ)
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5">
        {code && <ConfigCode code={code} />}
        <Label
          htmlFor={editing ? name : undefined}
          title={item.key}
          className={cn(
            "min-w-0 text-xs",
            editing
              ? "text-foreground font-semibold"
              : "text-muted-foreground font-normal",
          )}
        >
          {displayLabel}
        </Label>
      </div>
      {showKey && (
        <code className="text-muted-foreground text-micro block font-mono break-all">
          {item.key}
        </code>
      )}
      {/* max-w-sm: ช่องในกริด auto-fit ที่มีไม่กี่รายการกว้างได้หลายร้อย px — คอนโทรลต้องไม่ยืดตาม
          (จอกว้างขึ้น = คอลัมน์เพิ่ม ไม่ใช่ช่องกรอกกว้างขึ้น) ใน `FieldGrid` ปกติช่องแคบกว่านี้อยู่แล้ว */}
      <div className={cn("max-w-sm", editing ? "mt-1" : "mt-0.5")}>
        {control}
      </div>
      {editing && <FieldErrorText name={name} error={error} className="mt-1" />}
      {description && (
        <p
          id={descId(name)}
          className="text-muted-foreground text-micro mt-1 leading-snug"
        >
          {description}
        </p>
      )}
    </div>
  );
}
