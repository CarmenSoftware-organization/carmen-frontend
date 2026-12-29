import * as React from "react";
import { CircleAlert } from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { InputAmount } from "@/components/ui/input/input-amount";
import {
  capQtyDecimals,
  DEFAULT_QTY_DECIMALS,
  QTY_STEP,
} from "@/components/ui/input/qty-decimals";

type InputSuffixContextValue = {
  error?: boolean;
  disabled?: boolean;
};

const InputSuffixContext = React.createContext<InputSuffixContextValue>({});

function InputSuffixField({
  className,
  error,
  errorMessage,
  disabled,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  error?: boolean;
  errorMessage?: string;
  disabled?: boolean;
  children?: React.ReactNode;
}) {
  const hasError = !!error || !!errorMessage;
  const ctx = React.useMemo<InputSuffixContextValue>(
    () => ({ error: hasError, disabled }),
    [hasError, disabled],
  );
  // ต้องเป็น <div> ตรงๆ ไม่ใช่ fragment/provider ครอบ — TooltipTrigger asChild
  // clone props ใส่ element ตัวนี้ (role="group" intentional: Vite eslint config
  // ไม่มี jsx-a11y plugin)
  const box = (
    <div
      role="group"
      data-slot="input-suffix-field"
      // ตัวช่วยเลื่อนหน้าจอไปหาช่องที่กรอกผิด (`scrollToFirstInvalidField`) มองหา
      // `[aria-invalid="true"], [data-invalid="true"]` — กล่องนี้เป็น <div> จะใส่
      // aria-invalid ไม่ได้ และ control ข้างในบางตัวก็ไม่ได้รับ error ไปด้วย
      // (เช่นช่องภาษี ที่ error อยู่ที่ตัวเลือกโปรไฟล์แต่กล่องเป็นคนวาดกรอบแดง)
      // ไม่มีตัวนี้ = กรอบแดงขึ้นแต่หน้าจอไม่เลื่อนไปหา หาไม่เจอว่าติดตรงไหน
      data-invalid={hasError ? "true" : undefined}
      className={cn(
        // พื้นเดียวกับ Input — ช่องที่แก้ได้ต้องไม่ดูเทาเหมือนถูกล็อกเมื่ออยู่ข้างช่องธรรมดา
        "bg-field flex h-8 items-center overflow-hidden rounded-md border transition-[color,box-shadow]",
        "focus-within:ring-[3px]",
        // กรอบแดงต้องชนะ focus — คลิกเข้าไปแก้แล้วกรอบหายกลายเป็นน้ำเงิน ทำให้
        // ช่องที่ยังกรอกไม่ครบดูเหมือนแก้เสร็จแล้วทั้งที่ยังไม่ได้เลือกอะไรเลย
        // แดงหายก็ต่อเมื่อ error หายจริง (เลือกค่าแล้ว) ไม่ใช่แค่เอาเมาส์ไปคลิก
        hasError
          ? "border-destructive focus-within:border-destructive focus-within:ring-destructive/40"
          : "border-input focus-within:border-ring focus-within:ring-ring/50",
        // ใช้ค่าเดียวกับ disabled ของ Input (bg-muted/60 + opacity-50)
        // ไม่งั้นช่องที่มี suffix จะจางคนละระดับกับช่องธรรมดาที่อยู่ข้างกัน
        disabled && "bg-muted/60 opacity-50",
        className,
      )}
      {...props}
    >
      {/* ไอคอนอยู่ในกล่อง ชิดซ้าย (ค่าชิดขวา suffix ชิดขวาสุด) — ที่เดียวที่ว่าง
            เสมอ · ข้อความอยู่ใน tooltip แบบเดียวกับ InputAmount/FieldInput
            ไม่ห้อยใต้ช่อง เพราะแถวในตารางจะสูงไม่เท่ากัน */}
      {!!errorMessage && (
        <CircleAlert
          aria-hidden="true"
          className="text-destructive ml-2 size-4 shrink-0"
        />
      )}
      {children}
    </div>
  );

  // Tooltip ครอบไว้เสมอ ให้เฉพาะ TooltipContent เป็นตัวที่โผล่/หาย — ของเดิม
  // สลับทั้งก้อนระหว่าง `<div>` เปล่ากับ `<TooltipProvider>` ตาม errorMessage
  // React เห็น type คนละตัวก็ unmount subtree ทิ้งแล้ว mount ใหม่ = `<input>`
  // ข้างในเป็นคนละ node → **โฟกัสหลุดกลางพิมพ์** ทันทีที่ error โผล่ ซึ่งเป็น
  // จังหวะที่คนกำลังพิมพ์แก้พอดี (เจอที่ช่องยอดลดหนี้ของ CN · ช่องจำนวนคืน ·
  // requested/approved ของ PR ก็โดนเหมือนกัน)
  return (
    <InputSuffixContext.Provider value={ctx}>
      <TooltipProvider>
        <Tooltip delayDuration={100}>
          {/* asChild ต้องครอบ <div> ตรงๆ — ถ้าเอา Provider ไว้ข้างใน Radix จะ clone
              handler ใส่ Provider ที่ไม่ใช่ DOM element แล้ว tooltip เงียบสนิท */}
          <TooltipTrigger asChild>{box}</TooltipTrigger>
          {!!errorMessage && (
            <TooltipContent
              side="top"
              align="end"
              className="bg-background text-destructive [&>svg]:fill-background [&>svg]:text-border border px-3 py-2 text-xs font-semibold"
            >
              {errorMessage}
            </TooltipContent>
          )}
        </Tooltip>
      </TooltipProvider>
    </InputSuffixContext.Provider>
  );
}

/**
 * Input control ทางซ้ายของ InputSuffixField — ถอด border/shadow/ring ออก
 * (visual border จัดการที่กล่อง) ชิดขวา text-xs เต็มความสูงกล่อง
 *
 * รับ error/disabled จาก context ของ InputSuffixField อัตโนมัติ (override ผ่าน
 * props ได้) รองรับ spread `{...register(...)}` ของ react-hook-form ตรงๆ
 * เพราะ ref/onChange/onBlur/name ถูก forward ครบ
 *
 * @param props - props ของ input (รวม ref จาก register)
 * @returns JSX element input
 */
function InputSuffixInput({
  className,
  disabled,
  "aria-invalid": ariaInvalid,
  ...props
}: React.ComponentProps<typeof Input>) {
  const ctx = React.useContext(InputSuffixContext);
  return (
    <Input
      data-slot="input-suffix-input"
      disabled={disabled ?? ctx.disabled}
      aria-invalid={ariaInvalid ?? ctx.error}
      className={cn(
        "h-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-2 text-right text-xs shadow-none focus-visible:ring-0 disabled:bg-transparent disabled:opacity-100",
        className,
      )}
      {...props}
    />
  );
}

/**
 * เวอร์ชัน "จำนวน" ของ InputSuffixInput — ใช้กับช่อง qty ทุกตัวที่มีหน่วยต่อท้าย
 * (requested / approved / received / foc / issued ฯลฯ)
 *
 * ต่างจาก InputSuffixInput เปล่า ๆ ตรงที่ตั้ง type/inputMode/step ให้ครบและกัน
 * ทศนิยมเกินเพดานให้เอง — เขียนเองทีละที่แล้วลืม `step` เมื่อไหร่ เบราว์เซอร์จะตี
 * ค่าอย่าง 2.5 เป็นค่าไม่ถูกต้องทันที (ดู `qty-decimals`)
 *
 * @param decimals - เพดานทศนิยม (default `DEFAULT_QTY_DECIMALS`; ส่ง `useUnitDecimals(...)` เข้ามาเพื่อใช้ค่าจริงของหน่วย)
 * @returns JSX element input จำนวน
 * @example
 * ```tsx
 * <InputSuffixField error={!!err}>
 *   <InputSuffixQty {...register("received_qty", { valueAsNumber: true })} />
 *   <InputSuffixAddon><LookupProductUnit … /></InputSuffixAddon>
 * </InputSuffixField>
 * ```
 */
function InputSuffixQty({
  decimals = DEFAULT_QTY_DECIMALS,
  onChange,
  ...props
}: Omit<
  React.ComponentProps<typeof InputSuffixInput>,
  "type" | "step" | "inputMode"
> & { decimals?: number }) {
  return (
    <InputSuffixInput
      type="number"
      inputMode="decimal"
      step={QTY_STEP}
      min={0}
      {...props}
      onChange={(e) => {
        capQtyDecimals(e.currentTarget, decimals);
        onChange?.(e);
      }}
    />
  );
}

function InputSuffixAmount({
  className,
  disabled,
  ...props
}: React.ComponentProps<typeof InputAmount>) {
  const ctx = React.useContext(InputSuffixContext);
  return (
    <InputAmount
      data-slot="input-suffix-input"
      disabled={disabled ?? ctx.disabled}
      className={cn(
        "h-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-2 text-right text-xs shadow-none focus-visible:ring-0 disabled:bg-transparent disabled:opacity-100",
        className,
      )}
      {...props}
    />
  );
}

/**
 * Slot ทางขวาของ InputSuffixField สำหรับ suffix (unit lookup / currency select /
 * ข้อความ เช่น "kg", "THB") — มี divider เส้นตั้งคั่นด้านซ้ายในตัว, shrink-0
 *
 * ตัว control ภายในควรเป็นแบบไร้ border ให้กลืนกับกล่อง (ดูตัวอย่างใน
 * InputSuffixField) กรณีไม่ต้องการเส้นคั่นส่ง divider={false}
 *
 * @param divider - แสดงเส้นคั่นด้านซ้าย (default true)
 * @param className - class เสริมของ slot
 * @returns JSX element ของ slot ขวา
 * @example
 * ```tsx
 * <InputSuffixAddon><span className="px-2 text-xs">THB</span></InputSuffixAddon>
 * ```
 */
function InputSuffixAddon({
  className,
  divider = true,
  children,
  ...props
}: React.ComponentProps<"div"> & { divider?: boolean }) {
  return (
    <div
      data-slot="input-suffix-addon"
      className={cn("flex h-full shrink-0 items-center", className)}
      {...props}
    >
      {divider && (
        <div className="bg-border h-4 w-px shrink-0" aria-hidden="true" />
      )}
      {children}
    </div>
  );
}

/**
 * เวอร์ชัน plain text (view mode) ของ InputSuffixField — แสดง "ค่า" + "suffix"
 * เป็นข้อความอ่านอย่างเดียว ชิดขวา ให้ล้อกับ layout ของกล่อง input
 *
 * เป็น presentational ล้วน: ผู้เรียก format ค่ามาเอง (เช่น Number(qty) || 0,
 * formatCurrency(amount)) และ resolve suffix เอง (ชื่อหน่วยจาก product units /
 * currency code) suffix เว้นได้ (เช่นช่องราคาที่ไม่มีหน่วยต่อท้าย)
 *
 * @param value - ส่วนค่า (format มาแล้ว) แสดงตัวหนา tabular-nums
 * @param suffix - suffix ต่อท้าย (unit / currency) แสดง muted; เว้น/ว่าง → ไม่แสดง
 * @param className - class เสริมของ wrapper (เช่นความกว้างให้ตรงกับกล่อง input)
 * @param valueClassName - override สไตล์ส่วนค่า (เช่น font/size/สี ของ total เด่น)
 * @param suffixClassName - override สไตล์ส่วน suffix (เช่นขนาดตัวอักษร)
 * @returns JSX element ข้อความ
 * @example
 * ```tsx
 * <InputSuffixPlain className="w-44" value={Number(qty) || 0} suffix={unitName} />
 * <InputSuffixPlain value={formatCurrency(total)} suffix={code}
 *   valueClassName="text-base font-semibold" />
 * ```
 */
function InputSuffixPlain({
  value,
  suffix,
  className,
  valueClassName,
  suffixClassName,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & {
  value: React.ReactNode;
  suffix?: React.ReactNode;
  valueClassName?: string;
  suffixClassName?: string;
}) {
  return (
    <span
      data-slot="input-suffix-plain"
      className={cn("shrink-0 text-right text-xs whitespace-nowrap", className)}
      {...props}
    >
      <span
        className={cn(
          "text-foreground font-medium tabular-nums",
          valueClassName,
        )}
      >
        {value}
      </span>
      {suffix ? (
        <span
          className={cn(
            "text-muted-foreground ml-1 font-normal",
            suffixClassName,
          )}
        >
          {suffix}
        </span>
      ) : null}
    </span>
  );
}

export {
  InputSuffixField,
  InputSuffixInput,
  InputSuffixQty,
  InputSuffixAmount,
  InputSuffixAddon,
  InputSuffixPlain,
};
