import { useWatch, type Control } from "react-hook-form";
import { CellSub } from "@/components/ui/data-grid/cell-text";
import { useProductUnits } from "@/hooks/use-product-units";
import { useProfile } from "@/hooks/use-profile";
import type { GrnFormValues } from "../grn-form-schema";
import { resolveUnitFactor, toInventoryQty } from "../grn-inventory-qty";

/**
 * บรรทัดเล็กใต้จำนวน "= 60 BTL" — จำนวนที่แปลงเป็น inventory unit แล้ว
 *
 * ไม่แสดงเมื่อหน่วยเป็น inventory unit อยู่แล้ว ไม่มีจำนวน หรือหาตัวคูณไม่ได้
 */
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
  const { defaultBu } = useProfile();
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
  const { data: units = [] } = useProductUnits(productId || undefined);

  // แถวแรกของ API คือ inventory unit ของสินค้าเสมอ
  const inventoryUnit = units[0];
  const qty = Number(rawQty);
  if (!unitId || !inventoryUnit?.name || unitId === inventoryUnit.id)
    return null;
  if (!(qty > 0)) return null;

  const factor = resolveUnitFactor({
    unitId,
    readOnly: disabled,
    stored: { unitId: storedUnitId, factor: Number(storedFactor) },
    po: { unitId: poUnitId, factor: poFactor },
    units,
  });
  if (factor === undefined) return null;

  const formatted = new Intl.NumberFormat(
    defaultBu?.config?.quantity_format?.locales ?? "en-US",
    { maximumFractionDigits: 2 },
  ).format(toInventoryQty(qty, factor));

  return (
    <CellSub className="text-right tabular-nums">
      = {formatted} {inventoryUnit.name}
    </CellSub>
  );
}
