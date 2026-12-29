import { useWatch, type UseFormReturn } from "react-hook-form";
import { formatCurrency } from "@/lib/currency-utils";
import type { GrnFormValues } from "../grn-form-schema";
import { useGrnItemLine } from "./use-grn-item-line";
import {
  BASE_AMOUNT_FIELD_CLASS,
  BaseAmountLine,
} from "../../shared/base-amount-line";

export function GrnAmountCell({
  form,
  index,
  field,
  bold,
  editable = false,
}: {
  form: UseFormReturn<GrnFormValues>;
  index: number;
  field: "subtotal" | "netAmount" | "totalPrice";
  bold?: boolean;
  /** แถวอยู่ในโหมดแก้ (เซลล์จัดกึ่งกลางแนวตั้ง) — ยอดต้องอยู่แนวเดียวกับช่องกรอก */
  editable?: boolean;
}) {
  "use no memo";
  const line = useGrnItemLine(form, index);
  const [rate, currencyId] = useWatch({
    control: form.control,
    name: ["exchange_rate", "currency_id"] as const,
  });
  const amount = (
    <span
      className={
        bold
          ? "text-foreground block text-right text-xs font-semibold tabular-nums"
          : "text-foreground block text-right text-xs font-medium tabular-nums"
      }
    >
      {formatCurrency(line[field])}
    </span>
  );
  if (field !== "totalPrice") return amount;
  return (
    <div className={editable ? BASE_AMOUNT_FIELD_CLASS : undefined}>
      {amount}
      <BaseAmountLine
        amount={line.totalPrice}
        rate={rate}
        currencyId={currencyId}
      />
    </div>
  );
}
