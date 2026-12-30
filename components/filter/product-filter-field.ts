import type { FilterFieldDef } from "@/types/list-filter";
import type { ParamsDto } from "@/types/params";
import { PRODUCT_ENTITY } from "./entity-sources";

/** key ใน URL ของตัวกรอง "เอกสารที่มีสินค้านี้" — แท็บ History ของสินค้าลิงก์มาด้วย key นี้ */
export const PRODUCT_FILTER_KEY = "product_id";

/**
 * ตัวกรอง "เอกสารที่มีสินค้านี้" ของหน้า list เอกสาร (PR, PO, GRN, CN, SR,
 * Inventory Adjustment, Price List) — เลือกสินค้าได้หลายตัว เหลือเฉพาะใบที่มีบรรทัด
 * ของสินค้าตัวใดตัวหนึ่ง
 *
 * ค่าใน URL เป็น id เปล่าคั่น `,` (`product_id=a,b`) และไม่เข้า `filter=`
 * (`toClause` คืนสตริงว่าง) เพราะ backend รับเป็น query param แยก — ผู้เรียกส่งต่อด้วย
 * `productFilterParam` · ยังได้ chip ชื่อสินค้าพร้อมปุ่มลบ, saved view และ dirty ตามปกติ
 */
export function productFilterField(): FilterFieldDef {
  return {
    key: PRODUCT_FILTER_KEY,
    section: "listView.sectionDocument",
    control: "entity",
    entity: PRODUCT_ENTITY,
    labelKey: "field.product",
    toClause: () => "",
  };
}

/**
 * ค่าตัวกรองสินค้าจาก `useListFilters().values` → ส่วนที่ต่อเข้า params ของ list hook
 *
 * @param values - ค่าตัวกรองทั้งหมดของหน้า
 * @returns `{ product_id }` เมื่อเลือกสินค้าไว้ ไม่งั้น object ว่าง (ไม่ส่ง key เปล่า)
 */
export function productFilterParam(
  values: Record<string, string>,
): Pick<ParamsDto, "product_id"> {
  const value = values[PRODUCT_FILTER_KEY]?.trim();
  return value ? { product_id: value } : {};
}
