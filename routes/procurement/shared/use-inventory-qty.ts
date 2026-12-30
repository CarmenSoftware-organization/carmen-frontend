import { useProductUnits, type ProductUnit } from "@/hooks/use-product-units";
import { useProfile } from "@/hooks/use-profile";
import { findInventoryUnit, toInventoryQty } from "./inventory-qty";

export interface InventoryUnitSource {
  readonly productId?: string | null;
  readonly unitId?: string | null;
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
 * ตัวแปลงจำนวนจากหน่วยของเอกสารเป็นข้อความ inventory unit เช่น "60 BTL"
 *
 * @returns undefined เมื่อหา inventory unit หรือตัวคูณไม่ได้
 */
export function useInventoryQty({
  productId,
  unitId,
  fallbackUnit,
  resolveFactor,
}: InventoryUnitSource) {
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
  if (!unitId || !inventoryUnitName) return undefined;

  const isInventoryUnit = unitId === inventoryUnit?.id;
  const resolved = resolveFactor
    ? resolveFactor(units)
    : units.find((u) => u.id === unitId)?.conversion;
  const factor = isInventoryUnit ? 1 : resolved;
  if (factor === undefined || !(factor > 0)) return undefined;

  const formatter = new Intl.NumberFormat(
    defaultBu?.config?.quantity_format?.locales ?? "en-US",
    { maximumFractionDigits: 2 },
  );
  return {
    isInventoryUnit,
    format: (qty: number) =>
      `${formatter.format(toInventoryQty(qty, factor))} ${inventoryUnitName}`,
  };
}
