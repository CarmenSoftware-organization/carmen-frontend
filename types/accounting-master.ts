import type { DimensionPayload, DimensionRef } from "@/types/gl-dimension";
import type { AccountCategory } from "@/types/chart-of-accounts";
import type { Audit } from "./audit";

export interface TitleMaster {
  id: string;
  code: string;
  description: string;
  is_active: boolean;
  is_system: boolean;
  reference_count: number;
}

export interface AccountGroupMaster {
  id: string;
  code: string;
  name: string;
  name_local?: string | null;
  level: 1 | 2 | 3 | 4;
  parent_id: string | null;
  category: AccountCategory;
  sort_order: number;
  is_active: boolean;
  account_count: number;
  note?: string | null;
  doc_version: number;
}

export interface JvPrefixMaster {
  id: string;
  code: string;
  description: string;
  description_local?: string | null;
  is_default: boolean;
  is_system: boolean;
  is_active: boolean;
  doc_version: number;
}

export interface DimensionValueMaster {
  id: string;
  dimension_id: string;
  code: string;
  name: string;
  name_local?: string | null;
  /** อธิบายความหมายของ label (ไม่บังคับ) */
  description?: string | null;
  effective_from?: string | null;
  effective_to?: string | null;
  is_active: boolean;
  doc_version: number;
}

export type DimensionDataType =
  "string" | "number" | "date" | "lookup" | "boolean";

export interface DimensionMaster {
  data_type?: DimensionDataType;
  id: string;
  code: string;
  name: string;
  name_local?: string | null;
  is_active: boolean;
  values?: DimensionValueMaster[];
  doc_version: number;
}

export interface BankAccountMaster {
  id: string;
  code?: string;
  bank_name: string;
  account_number: string;
  account_name: string;
  branch_name?: string | null;
  gl_account_id?: string | null;
  currency_code: string;
  currency_id?: string;
  is_active: boolean;
  doc_version: number;
}

/** วิธีคิดค่าเสื่อมของหมวดสินทรัพย์ — `none` ใช้กับที่ดิน */
export type AssetDepreciationMethod =
  | "straight_line"
  | "declining_balance"
  | "none";

/** บัญชีที่ผูกกับหมวดสินทรัพย์ (backend แนบมาให้แสดงผล) */
export interface AssetCategoryAccountRef {
  id: string;
  code: string;
  description_1: string;
}

export type AssetTrackingMode = "unit" | "lot";

/** ขาลงบัญชีของหมวด — ใช้ทั้ง request และ response */
export type AssetCategoryLegKey = "asset_cost" | "accum_dep" | "dep_expense";

/** ค่าตั้งต้น Cost Center + Dimension ของหนึ่งขา (response แนบ `cost_center` ให้แสดงผล) */
export interface AssetCategoryLeg {
  cost_center_id: string | null;
  cost_center?: { id: string; code: string; name: string } | null;
  dimensions: DimensionRef[];
}

export type AssetCategoryLegs = Record<AssetCategoryLegKey, AssetCategoryLeg>;

/** หมวดสินทรัพย์ ตามรูปที่ `GET /config/:bu/asset-categories` ส่งมา */
export interface AssetCategoryMaster {
  id: string;
  code: string;
  name: string;
  name_local?: string | null;
  /** อายุใช้งานเป็นปีเต็ม — null เมื่อ `calc_depre` เป็น false */
  useful_life_years?: number | null;
  calc_depre: boolean;
  /** ซากต่อชิ้น (บาท) */
  salvage_value: number | string;
  tracking_mode: AssetTrackingMode;
  /** จำนวนรายการที่อายุไม่ใช่ปีเต็ม (ข้อมูลเดิม) */
  invalid_life_count?: number;
  legs: AssetCategoryLegs;
  /** @deprecated ยังมีแถวทะเบียนสินทรัพย์ใช้อยู่ — API ตัดออกแล้ว ถอดใน task FE-8 */
  useful_life_months?: number | null;
  /** @deprecated API ตัดออกแล้ว ถอดใน task FE-8 */
  depreciation_method?: AssetDepreciationMethod;
  /** @deprecated API ตัดออกแล้ว ถอดใน task FE-8 */
  salvage_rate?: number;
  asset_account_id: string;
  accum_dep_account_id?: string | null;
  dep_expense_account_id?: string | null;
  tb_asset_account?: AssetCategoryAccountRef | null;
  tb_accum_dep_account?: AssetCategoryAccountRef | null;
  tb_dep_expense_account?: AssetCategoryAccountRef | null;
  is_active: boolean;
  note?: string | null;
  doc_version: number;
}

/** body ของ create/update — `code` ส่งเฉพาะตอนสร้าง (backend ห้ามแก้) · ขาที่ส่งจะแทนที่ทั้งขา */
export interface AssetCategoryPayload {
  code?: string;
  name: string;
  name_local?: string | null;
  useful_life_years: number | null;
  calc_depre: boolean;
  salvage_value: number;
  tracking_mode: AssetTrackingMode;
  asset_account_id: string;
  accum_dep_account_id?: string | null;
  dep_expense_account_id?: string | null;
  legs: Record<
    AssetCategoryLegKey,
    { cost_center_id: string | null; dimensions: DimensionPayload[] }
  >;
  is_active: boolean;
  doc_version?: number;
}

/** สถานที่สินทรัพย์ — `GET /config/:bu/asset-locations` */
export interface AssetLocationMaster {
  id: string;
  code: string;
  name: string;
  name_local?: string | null;
  is_active: boolean;
  note?: string | null;
  doc_version: number;
}

/** body ของ create/update — `code` ส่งเฉพาะตอนสร้าง */
export interface AssetLocationPayload {
  code?: string;
  name: string;
  name_local?: string | null;
  is_active: boolean;
  note?: string | null;
}

/** แผนกเจ้าของสินทรัพย์ — `GET /config/:bu/asset-departments` (Cost Center ผูกได้แต่ไม่บังคับ) */
export interface AssetDepartmentMaster extends AssetLocationMaster {
  cost_center_id: string | null;
  cost_center?: { id: string; code: string; name: string } | null;
}

export interface AssetDepartmentPayload extends AssetLocationPayload {
  cost_center_id: string | null;
}

export type AccountingPeriodModule = "ap" | "ar" | "asset";

/** สมุดงวดที่ปิด/เปิดได้ — GL หรือโมดูล */
export type PeriodLedger = "gl" | AccountingPeriodModule;

export interface GlPeriodModuleState {
  status: "open" | "closed";
  closed_at: string | null;
  closed_by_id: string | null;
}

export interface GlPeriodMaster {
  id: string;
  fiscal_year: number;
  period_number: number;
  start_date: string;
  end_date: string;
  status: "open" | "closed" | "locked";
  doc_version: number;
  /** สถานะงวดแยกโมดูล — ไม่มี = backend เก่า / งวด 13 */
  modules?: Partial<Record<AccountingPeriodModule, GlPeriodModuleState>>;
}

export interface ApMasterBase {
  id: string;
  code: string;
  description: string;
  is_active: boolean;
  doc_version: number;
  is_used?: boolean;
  audit?: Audit;
}

export type ApMasterDimension = DimensionRef;

export interface ApMasterMapping {
  chart_of_accounts_id: string | null;
  cost_center_id?: string | null;
  account_code?: string | null;
  account_name?: string | null;
  cost_center_code?: string | null;
  cost_center_name?: string | null;
  dimensions: ApMasterDimension[];
}

export interface PaymentTypeMaster extends ApMasterBase, ApMasterMapping {
  chart_of_accounts_id: string;
  available_ap: boolean;
  available_ar: boolean;
  bank_account_id: string | null;
  bank_account_code?: string | null;
  bank_account_name?: string | null;
  is_cheque: boolean;
  cheque_form_id: string | null;
  cheque_form_name?: string | null;
}

export interface WhtServiceTypeMaster extends ApMasterBase {
  rate_percent: number | string;
}

export interface WhtFormMaster extends ApMasterBase, ApMasterMapping {}

export interface ApMasterDependencies {
  is_used: boolean;
  can_deactivate: boolean;
  can_delete: boolean;
  references: { type: string; count: number; names?: string[] }[];
}

export interface ApMasterAccountMapping {
  account: { id: string; code: string; name: string };
  is_require_cost_center: boolean;
  cost_centers: { id: string; code: string; name: string }[];
  dimensions: {
    dimension_id: string;
    code: string;
    name: string;
    requirement: "mandatory" | "optional" | "prohibited";
  }[];
  default_cost_center_id: string | null;
}
