import { describe, expect, it } from "vitest";
import { NODE_TYPE, type CategoryNode } from "@/types/category";
import {
  addPermission,
  deletePermission,
  editPermission,
} from "./category-permissions";

const node = (type: CategoryNode["type"]): CategoryNode => ({
  id: type,
  code: "1",
  name: type,
  type,
  is_active: true,
});

/**
 * คีย์ต้องตรงกับที่ gateway ตรวจต่อ endpoint — ผิดชั้นเดียว ปุ่มจะบอกว่า "ทำได้"
 * แล้ว API ตอบ 403 (หรือกลับกัน: บังปุ่มของคนที่มีสิทธิ์จริง)
 */
describe("category-permissions — คีย์ตามชั้นของแถว", () => {
  it("เพิ่ม: ไม่มี parent = หมวดบนสุด · ใต้หมวด = หมวดย่อย · ใต้หมวดย่อย = กลุ่มสินค้า", () => {
    expect(addPermission()).toBe("product_management.category.create");
    expect(addPermission(node(NODE_TYPE.CATEGORY))).toBe(
      "product_management.sub_category.create",
    );
    expect(addPermission(node(NODE_TYPE.SUBCATEGORY))).toBe(
      "product_management.item_group.create",
    );
  });

  it("แก้ไข / ลบ: คีย์ของชั้นของแถวนั้นเอง", () => {
    expect(editPermission(node(NODE_TYPE.CATEGORY))).toBe(
      "product_management.category.update",
    );
    expect(editPermission(node(NODE_TYPE.SUBCATEGORY))).toBe(
      "product_management.sub_category.update",
    );
    expect(editPermission(node(NODE_TYPE.ITEM_GROUP))).toBe(
      "product_management.item_group.update",
    );
    expect(deletePermission(node(NODE_TYPE.CATEGORY))).toBe(
      "product_management.category.delete",
    );
    expect(deletePermission(node(NODE_TYPE.SUBCATEGORY))).toBe(
      "product_management.sub_category.delete",
    );
    expect(deletePermission(node(NODE_TYPE.ITEM_GROUP))).toBe(
      "product_management.item_group.delete",
    );
  });
});
