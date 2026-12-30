import { useWatch, type Control } from "react-hook-form";
import type { GrnFormValues } from "../grn-form-schema";
import { resolveUnitFactor } from "../../shared/inventory-qty";
import { InventoryQtyLine } from "../../shared/inventory-qty-line";

/** จำนวนตาม inventory unit ของ GRN — ตัวคูณเรียงตามที่บันทึก/PO/master (ดู `resolveUnitFactor`) */
export function InventoryQtySub({
  control,
  index,
  qtyField,
  disabled,
}: {
  control: Control<GrnFormValues>;
  index: number;
  qtyField: "received_qty" | "foc_qty";
  disabled: boolean;
}) {
  "use no memo";
  const role = qtyField === "received_qty" ? "received" : "foc";
  const base = `items.${index}` as const;
  const [
    productId,
    rawQty,
    unitId,
    storedUnitId,
    storedFactor,
    poUnitId,
    poFactor,
  ] = useWatch({
    control,
    name: [
      `${base}.product_id`,
      `${base}.${qtyField}`,
      `${base}.${role}_unit_id`,
      `${base}.stored_${role}_unit_id`,
      `${base}.${role}_unit_conversion_factor`,
      `${base}.po_unit_id`,
      `${base}.po_unit_factor`,
    ] as const,
  });

  return (
    <InventoryQtyLine
      productId={productId}
      unitId={unitId}
      qty={rawQty}
      resolveFactor={(units) =>
        resolveUnitFactor({
          unitId: unitId ?? "",
          readOnly: disabled,
          stored: { unitId: storedUnitId, factor: Number(storedFactor) },
          po: { unitId: poUnitId, factor: poFactor },
          units,
        })
      }
    />
  );
}
