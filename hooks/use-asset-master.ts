import { createConfigCrud } from "@/hooks/use-config-crud";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { QUERY_KEYS } from "@/constant/query-keys";
import type {
  AssetCategoryMaster,
  AssetCategoryPayload,
  AssetDepartmentMaster,
  AssetDepartmentPayload,
  AssetLocationMaster,
  AssetLocationPayload,
} from "@/types/accounting-master";

/**
 * CRUD ของ master สถานที่/แผนกสินทรัพย์ — อยู่ใน hooks/ เพราะทั้งหน้า config และ lookup
 * (components/lookup) ใช้ร่วมกัน ส่วน lookup จะ import จาก routes/ ไม่ได้
 */
export const assetLocationCrud = createConfigCrud<
  AssetLocationMaster,
  AssetLocationPayload
>({
  endpoint: API_ENDPOINTS.ASSET_LOCATIONS,
  queryKey: QUERY_KEYS.ASSET_LOCATIONS,
  label: "asset location",
});

export const assetDepartmentCrud = createConfigCrud<
  AssetDepartmentMaster,
  AssetDepartmentPayload
>({
  endpoint: API_ENDPOINTS.ASSET_DEPARTMENTS,
  queryKey: QUERY_KEYS.ASSET_DEPARTMENTS,
  label: "asset department",
});

/**
 * CRUD ของหมวดสินทรัพย์ฝั่ง lookup/ตัวกรอง — endpoint + query key เดียวกับ
 * `routes/config/asset-category/use-asset-category.ts` (cache ร่วมกัน) แต่อยู่ใน hooks/
 * เพราะ components/lookup และหน้าในโมดูลอื่นห้าม import จาก routes/config
 */
export const assetCategoryLookupCrud = createConfigCrud<
  AssetCategoryMaster,
  AssetCategoryPayload
>({
  endpoint: API_ENDPOINTS.ASSET_CATEGORIES,
  queryKey: QUERY_KEYS.ASSET_CATEGORIES,
  label: "asset category",
});
