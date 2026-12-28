import { useWatch, type Control } from "react-hook-form";
import type { PoFormValues } from "../po-form-schema";
import { InventoryQtyLine } from "../../shared/inventory-qty-line";

/**
 * จำนวนตาม inventory unit ใต้จำนวนที่สั่ง / ของแถม
 *
 * ไม่อ่าน `order_unit_conversion_factor` ในฟอร์ม — backend ที่ยังไม่ส่งค่านี้มา
 * ทำให้ฟอร์มของใบเดิมเป็น 1 เสมอ
 */
export function InventoryQtySub({
  control,
  index,
  role,
}: {
  control: Control<PoFormValues>;
  index: number;
  role: "order" | "foc";
}) {
  "use no memo";
  const base = `items.${index}` as const;
  const [productId, qty, orderUnitId, focUnitId, baseUnitId, baseUnitName] =
    useWatch({
      control,
      name: [
        `${base}.product_id`,
        `${base}.${role}_qty`,
        `${base}.order_unit_id`,
        `${base}.foc_unit_id`,
        `${base}.base_unit_id`,
        `${base}.base_unit_name`,
      ] as const,
    });
  return (
    <InventoryQtyLine
      productId={productId}
      // ใบเดิมไม่มีหน่วยของแถมส่งมา — ใช้หน่วยสั่งซื้อเหมือนชื่อหน่วยที่ `FocQtyCell` แสดง
      unitId={role === "foc" ? focUnitId || orderUnitId : orderUnitId}
      qty={qty}
      fallbackUnit={{ id: baseUnitId, name: baseUnitName }}
    />
  );
}
