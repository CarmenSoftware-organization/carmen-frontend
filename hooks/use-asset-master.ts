import { createConfigCrud } from "@/hooks/use-config-crud";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { QUERY_KEYS } from "@/constant/query-keys";
import type {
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
