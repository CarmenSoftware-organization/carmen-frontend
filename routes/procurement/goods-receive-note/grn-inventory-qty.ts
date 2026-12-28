import type { ProductUnit } from "@/hooks/use-product-units";

interface FactorOfUnit {
  readonly unitId?: string | null;
  readonly factor?: number;
}

export interface UnitFactorSources {
  readonly unitId: string;
  /** ช่องแก้ไม่ได้ — เชื่อตัวคูณที่บันทึกในใบก่อน ให้ตรงกับที่ลงสต๊อก */
  readonly readOnly: boolean;
  readonly stored?: FactorOfUnit;
  readonly po?: FactorOfUnit;
  readonly units: readonly ProductUnit[];
}

/**
 * ตัวคูณจากหน่วยที่เลือกไปเป็น inventory unit
 *
 * ช่องที่แก้ได้เรียง PO → master → ค่าที่บันทึก ตาม `enrichConversionFactors` ของ backend
 * (backend ทิ้งตัวคูณที่ client ส่งแล้วหาใหม่) เลขที่เห็นจึงตรงกับที่จะบันทึก
 * @returns ตัวคูณ หรือ undefined เมื่อหาไม่ได้ — ห้ามเดาเป็น 1
 */
export function resolveUnitFactor({
  unitId,
  readOnly,
  stored,
  po,
  units,
}: UnitFactorSources): number | undefined {
  const ofUnit = (source?: FactorOfUnit) =>
    source?.unitId === unitId ? source.factor : undefined;
  const master = units.find((u) => u.id === unitId)?.conversion;
  const candidates = readOnly
    ? [ofUnit(stored), ofUnit(po), master]
    : [ofUnit(po), master, ofUnit(stored)];
  return candidates.find((factor) => factor != null && factor > 0);
}

/** ปัด 2 ตำแหน่งเท่ากับ `calcBaseQty` ของ backend */
export function toInventoryQty(qty: number, factor: number): number {
  return Math.round(qty * factor * 100) / 100;
}
