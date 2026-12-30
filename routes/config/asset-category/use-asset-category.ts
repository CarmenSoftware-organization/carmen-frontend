import { createConfigCrud } from "@/hooks/use-config-crud";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { QUERY_KEYS } from "@/constant/query-keys";
import type {
  AssetCategoryMaster,
  AssetCategoryPayload,
} from "@/types/accounting-master";

/** CRUD ของหมวดสินทรัพย์ — `/api/config/:bu/asset-categories` (BE #1152) */
export const assetCategoryCrud = createConfigCrud<
  AssetCategoryMaster,
  AssetCategoryPayload
>({
  endpoint: API_ENDPOINTS.ASSET_CATEGORIES,
  queryKey: QUERY_KEYS.ASSET_CATEGORIES,
  label: "asset category",
});
