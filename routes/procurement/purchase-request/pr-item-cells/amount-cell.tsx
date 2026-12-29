import { useWatch, type Control } from "react-hook-form";
import { memo, type ReactNode } from "react";
import { formatCurrency } from "@/lib/currency-utils";
import {
  InputSuffixAddon,
  InputSuffixField,
  InputSuffixInput,
} from "@/components/ui/input/input-suffix";
import type { PrFormValues } from "../pr-form-schema";
import { useIsRowLocked } from "./helpers";
import { HiddenValue } from "@/components/share/hidden-value";
import {
  BASE_AMOUNT_FIELD_CLASS,
  BaseAmountLine,
} from "../../shared/base-amount-line";

export const AmountCell = memo(function AmountCell({
  control,
  index,
  currencySlot,
  isDisabled,
  isHidden,
}: {
  control: Control<PrFormValues>;
  index: number;
  currencySlot?: ReactNode;
  isDisabled?: boolean;
  /** stage ซ่อน `total_price` — ขึ้น badge แทนยอด (ยอดในฟอร์มเป็น 0 ปลอมจาก null) */
  isHidden?: boolean;
}) {
  "use no memo";
  const totalPrice =
    useWatch({ control, name: `items.${index}.total_price` }) ?? 0;
  const exchangeRate =
    useWatch({ control, name: `items.${index}.exchange_rate` }) ?? 1;
  const currencyId = useWatch({ control, name: `items.${index}.currency_id` });
  const isRowLocked = useIsRowLocked(control, index);
  const amountText = formatCurrency(Number(totalPrice));

  // currency เลือกได้เมื่อฟอร์มยังแก้ได้และ row ไม่ถูก lock (ตรงกับ CurrencyCell)
  const currencySelectable = !isDisabled && !isRowLocked;

  if (isHidden) {
    return (
      <div className="flex items-center justify-end gap-1.5">
        <HiddenValue />
        <span className="text-muted-foreground">{currencySlot}</span>
      </div>
    );
  }

  const baseLine = (
    <BaseAmountLine
      amount={totalPrice}
      rate={exchangeRate}
      currencyId={currencyId}
    />
  );

  // ยอดคำนวณ read-only เสมอ (กรอกไม่ได้). currency เลือกได้ → ใช้กล่อง InputSuffix
  // โดยยอดเป็น bg-muted (สื่อว่ากรอกไม่ได้) แต่ currencySlot ยังเลือกได้;
  // เลือกไม่ได้ → plain text ทั้งแถว
  if (!currencySelectable) {
    return (
      <div className="flex flex-col items-end gap-0.5">
        <div className="flex items-center justify-end gap-1.5">
          <span className="font-semibold tabular-nums">{amountText}</span>
          <span className="text-muted-foreground">{currencySlot}</span>
        </div>
        {baseLine}
      </div>
    );
  }

  return (
    <div className={BASE_AMOUNT_FIELD_CLASS}>
      <InputSuffixField className="w-full">
        <InputSuffixInput
          readOnly
          tabIndex={-1}
          value={amountText}
          className="bg-muted cursor-default font-semibold tabular-nums"
        />
        <InputSuffixAddon>{currencySlot}</InputSuffixAddon>
      </InputSuffixField>
      {baseLine}
    </div>
  );
});
