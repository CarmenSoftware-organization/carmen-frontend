import { cn } from "@/lib/utils";
import {
  useFormState,
  useWatch,
  type Control,
  type UseFormReturn,
} from "react-hook-form";
import {
  InputSuffixAddon,
  InputSuffixField,
  InputSuffixPlain,
  InputSuffixQty,
} from "@/components/ui/input/input-suffix";
import { useQuantityFormatter } from "@/hooks/use-number-formatter";
import { useUnitDecimals } from "@/hooks/use-product-units";
import type { PoFormValues } from "../po-form-schema";
import { INVENTORY_QTY_FIELD_CLASS } from "../../shared/inventory-qty-line";
import { InventoryQtySub, ReceivedQtySub } from "./inventory-qty-sub";
import { WatchedProductUnit } from "./unit-cell";
import { coerceNumberInput } from "@/lib/form-helpers";

function useOrderUnitDecimals(control: Control<PoFormValues>, index: number) {
  const productId =
    useWatch({ control, name: `items.${index}.product_id` }) ?? "";
  const unitId =
    useWatch({ control, name: `items.${index}.order_unit_id` }) ?? "";
  return useUnitDecimals(productId, unitId);
}

export const QtyUnitCell = function QtyUnitCell({
  control,
  form,
  index,
  disabled,
  readOnly = false,
  showReceived = true,
}: {
  control: Control<PoFormValues>;
  form: UseFormReturn<PoFormValues>;
  index: number;
  disabled: boolean;
  readOnly?: boolean;
  showReceived?: boolean;
}) {
  "use no memo";
  const qty = useWatch({ control, name: `items.${index}.order_qty` }) ?? 0;
  const { errors } = useFormState({
    control,
    name: `items.${index}.order_qty`,
  });
  const invalid = !!errors.items?.[index]?.order_qty;
  const decimals = useOrderUnitDecimals(control, index);
  const formatQty = useQuantityFormatter(decimals);
  const name = `items.${index}.order_qty` as const;
  const unitName =
    useWatch({ control, name: `items.${index}.order_unit_name` }) ?? "";

  const receivedSubtext = showReceived && (
    <ReceivedQtySub
      control={control}
      index={index}
      role="order"
      fallbackText={(received) => `${formatQty(received)} ${unitName}`}
    />
  );

  if (disabled || readOnly) {
    return (
      <div className="w-full">
        <InputSuffixPlain
          className="w-full"
          value={formatQty(Number(qty))}
          suffix={unitName}
          suffixClassName="text-right"
        />
        <InventoryQtySub control={control} index={index} role="order" />
        {receivedSubtext}
      </div>
    );
  }

  return (
    <div className={cn("w-full", INVENTORY_QTY_FIELD_CLASS)}>
      <InputSuffixField className="w-full" error={invalid}>
        <InputSuffixQty
          decimals={decimals}
          placeholder="0"
          defaultValue={Number(qty)}
          {...form.register(name, { setValueAs: coerceNumberInput })}
          onChange={(e) => {
            const n = e.target.valueAsNumber;
            form.setValue(name, Number.isNaN(n) ? 0 : n, {
              shouldDirty: true,
              shouldValidate: true,
            });
          }}
        />
        <InputSuffixAddon>
          <WatchedProductUnit
            control={control}
            form={form}
            index={index}
            disabled={disabled}
          />
        </InputSuffixAddon>
      </InputSuffixField>
      <InventoryQtySub control={control} index={index} role="order" />
      {receivedSubtext}
    </div>
  );
};

export const OrderSummaryCell = function OrderSummaryCell({
  control,
  index,
}: {
  control: Control<PoFormValues>;
  index: number;
}) {
  "use no memo";
  const qty = useWatch({ control, name: `items.${index}.order_qty` }) ?? 0;
  const unitName =
    useWatch({ control, name: `items.${index}.order_unit_name` }) ?? "";
  const formatQty = useQuantityFormatter(useOrderUnitDecimals(control, index));
  return (
    <InputSuffixPlain
      className="block w-full text-right"
      value={formatQty(Number(qty))}
      suffix={unitName}
      suffixClassName="text-right"
    />
  );
};

export const FocQtyCell = function FocQtyCell({
  control,
  form,
  index,
  disabled,
  readOnly = false,
  showReceived = true,
}: {
  control: Control<PoFormValues>;
  form: UseFormReturn<PoFormValues>;
  index: number;
  disabled: boolean;
  readOnly?: boolean;
  showReceived?: boolean;
}) {
  "use no memo";
  const qty = useWatch({ control, name: `items.${index}.foc_qty` }) ?? 0;
  const productId =
    useWatch({ control, name: `items.${index}.product_id` }) ?? "";
  const focUnitId =
    useWatch({ control, name: `items.${index}.foc_unit_id` }) ?? "";
  const focUnitName =
    useWatch({ control, name: `items.${index}.foc_unit_name` }) ?? "";
  const orderUnitId =
    useWatch({ control, name: `items.${index}.order_unit_id` }) ?? "";
  const orderUnitName =
    useWatch({ control, name: `items.${index}.order_unit_name` }) ?? "";
  const unitName = focUnitName || orderUnitName;
  // ทศนิยมตามหน่วยที่ของแถมใช้จริง ไม่ใช่หน่วยสั่งซื้อ — คนละหน่วยคนละความละเอียด
  const decimals = useUnitDecimals(productId, focUnitId || orderUnitId);
  const formatQty = useQuantityFormatter(decimals);
  const name = `items.${index}.foc_qty` as const;

  const focReceived =
    useWatch({ control, name: `items.${index}.foc_received_qty` }) ?? 0;
  // ไม่ได้สั่งของแถมก็ไม่มีอะไรให้รอรับ — ยกเว้นผู้ขายแถมมาเองและรับเข้าแล้ว
  const hasFoc = Number(qty) > 0 || Number(focReceived) > 0;
  const receivedSubtext = showReceived && hasFoc && (
    <ReceivedQtySub
      control={control}
      index={index}
      role="foc"
      fallbackText={(received) => `${formatQty(received)} ${unitName}`}
    />
  );

  if (disabled || readOnly) {
    return (
      <div className="w-full">
        <InputSuffixPlain
          className="block w-full text-right"
          value={formatQty(Number(qty))}
          suffix={unitName}
          suffixClassName="text-right"
        />
        <InventoryQtySub control={control} index={index} role="foc" />
        {receivedSubtext}
      </div>
    );
  }

  return (
    <div className={cn("w-full", INVENTORY_QTY_FIELD_CLASS)}>
      <InputSuffixField className="w-full">
        <InputSuffixQty
          decimals={decimals}
          placeholder="0"
          defaultValue={Number(qty)}
          {...form.register(name, { setValueAs: coerceNumberInput })}
          onChange={(e) => {
            const n = e.target.valueAsNumber;
            const next = Number.isNaN(n) ? 0 : n;
            form.setValue(name, next, {
              shouldDirty: true,
              shouldValidate: true,
            });
            if (next > 0) {
              form.clearErrors([
                `items.${index}.order_qty`,
                `items.${index}.price`,
              ]);
            }
          }}
        />
        <InputSuffixAddon>
          <WatchedProductUnit
            control={control}
            form={form}
            index={index}
            disabled={disabled}
            unitField="foc"
          />
        </InputSuffixAddon>
      </InputSuffixField>
      <InventoryQtySub control={control} index={index} role="foc" />
      {receivedSubtext}
    </div>
  );
};
