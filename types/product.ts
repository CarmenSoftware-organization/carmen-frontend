import { z } from "zod";
import type { UseFormReturn } from "react-hook-form";

import type { TranslationFn } from "@/lib/i18n-schema";
import type { Audit } from "./audit";
import type { EntityRef } from "./entity-ref";

export type ProductStatusType = "active" | "inactive";

interface ProductInfoItem {
  label: string;
  value: string;
  data_type: string;
}

export interface ProductUnitConversion {
  id?: string;
  from_unit_id: string;
  from_unit_qty: number;
  to_unit_id: string;
  to_unit_qty: number;
  description: string;
  is_default: boolean;
  is_active: boolean;
}

interface ProductLocationItem {
  id?: string;
  location: EntityRef | null;
  shelf?: EntityRef | null;
  location_type?: string;
  is_active?: boolean;
  // ข้อยกเว้นที่ตั้งใจ: delivery_point_id เป็น FK จริง แต่ค่าที่แสดงอยู่ใน
  // delivery_point (bare string) ไม่มี delivery_point_name คู่กัน — แปลงเป็น
  // ref ไม่ได้เพราะจะทำชื่อหาย (ยืนยันจาก product.detail.json จริงและคำอธิบาย
  // ใน backend serializer) คงไว้เป็น flat ทั้งคู่ตามที่ wire ส่งจริง
  delivery_point_id?: string;
  delivery_point?: string;
  min_qty?: number | null;
  max_qty?: number | null;
  re_order_qty?: number | null;
  par_qty?: number | null;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  local_name: string;
  product_status_type: ProductStatusType;
  inventory_unit: EntityRef | null;
  // ยืนยันสดอีกครั้ง (50/50 แถว): list endpoint ส่ง inventory_unit เป็น object
  // เหมือนกับ detail ทุกแถว ไม่มี inventory_unit_name แบนคู่กันเลย — คอมเมนต์เดิม
  // ที่บอกว่า list เป็น flat string นั้นผิด (ไม่มีหลักฐาน สร้างบั๊กคอลัมน์ Unit
  // ว่างที่ use-product-table.tsx และ product-table.tsx ทั้งคู่มาก่อนหน้านี้)
  inventory_unit_name?: string;
  product_item_group: EntityRef | null;
  product_sub_category: EntityRef | null;
  product_category: EntityRef | null;
  // list/detail response omit raw created/updated fields — gateway enrich เป็น audit object
  audit?: Audit;
}

/**
 * สินค้าในรูปแบบที่ lookup ใช้ — `useProductsByLocation` ยิงได้สอง endpoint ที่คืน
 * shape คนละแบบ (ดู hook นั้น) จึง normalize มาที่ตัวนี้ก่อนส่งออก
 *
 * แคบกว่า `Product` โดยตั้งใจ — เส้น products-location-workflow ไม่ได้ส่ง
 * category/status มาด้วย จะ cast เป็น `Product` เต็มก็เท่ากับโกหกซ้ำรอบสอง
 * (`Product` assign เข้าตัวนี้ได้อยู่แล้ว)
 */
export interface ProductLookupItem {
  id: string;
  code: string;
  name: string;
  local_name?: string;
  sku?: string;
  inventory_unit?: { id: string; name: string };
  inventory_unit_name?: string;
}

/**
 * shape ฝั่งอ่านของ order_units/ingredient_units — ต่างจาก `ProductUnitConversion`
 * (ฝั่งฟอร์ม/payload ที่ยังส่ง from_unit_id/to_unit_id แบบ flat ตามเดิม เพราะ
 * backend รับ flat เขียนได้อยู่แล้ว) ห้ามรวมสองตัวนี้เป็นตัวเดียว
 */
export interface ProductUnitConversionDetail {
  id?: string;
  from_unit: EntityRef | null;
  from_unit_qty: number;
  to_unit: EntityRef | null;
  to_unit_qty: number;
  unit_type?: string;
  description: string;
  is_default: boolean;
  is_active: boolean;
}

export interface ProductDetail extends Product {
  description: string;
  tax_profile: EntityRef | null;
  tax_rate: number;
  is_used_in_recipe: boolean;
  is_sold_directly: boolean;
  barcode: string | null;
  sku: string | null;
  price: number | null;
  price_deviation_limit: number | null;
  qty_deviation_limit: number | null;
  info: ProductInfoItem[];
  locations: ProductLocationItem[];
  order_units: ProductUnitConversionDetail[];
  ingredient_units: ProductUnitConversionDetail[];
  doc_version?: number;
}

export interface LocationPairProduct {
  product_id: string;
  product_code: string;
  product_name: string;
  product_local_name: string;
  product_sku: string | null;
  inventory_unit_id: string;
  inventory_unit_name: string;
}

/* ------------------------------------------------------------------ */
/* Attribute label options (Section 4.3)                              */
/* ------------------------------------------------------------------ */

export const PRODUCT_ATTRIBUTE_LABELS = [
  "allergens",
  "calories",
  "serving_size",
  "storage",
  "shelf_life",
  "brand",
  "color",
  "size",
  "weight",
  "dimensions",
  "material",
  "country_of_origin",
  "voltage",
  "wattage",
  "warranty",
] as const;

/* ------------------------------------------------------------------ */
/* Zod schema                                                         */
/* ------------------------------------------------------------------ */

function createUnitConversionSchema(tv: TranslationFn, tf: TranslationFn) {
  return z.object({
    id: z.string().optional(),
    from_unit_id: z.string(),
    from_unit_qty: z.coerce
      .number()
      .min(1, tv("minNumber", { field: tf("fromQty"), min: 1 })),
    to_unit_id: z.string(),
    // อัตราแปลง ไม่ใช่จำนวนนับ — หน่วยที่เล็กกว่าหน่วยปลายทางได้ค่าต่ำกว่า 1
    // (1 GRAM = 0.001 KG) จึงบังคับแค่ "มากกว่า 0" · backend รับ z.number() เฉย ๆ
    to_unit_qty: z.coerce
      .number()
      .gt(0, tv("positive", { field: tf("toQty") })),
    description: z.string(),
    is_default: z.boolean(),
    is_active: z.boolean(),
  });
}

function createLocationSchema(tv: TranslationFn, tf: TranslationFn) {
  return z.object({
    id: z.string().optional(),
    location_id: z.string().min(1, tv("required", { field: tf("location") })),
    shelf_id: z.string().nullable().optional(),
    location_code: z.string().nullable().optional(),
    location_name: z.string().nullable().optional(),
    location_type: z.string().nullable().optional(),
    is_active: z.boolean().nullable().optional(),
    delivery_point_id: z.string().nullable().optional(),
    delivery_point: z.string().nullable().optional(),
    min_qty: z.preprocess(
      (v) =>
        v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v),
      z.number().nullable().optional(),
    ),
    max_qty: z.preprocess(
      (v) =>
        v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v),
      z.number().nullable().optional(),
    ),
    re_order_qty: z.preprocess(
      (v) =>
        v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v),
      z.number().nullable().optional(),
    ),
    par_qty: z.preprocess(
      (v) =>
        v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v),
      z.number().nullable().optional(),
    ),
  });
}

export function createProductSchema(tv: TranslationFn, tf: TranslationFn) {
  return z.object({
    name: z.string().min(1, tv("required", { field: tf("name") })),
    code: z.string().optional(),
    local_name: z
      .string()
      .min(1, tv("required", { field: tf("localName") }))
      .max(100, tv("maxLength", { field: tf("localName"), max: 100 })),
    description: z
      .string()
      .max(256, tv("maxLength", { field: tf("description"), max: 256 }))
      .optional()
      .or(z.literal("")),
    inventory_unit_id: z
      .string()
      .min(1, tv("required", { field: tf("inventoryUnit") })),
    // category/sub-category ไม่ได้ส่งไป backend (item group บอกอยู่แล้วว่าอยู่
    // หมวดไหน) แต่ต้องอยู่ในฟอร์มเพื่อให้ validate ได้เหมือนช่องอื่น — เดิมเป็น
    // useState ในแท็บ กรอกไม่ครบก็ไม่มีอะไรเตือน
    product_category_id: z
      .string()
      .min(1, tv("required", { field: tf("category") })),
    product_sub_category_id: z
      .string()
      .min(1, tv("required", { field: tf("subCategory") })),
    product_item_group_id: z
      .string()
      .min(1, tv("required", { field: tf("itemGroup") })),
    product_status_type: z.enum(["active", "inactive"]),
    tax_profile_id: z
      .string()
      .nullable()
      .transform((v) => v ?? ""),
    is_used_in_recipe: z.boolean(),
    is_sold_directly: z.boolean(),
    barcode: z.string().optional().or(z.literal("")),
    sku: z.string().optional().or(z.literal("")),
    price: z.coerce
      .number()
      .nullable()
      .refine(
        (v) => v != null && v >= 0,
        tv("minNumber", { field: tf("price"), min: 0 }),
      ),
    price_deviation_limit: z.coerce
      .number()
      .min(0, tv("minZero", { field: tf("priceDeviation") }))
      .max(100, tv("maxNumber", { field: tf("priceDeviation"), max: 100 }))
      .nullable(),
    qty_deviation_limit: z.coerce
      .number()
      .min(0, tv("minZero", { field: tf("qtyDeviation") }))
      .max(100, tv("maxNumber", { field: tf("qtyDeviation"), max: 100 }))
      .nullable(),
    info: z.array(
      z.object({
        label: z.string().min(1, tv("required", { field: tf("name") })),
        value: z.string(),
        data_type: z.string(),
      }),
    ),
    locations: z.array(createLocationSchema(tv, tf)),
    order_units: z.array(createUnitConversionSchema(tv, tf)),
    ingredient_units: z.array(createUnitConversionSchema(tv, tf)),
  });
}

export type ProductFormValues = z.infer<ReturnType<typeof createProductSchema>>;
export type ProductFormInstance = UseFormReturn<ProductFormValues>;

type UnitPayload = Omit<ProductUnitConversion, "id">;

interface LocationPayload {
  location_id: string;
  shelf_id: string | null;
  min_qty: number | null;
  max_qty: number | null;
  re_order_qty: number | null;
  par_qty: number | null;
}

export interface CreateProductDto {
  name: string;
  code?: string;
  local_name: string;
  description: string;
  inventory_unit_id: string;
  product_item_group_id: string;
  product_status_type: ProductStatusType;
  tax_profile_id: string | null;
  price_deviation_limit: number | null;
  qty_deviation_limit: number | null;
  product_info: {
    is_used_in_recipe: boolean;
    is_sold_directly: boolean;
    barcode: string;
    sku: string;
    price: number | null;
    info: ProductInfoItem[];
  };
  locations?: {
    add?: LocationPayload[];
    update?: (LocationPayload & { id: string })[];
    // หลังบ้านลบตามคู่ (product, location) จึงต้องการ location_id ไม่ใช่ id ของแถว — ส่ง { id }
    // ไป zod ตอบ 400 ทั้งคำขอ
    remove?: { location_id: string }[];
  };
  order_units?: {
    add?: UnitPayload[];
    update?: (UnitPayload & { product_order_unit_id: string })[];
    remove?: { product_order_unit_id: string }[];
  };
  // แบบเดียวกับ order_units — หลังบ้านต้องการ product_ingredient_unit_id ทั้งแก้และลบ
  // (ส่ง id ไป zod ตอบ 400 ทั้งคำขอ)
  ingredient_units?: {
    add?: UnitPayload[];
    update?: (UnitPayload & { product_ingredient_unit_id: string })[];
    remove?: { product_ingredient_unit_id: string }[];
  };
}
