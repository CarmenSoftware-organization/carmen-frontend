import { CellSub } from "@/components/ui/data-grid/cell-text";
import { useInventoryQty, type InventoryUnitSource } from "./use-inventory-qty";

/**
 * ครอบช่องกรอกจำนวนในโหมดแก้ที่มี `InventoryQtyLine` เป็นลูกตรง
 *
 * โหมดแก้จัดเซลล์กึ่งกลางแนวตั้ง — เว้นบนเท่าบรรทัดเล็กใต้ช่อง (15px) ช่องกรอกจึงอยู่
 * แนวเดียวกับคอลัมน์อื่นในแถว
 */
export const INVENTORY_QTY_FIELD_CLASS = "has-[>[data-slot=cell-sub]]:pt-3.75";

/**
 * บรรทัดเล็กใต้จำนวน "= 60 BTL" — จำนวนที่แปลงเป็น inventory unit แล้ว
 *
 * ไม่แสดงเมื่อหน่วยเป็น inventory unit อยู่แล้ว ไม่มีจำนวน หรือหาตัวคูณไม่ได้
 */
export function InventoryQtyLine({
  qty: rawQty,
  ...source
}: InventoryUnitSource & { readonly qty: unknown }) {
  const inventory = useInventoryQty(source);
  const qty = Number(rawQty);
  if (!inventory || inventory.isInventoryUnit || !(qty > 0)) return null;

  return (
    <CellSub className="text-right tabular-nums">
      = {inventory.format(qty)}
    </CellSub>
  );
}
