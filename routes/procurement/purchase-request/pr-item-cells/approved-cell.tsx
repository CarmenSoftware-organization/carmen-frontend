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

export const ApprovedCell = memo(function ApprovedCell({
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
  const qty = useWatch({ control, name: `items.${index}.approved_qty` });
  const isRowLocked = useIsRowLocked(control, index);
  const qtyDisabled = isQtyDisabled || isRowLocked;
  const unitDisabled = isUnitDisabled || isRowLocked;
  const productId =
    useWatch({ control, name: `items.${index}.product_id` }) ?? "";
  const unitId =
    useWatch({ control, name: `items.${index}.approved_unit_id` }) ?? "";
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
          unitField="approved_unit_id"
          value={
            qty === null ? (
              <span className="text-muted-foreground">—</span>
            ) : (
              formatQty(qty)
            )
          }
        />
        <InventoryQtySub control={control} index={index} role="approved" />
      </>
    );
  }

  return (
    <div className={cn("w-full", INVENTORY_QTY_FIELD_CLASS)}>
      <InputSuffixField
        className="w-full"
        disabled={qtyDisabled}
        // errorMessage ไม่ใช่ error — boolean ได้แค่กรอบแดงเปล่า ๆ ส่วน string
        // ได้ไอคอนเตือน + tooltip บอกเหตุผลด้วย ซึ่งจำเป็นตั้งแต่มีกฎ "ขอ 0 ได้
        // ก็ต่อเมื่อมี FOC" เพราะทางแก้อยู่คนละคอลัมน์ ไม่มีทางเดาเองได้
        errorMessage={
          form.formState.errors.items?.[index]?.approved_qty?.message
        }
      >
        <InputSuffixQty
          decimals={decimals}
          placeholder={tfl("qty")}
          defaultValue={qty ?? undefined}
          {...form.register(`items.${index}.approved_qty`, {
            setValueAs: coerceNumberInput,
          })}
          onChange={(e) => {
            const n = e.target.valueAsNumber;
            form.setValue(
              `items.${index}.approved_qty`,
              Number.isNaN(n) ? 0 : n,
              {
                shouldDirty: true,
                shouldValidate: true,
              },
            );
          }}
        />
        <InputSuffixAddon>
          <WatchedProductUnit
            control={control}
            index={index}
            unitField="approved_unit_id"
            isDisabled={unitDisabled}
          />
        </InputSuffixAddon>
      </InputSuffixField>
      <InventoryQtySub control={control} index={index} role="approved" />
    </div>
  );
});
