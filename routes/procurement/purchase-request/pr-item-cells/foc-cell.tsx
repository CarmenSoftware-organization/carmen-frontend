import { useWatch, type UseFormReturn, type Control } from "react-hook-form";
import { memo } from "react";
import { useTranslations } from "use-intl";
import {
  InputSuffixAddon,
  InputSuffixField,
  InputSuffixQty,
} from "@/components/ui/input/input-suffix";
import { cn } from "@/lib/utils";
import { useQuantityFormatter } from "@/hooks/use-number-formatter";
import { useUnitDecimals } from "@/hooks/use-product-units";
import type { PrFormValues } from "../pr-form-schema";
import { useIsRowLocked, WatchedProductUnit, QtyUnitPlain } from "./helpers";
import { INVENTORY_QTY_FIELD_CLASS } from "../../shared/inventory-qty-line";
import { InventoryQtySub } from "./inventory-qty-sub";
import { coerceNumberInput } from "@/lib/form-helpers";

export const FocCell = memo(function FocCell({
  control,
  form,
  index,
  isQtyDisabled,
  isUnitDisabled,
}: {
  control: Control<PrFormValues>;
  form: UseFormReturn<PrFormValues>;
  index: number;
  isQtyDisabled: boolean;
  isUnitDisabled: boolean;
}) {
  "use no memo";
  const tfl = useTranslations("field");
  const qty = useWatch({ control, name: `items.${index}.foc_qty` });
  const isRowLocked = useIsRowLocked(control, index);
  const qtyDisabled = isQtyDisabled || isRowLocked;
  const unitDisabled = isUnitDisabled || isRowLocked;
  const productId =
    useWatch({ control, name: `items.${index}.product_id` }) ?? "";
  const unitId =
    useWatch({ control, name: `items.${index}.foc_unit_id` }) ?? "";
  // ทศนิยมที่กรอกได้มาจาก decimal_place ของหน่วยที่เลือก (master data)
  const decimals = useUnitDecimals(productId, unitId);
  // ตัวเดียวกับที่คุม input — โหมดอ่านจึงแสดงเท่าที่โหมดแก้พิมพ์ได้พอดี
  const formatQty = useQuantityFormatter(decimals);

  if (qtyDisabled && unitDisabled) {
    return (
      <>
        <QtyUnitPlain
          control={control}
          index={index}
          unitField="foc_unit_id"
          value={
            qty === null ? (
              <span className="text-muted-foreground">—</span>
            ) : Number(qty) === 0 ? (
              // FOC เป็น 0 แทบทุกแถว — ตัวหนาเท่าจำนวนที่ขอ/อนุมัติจริงแย่งสายตาเปล่า ๆ
              <span className="text-muted-foreground font-normal">
                {formatQty(qty)}
              </span>
            ) : (
              formatQty(qty)
            )
          }
        />
        <InventoryQtySub control={control} index={index} role="foc" />
      </>
    );
  }

  return (
    <div className={cn("w-full", INVENTORY_QTY_FIELD_CLASS)}>
      <InputSuffixField className="w-full" disabled={qtyDisabled}>
        <InputSuffixQty
          decimals={decimals}
          placeholder={tfl("qty")}
          defaultValue={qty ?? undefined}
          {...form.register(`items.${index}.foc_qty`, {
            setValueAs: coerceNumberInput,
          })}
          onChange={(e) => {
            const n = e.target.valueAsNumber;
            form.setValue(`items.${index}.foc_qty`, Number.isNaN(n) ? 0 : n, {
              shouldDirty: true,
              shouldValidate: true,
            });
          }}
        />
        <InputSuffixAddon>
          <WatchedProductUnit
            control={control}
            index={index}
            unitField="foc_unit_id"
            isDisabled={unitDisabled}
          />
        </InputSuffixAddon>
      </InputSuffixField>
      <InventoryQtySub control={control} index={index} role="foc" />
    </div>
  );
});
