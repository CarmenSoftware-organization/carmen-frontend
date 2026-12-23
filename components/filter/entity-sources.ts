import { useDepartment } from "@/hooks/use-department";
import { useProduct } from "@/hooks/use-product";
import { useUser } from "@/hooks/use-user";
import { useVendor } from "@/hooks/use-vendor";
import { getUserFullName } from "@/components/lookup/lookup-user";
import type { Department } from "@/types/department";
import type { Product } from "@/types/product";
import type { Vendor } from "@/types/vendor";
import type { User } from "@/types/workflows";
import { defineEntitySource } from "./entity-filter-source";

/** ผู้ขาย — clause `vendor_id|string:id1,id2` */
export const VENDOR_ENTITY = defineEntitySource<Vendor>({
  fieldKey: "vendor_id",
  useListHook: useVendor,
  getLabel: (v) => v.name,
});

/**
 * สินค้า — ค่า URL เป็น id เปล่า (`bareIds`) เพราะ backend รับ `product_id=` เป็น
 * query param แยก ไม่ใช่ clause ของ `filter` · ไม่กรองสถานะ: เอกสารเก่าอ้างสินค้าที่
 * ปิดไปแล้วได้ (ใช้ผ่าน `productFilterField`)
 */
export const PRODUCT_ENTITY = defineEntitySource<Product>({
  fieldKey: "product_id",
  useListHook: useProduct,
  getLabel: (p) => `${p.code} - ${p.name}`,
  serverFilter: null,
  bareIds: true,
});

/** แผนก — clause `department_id|string:id1,id2` */
export const DEPARTMENT_ENTITY = defineEntitySource<Department>({
  fieldKey: "department_id",
  useListHook: useDepartment,
  getLabel: (d) => d.name,
});

/**
 * ผู้ใช้ — default `requestor_id` (สะกดตาม schema ฝั่ง backend) · PO/CN/GRN กรอง
 * คนเปิดใบที่ `created_by_id` · ทะเบียนผู้ใช้ไม่มี `id` ต้องดึงตาม `user_id`
 * และห้ามส่ง `is_active` (users ได้ 0 แถว)
 */
export function requesterEntity(fieldKey = "requestor_id") {
  return defineEntitySource<User>({
    fieldKey,
    useListHook: useUser,
    getId: (u) => u.user_id,
    getLabel: getUserFullName,
    idFilterKey: "user_id",
    serverFilter: null,
  });
}
