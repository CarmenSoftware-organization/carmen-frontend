import { memo, useEffect } from "react";
import { useWatch, type Control, type UseFormReturn } from "react-hook-form";
import { formatCurrency } from "@/lib/currency-utils";
import type { PoFormValues } from "../po-form-schema";
import { computeItemPricing } from "../po-item-pricing";
import { HiddenValue } from "@/components/share/hidden-value";
import {
  BASE_AMOUNT_FIELD_CLASS,
  BaseAmountLine,
} from "../../shared/base-amount-line";

export const ComputedPricingCell = function ComputedPricingCell({
  control,
  index,
  field: displayField,
  isHidden = false,
  useStored = false,
  editable = false,
}: {
  control: Control<PoFormValues>;
  index: number;
  field:
    | "sub_total_price"
    | "discount_amount"
    | "net_amount"
    | "tax_amount"
    | "total_price";
  /** stage ซ่อน `total_price` — badge แทนยอด (ยอดในฟอร์มเป็น 0 ปลอมจาก null) */
  isHidden?: boolean;
  /** ราคาต่อหน่วยถูกซ่อน — โชว์ยอดที่ backend ส่งมา ไม่คำนวณจากราคา 0 ปลอม */
  useStored?: boolean;
  /** แถวอยู่ในโหมดแก้ (เซลล์จัดกึ่งกลางแนวตั้ง) — ยอดต้องอยู่แนวเดียวกับช่องกรอก */
  editable?: boolean;
}) {
  "use no memo";
  const item = useWatch({ control, name: `items.${index}` });
  const [rate, currencyId] = useWatch({
    control,
    name: ["exchange_rate", "currency_id"] as const,
  });
  const { subtotal, discountAmount, netAmount, taxAmount, totalPrice } =
    computeItemPricing(item);
  const values = useStored
    ? {
        sub_total_price: Number(item?.sub_total_price) || 0,
        discount_amount: Number(item?.discount_amount) || 0,
        net_amount: Number(item?.net_amount) || 0,
        tax_amount: Number(item?.tax_amount) || 0,
        total_price: Number(item?.total_price) || 0,
      }
    : {
        sub_total_price: subtotal,
        discount_amount: discountAmount,
        net_amount: netAmount,
        tax_amount: taxAmount,
        total_price: totalPrice,
      };
  if (isHidden) {
    return (
      <span className="flex justify-end">
        <HiddenValue />
      </span>
    );
  }
  const amount = (
    <span className="block text-right tabular-nums">
      {formatCurrency(values[displayField])}
    </span>
  );
  if (displayField !== "total_price") return amount;
  return (
    <div className={editable ? BASE_AMOUNT_FIELD_CLASS : undefined}>
      {amount}
      <BaseAmountLine
        amount={values.total_price}
        rate={rate}
        currencyId={currencyId}
      />
    </div>
  );
};

export const PoItemComputedSync = memo(function PoItemComputedSync({
  control,
  form,
  index,
  skip = false,
}: {
  control: Control<PoFormValues>;
  form: UseFormReturn<PoFormValues>;
  index: number;
  /** ราคาถูก stage ซ่อน — ห้ามคำนวณ/เขียนยอดกลับจาก null ที่กลายเป็น 0 */
  skip?: boolean;
}) {
  "use no memo";
  const item = useWatch({ control, name: `items.${index}` });
  const {
    subtotal,
    discountAmount,
    netAmount,
    taxAmount,
    totalPrice,
    baseQty,
  } = computeItemPricing(item);

  useEffect(() => {
    if (skip) return;
    // ห้ามเขียน order_qty กลับ — ตั้งแต่แถวหนึ่ง = คลังเดียว มันเป็น **ช่องที่ผู้ใช้
    // กรอก** ไม่ใช่ค่า derived จากผลรวม locations เหมือนเดิม เขียนทับทุก keystroke
    // = สู้กับ input ที่ register ไว้ที่ field เดียวกัน (โฟกัส/เคอร์เซอร์หลุด)
    form.setValue(`items.${index}.sub_total_price`, subtotal);
    form.setValue(`items.${index}.discount_amount`, discountAmount);
    form.setValue(`items.${index}.net_amount`, netAmount);
    form.setValue(`items.${index}.tax_amount`, taxAmount);
    form.setValue(`items.${index}.total_price`, totalPrice);
    form.setValue(`items.${index}.base_qty`, baseQty);
  }, [
    form,
    index,
    subtotal,
    discountAmount,
    netAmount,
    taxAmount,
    totalPrice,
    baseQty,
    skip,
  ]);

  return null;
});
