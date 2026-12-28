import { CellSub } from "@/components/ui/data-grid/cell-text";
import { useProductUnits, type ProductUnit } from "@/hooks/use-product-units";
import { useProfile } from "@/hooks/use-profile";
import { findInventoryUnit, toInventoryQty } from "./inventory-qty";

/**
 * ครอบช่องกรอกจำนวนในโหมดแก้ที่มี `InventoryQtyLine` เป็นลูกตรง
 *
 * โหมดแก้จัดเซลล์กึ่งกลางแนวตั้ง — เว้นบนเท่าบรรทัดเล็กใต้ช่อง (15px) ช่องกรอกจึงอยู่
 * แนวเดียวกับคอลัมน์อื่นในแถว
 */
export const INVENTORY_QTY_FIELD_CLASS = "has-[>[data-slot=cell-sub]]:pt-3.75";

interface InventoryQtyLineProps {
  readonly productId?: string | null;
  readonly unitId?: string | null;
  readonly qty: unknown;
  /** inventory unit ที่เอกสารส่งมา — ใช้เมื่อดูจากรายการหน่วยของสินค้าแล้วแยกไม่ออก */
  readonly fallbackUnit?: {
    readonly id?: string | null;
    readonly name?: string | null;
  };
  /** วิธีหาตัวคูณ — ไม่ส่ง = ใช้ `conversion` ปัจจุบันของสินค้า */
  readonly resolveFactor?: (
    units: readonly ProductUnit[],
  ) => number | undefined;
}

/**
 * บรรทัดเล็กใต้จำนวน "= 60 BTL" — จำนวนที่แปลงเป็น inventory unit แล้ว
 *
 * ไม่แสดงเมื่อหน่วยเป็น inventory unit อยู่แล้ว ไม่มีจำนวน หรือหาตัวคูณไม่ได้
 */
export function InventoryQtyLine({
  productId,
  unitId,
  qty: rawQty,
  fallbackUnit,
  resolveFactor,
}: InventoryQtyLineProps) {
  const { defaultBu } = useProfile();
  const { data: units = [] } = useProductUnits(productId || undefined);

  // หน่วยจากเอกสารเชื่อได้เมื่อมี id และสินค้าไม่ได้บอกว่าตัวคูณไม่ใช่ 1 — PO บางทางเก็บ
  // หน่วยสั่งซื้อไว้ใน base_unit ถ้าเชื่อเลยจะขึ้นชื่อหน่วยผิด
  const fallbackMaster = units.find((u) => u.id === fallbackUnit?.id);
  const trustedFallback =
    fallbackUnit?.id && (fallbackMaster?.conversion ?? 1) === 1
      ? fallbackUnit
      : undefined;
  const inventoryUnit = findInventoryUnit(units) ?? trustedFallback;
  const inventoryUnitName = inventoryUnit?.name || fallbackMaster?.name;
  const qty = Number(rawQty);
  if (!unitId || !inventoryUnitName || unitId === inventoryUnit?.id)
    return null;
  if (!(qty > 0)) return null;

  const factor = resolveFactor
    ? resolveFactor(units)
    : units.find((u) => u.id === unitId)?.conversion;
  if (factor === undefined || !(factor > 0)) return null;

  const formatted = new Intl.NumberFormat(
    defaultBu?.config?.quantity_format?.locales ?? "en-US",
    { maximumFractionDigits: 2 },
  ).format(toInventoryQty(qty, factor));

  return (
    <CellSub className="text-right tabular-nums">
      = {formatted} {inventoryUnitName}
    </CellSub>
  );
}
