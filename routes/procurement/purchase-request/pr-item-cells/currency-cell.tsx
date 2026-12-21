import { useWatch, type UseFormReturn, type Control } from "react-hook-form";
import { memo, useEffect } from "react";
import { useIsBaseCurrency } from "@/hooks/use-is-base-currency";
import { LookupCurrency } from "@/components/lookup/lookup-currency";
import type { PrFormValues } from "../pr-form-schema";
import { useIsRowLocked } from "./helpers";

export const CurrencyCell = memo(function CurrencyCell({
  control,
  form,
  index,
  isDisabled,
  className,
}: {
  control: Control<PrFormValues>;
  form: UseFormReturn<PrFormValues>;
  index: number;
  isDisabled: boolean;
  className?: string;
}) {
  "use no memo";
  const currencyId =
    useWatch({ control, name: `items.${index}.currency_id` }) ?? "";
  const currencyCode =
    useWatch({ control, name: `items.${index}.currency_code` }) ?? "";
  const isRowLocked = useIsRowLocked(control, index);
  const isBase = useIsBaseCurrency()(currencyId);
  const exchangeRate = useWatch({
    control,
    name: `items.${index}.exchange_rate`,
  });
  const readOnly = isDisabled || isRowLocked;

  // สกุลหลัก = เรต 1 เสมอ (ครอบทั้งเปลี่ยนสกุลและโหลดใบเก่า) — cell นี้ render ทุกแถว
  // แม้แถวยังไม่กาง จึงวาง effect ที่นี่ · โหมดดู/แถวล็อกห้าม setValue
  useEffect(() => {
    if (isBase && !readOnly && Number(exchangeRate) !== 1) {
      // dirty เฉพาะเมื่อผู้ใช้เปลี่ยนสกุลเงินของบรรทัดนี้เอง — แก้ตอนโหลดไม่ทำให้ขึ้นเตือนยังไม่บันทึก
      form.setValue(`items.${index}.exchange_rate`, 1, {
        shouldDirty: form.getFieldState(`items.${index}.currency_id`).isDirty,
      });
    }
  }, [isBase, readOnly, exchangeRate, form, index]);

  if (readOnly) {
    return (
      <p className="text-xs font-semibold">
        {currencyCode || <span className="text-muted-foreground">—</span>}
      </p>
    );
  }

  return (
    <LookupCurrency
      value={currencyId}
      onValueChange={(id) =>
        // shouldValidate: ล้างกรอบแดง currency ทันทีที่เลือก
        form.setValue(`items.${index}.currency_id`, id, {
          shouldDirty: true,
          shouldValidate: true,
        })
      }
      onItemChange={(currency) => {
        form.setValue(`items.${index}.currency_code`, currency.code ?? "");
        form.setValue(
          `items.${index}.currency_decimal_places`,
          currency.decimal_places ?? 2,
        );
        // เรตของสกุลใหม่ต้องมาด้วย ไม่งั้นยอดสกุลหลักในแถบสรุปยังคูณเรตของสกุลเก่า
        // (ตั้งค่าเริ่มให้เท่านั้น — แก้มือทีหลังได้ที่แถวขยาย) เหมือน PO/CN/GRN
        form.setValue(
          `items.${index}.exchange_rate`,
          currency.exchange_rate ?? 1,
        );
      }}
      disableTooltip
      size="sm"
      className={
        className ??
        "h-full rounded-none border-0 bg-transparent px-2 text-xs shadow-none hover:bg-transparent focus-visible:ring-0"
      }
    />
  );
});
