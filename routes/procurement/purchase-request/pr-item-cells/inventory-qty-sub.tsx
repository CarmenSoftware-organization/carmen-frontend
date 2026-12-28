import { useWatch, type Control } from "react-hook-form";
import type { PrFormValues } from "../pr-form-schema";
import { InventoryQtyLine } from "../../shared/inventory-qty-line";

/** จำนวนตาม inventory unit ใต้จำนวนที่ขอ / อนุมัติ / ของแถม */
export function InventoryQtySub({
  control,
  index,
  role,
}: {
  control: Control<PrFormValues>;
  index: number;
  role: "requested" | "approved" | "foc";
}) {
  "use no memo";
  const base = `items.${index}` as const;
  const [productId, qty, unitId, inventoryUnitId, inventoryUnitName] = useWatch(
    {
      control,
      name: [
        `${base}.product_id`,
        `${base}.${role}_qty`,
        `${base}.${role}_unit_id`,
        `${base}.inventory_unit_id`,
        `${base}.inventory_unit_name`,
      ] as const,
    },
  );
  return (
    <InventoryQtyLine
      productId={productId}
      unitId={unitId}
      qty={qty}
      fallbackUnit={{ id: inventoryUnitId, name: inventoryUnitName }}
    />
  );
}
