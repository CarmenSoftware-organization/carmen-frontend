import { PERMISSIONS, type Permission } from "@/constant/permissions";
import { NODE_TYPE, type CategoryNode } from "@/types/category";

/**
 * คีย์สิทธิ์ต่อชั้นของต้นไม้ — หน้าเดียว แต่แต่ละชั้นยิงคนละ endpoint
 * (product-categories / product-sub-categories / product-item-groups) และ API
 * ตรวจคีย์แยกกัน ปุ่มจึงต้องเช็คคีย์ของชั้นที่มันจะเขียนจริง
 */
const NODE_PERMISSIONS = {
  [NODE_TYPE.CATEGORY]: PERMISSIONS.product_management.category,
  [NODE_TYPE.SUBCATEGORY]: PERMISSIONS.product_management.sub_category,
  [NODE_TYPE.ITEM_GROUP]: PERMISSIONS.product_management.item_group,
} as const;

/**
 * คีย์ของปุ่ม "เพิ่ม" — เพิ่มใต้แถวไหนคือสร้างรายการของชั้นถัดลงไป
 * ไม่ส่ง parent = ปุ่มเพิ่มหมวดบนสุดของหน้า
 */
export function addPermission(parent?: CategoryNode): Permission {
  if (!parent) return NODE_PERMISSIONS[NODE_TYPE.CATEGORY].create;
  return parent.type === NODE_TYPE.CATEGORY
    ? NODE_PERMISSIONS[NODE_TYPE.SUBCATEGORY].create
    : NODE_PERMISSIONS[NODE_TYPE.ITEM_GROUP].create;
}

/** คีย์ของปุ่ม "แก้ไข" บนแถว — คีย์ของชั้นของแถวนั้นเอง */
export function editPermission(node: CategoryNode): Permission {
  return NODE_PERMISSIONS[node.type].update;
}

/** คีย์ของปุ่ม "ลบ" บนแถว — คีย์ของชั้นของแถวนั้นเอง */
export function deletePermission(node: CategoryNode): Permission {
  return NODE_PERMISSIONS[node.type].delete;
}
