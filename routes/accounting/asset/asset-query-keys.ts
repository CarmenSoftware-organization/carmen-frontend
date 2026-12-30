/** Query-key prefixes ของโมดูลสินทรัพย์ — แชร์กันเพื่อ invalidate ข้ามหน้า */
export const ASSET_QUERY_KEYS = {
  preRegister: "asset-pre-register",
  register: "asset-register",
  disposal: "asset-disposal",
  depreciation: "asset-depreciation",
  group: "asset-group",
  count: "asset-count",
  countByRegister: "asset-count-by-register",
} as const;
