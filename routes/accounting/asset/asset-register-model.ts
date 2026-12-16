import { PERMISSIONS, type Permission } from "@/constant/permissions";
import { round2 } from "@/lib/currency-utils";
import { isoToDateInput } from "@/lib/date-utils";
import { isDraftDocNo } from "@/lib/draft-doc-no";
import type {
  AssetCategoryMaster,
  AssetDepreciationMethod,
  GlPeriodMaster,
} from "@/types/accounting-master";
import type {
  AssetRegisterDocument,
  AssetRegisterPayload,
  AssetRegisterStatus,
  AssetRegisterType,
  AssetRegisterWorkflowAction,
} from "./use-asset-register";

export const ASSET_REGISTER_PATH = "/asset/register";
/** ตรงกับ `MAX_REGISTER_QUANTITY` ของ backend */
export const MAX_REGISTER_QUANTITY = 9999;
export const DEPRECIATION_METHODS: readonly AssetDepreciationMethod[] = [
  "straight_line",
  "declining_balance",
  "none",
];

/** ข้อมูลในฟอร์ม — วันที่เป็น `YYYY-MM-DD`, ช่องว่างเป็น "" */
export interface AssetRegisterForm {
  id: string;
  version: number | null;
  status: AssetRegisterStatus;
  registerType: AssetRegisterType;
  /** รหัสที่พิมพ์เอง (โหมด manual) หรือรหัสที่ระบบออกแล้ว · "" = ให้ระบบออก */
  code: string;
  docDate: string;
  name: string;
  description: string;
  sourceDocRef: string;
  categoryId: string;
  categoryLabel: string;
  /** salvage_rate ของหมวด (%) ใช้ประมาณซากเมื่อยังไม่กรอก */
  categorySalvageRate: number;
  quantity: number;
  unitCost: number;
  currency: string;
  currencyId: string;
  rate: number;
  method: AssetDepreciationMethod;
  usefulLifeMonths: number | null;
  depreciationStartDate: string;
  /** ซากต่อชิ้น สกุลฐาน · null = ใช้ค่าเริ่มต้นจากหมวด */
  salvageValue: number | null;
  openingAccumDep: number;
  openingAsOfDate: string;
  departmentId: string;
  departmentLabel: string;
  locationId: string;
  locationLabel: string;
}

export function newAssetRegister(
  today: string,
  currency: string,
  currencyId: string,
): AssetRegisterForm {
  return {
    id: "",
    version: null,
    status: "draft",
    registerType: "normal",
    code: "",
    docDate: today,
    name: "",
    description: "",
    sourceDocRef: "",
    categoryId: "",
    categoryLabel: "",
    categorySalvageRate: 0,
    quantity: 1,
    unitCost: 0,
    currency,
    currencyId,
    rate: 1,
    method: "straight_line",
    usefulLifeMonths: null,
    depreciationStartDate: "",
    salvageValue: null,
    openingAccumDep: 0,
    openingAsOfDate: "",
    departmentId: "",
    departmentLabel: "",
    locationId: "",
    locationLabel: "",
  };
}

const num = (value: number | string | null | undefined) => Number(value ?? 0);
const dateOrEmpty = (value: string | null | undefined) =>
  value ? isoToDateInput(value) : "";
const label = (code?: string | null, name?: string | null) =>
  [code, name].filter(Boolean).join(" · ");

/**
 * แปลง response เป็นฟอร์ม — ซากที่เท่ากับค่าเริ่มต้นของหมวดเก็บเป็น null
 * เพื่อให้แก้ราคาทุนแล้ว backend คิดซากใหม่ตามเรต (เหมือน `salvageIsDefault` ฝั่ง backend)
 */
export function registerFromDocument(
  doc: AssetRegisterDocument,
  categorySalvageRate = 0,
): AssetRegisterForm {
  const baseUnitCost = num(doc.base_unit_cost);
  const salvage = num(doc.salvage_value);
  return {
    id: doc.id,
    version: doc.doc_version ?? null,
    status: doc.doc_status,
    registerType: doc.register_type,
    code: doc.code,
    docDate: dateOrEmpty(doc.doc_date),
    name: doc.name,
    description: doc.description ?? "",
    sourceDocRef: doc.source_doc_ref ?? "",
    categoryId: doc.asset_category_id,
    categoryLabel: label(doc.asset_category_code, doc.asset_category_name),
    categorySalvageRate,
    quantity: doc.quantity,
    unitCost: num(doc.unit_cost),
    currency: doc.currency_code,
    currencyId: doc.currency_id,
    rate: num(doc.exchange_rate) || 1,
    method: doc.depreciation_method,
    usefulLifeMonths: doc.useful_life_months ?? null,
    depreciationStartDate: dateOrEmpty(doc.depreciation_start_date),
    salvageValue:
      salvage === defaultSalvage(baseUnitCost, categorySalvageRate)
        ? null
        : salvage,
    openingAccumDep: num(doc.opening_accum_dep),
    openingAsOfDate: dateOrEmpty(doc.opening_as_of_date),
    departmentId: doc.department_id ?? "",
    departmentLabel: label(doc.department_code, doc.department_name),
    locationId: doc.location_id ?? "",
    locationLabel: label(doc.location_code, doc.location_name),
  };
}

/** เปลี่ยนหมวด: วิธี/อายุ/ซากกลับไปใช้ค่าของหมวดใหม่ */
export function applyCategory(
  form: AssetRegisterForm,
  category: AssetCategoryMaster,
): AssetRegisterForm {
  return {
    ...form,
    categoryId: category.id,
    categoryLabel: label(category.code, category.name),
    categorySalvageRate: Number(category.salvage_rate ?? 0),
    method:
      category.depreciation_method ??
      (category.calc_depre ? "straight_line" : "none"),
    usefulLifeMonths:
      !category.calc_depre || category.depreciation_method === "none"
        ? null
        : (category.useful_life_months ??
          (category.useful_life_years ? category.useful_life_years * 12 : null)),
    salvageValue: null,
  };
}

function defaultSalvage(baseUnitCost: number, rate: number) {
  return round2((baseUnitCost * rate) / 100);
}

/**
 * ยอดประมาณการแบบเดียวกับ `computeRegisterAmounts` ฝั่ง backend:
 * ราคาทุนต่อชิ้นสกุลฐานปัด 2 ตำแหน่งก่อน แล้วค่อยคูณจำนวน ชิ้นจึงรวมได้เท่ายอด JV
 */
export function registerAmounts(form: AssetRegisterForm) {
  const baseUnitCost = round2(form.unitCost * form.rate);
  const salvage =
    form.salvageValue ?? defaultSalvage(baseUnitCost, form.categorySalvageRate);
  return {
    total: form.unitCost * form.quantity,
    baseUnitCost,
    baseTotal: round2(baseUnitCost * form.quantity),
    salvage,
    /** ยอดที่คิดค่าเสื่อมได้ต่อชิ้น */
    depreciable: round2(baseUnitCost - salvage),
  };
}

export type AssetRegisterViolation =
  | "nameRequired"
  | "categoryRequired"
  | "quantityInvalid"
  | "unitCostInvalid"
  | "rateInvalid"
  | "lifeRequired"
  | "salvageInvalid"
  | "depreciationBeforeDocDate"
  | "openingDateRequired"
  | "openingAccumInvalid"
  | "openingAccumOnNone"
  | "depreciationAfterOpening";

/** กฎข้อแรกที่ฟอร์มผิด — ชุดเดียวกับ `registerViolation` ของ backend ให้ผู้ใช้เห็นก่อนกดบันทึก */
export function registerViolation(
  form: AssetRegisterForm,
): AssetRegisterViolation | null {
  if (!form.name.trim()) return "nameRequired";
  if (!form.categoryId) return "categoryRequired";
  if (
    !Number.isInteger(form.quantity) ||
    form.quantity < 1 ||
    form.quantity > MAX_REGISTER_QUANTITY
  )
    return "quantityInvalid";
  if (!(form.unitCost > 0)) return "unitCostInvalid";
  if (!(form.rate > 0)) return "rateInvalid";
  if (
    form.method !== "none" &&
    (form.usefulLifeMonths === null ||
      !Number.isInteger(form.usefulLifeMonths) ||
      form.usefulLifeMonths <= 0)
  )
    return "lifeRequired";
  const amounts = registerAmounts(form);
  if (amounts.salvage < 0 || amounts.salvage > amounts.baseUnitCost)
    return "salvageInvalid";
  if (form.registerType === "normal") {
    if (form.depreciationStartDate && form.depreciationStartDate < form.docDate)
      return "depreciationBeforeDocDate";
    return null;
  }
  if (!form.openingAsOfDate) return "openingDateRequired";
  if (form.openingAccumDep < 0 || form.openingAccumDep > amounts.depreciable)
    return "openingAccumInvalid";
  if (form.method === "none" && form.openingAccumDep !== 0)
    return "openingAccumOnNone";
  if (
    form.openingAccumDep > 0 &&
    form.depreciationStartDate &&
    form.depreciationStartDate > form.openingAsOfDate
  )
    return "depreciationAfterOpening";
  return null;
}

/**
 * body ที่ส่ง backend — ใบปกติส่งช่องยอดยกมาเป็น null (backend ปฏิเสธถ้ามีค่า)
 * รหัส: ส่งเฉพาะเมื่อพิมพ์และยังไม่ใช่เลขชั่วคราว (โหมด auto backend ออกรหัสตอน submit)
 */
export function toAssetRegisterPayload(
  form: AssetRegisterForm,
  baseCurrency: string,
): AssetRegisterPayload {
  const opening = form.registerType === "opening";
  const code = form.code.trim();
  return {
    register_type: form.registerType,
    ...(code && !isDraftDocNo(code) ? { code } : {}),
    doc_date: form.docDate,
    name: form.name.trim(),
    description: form.description.trim() || null,
    source_doc_ref: form.sourceDocRef.trim() || null,
    asset_category_id: form.categoryId,
    quantity: form.quantity,
    depreciation_method: form.method,
    useful_life_months: form.method === "none" ? null : form.usefulLifeMonths,
    depreciation_start_date: form.depreciationStartDate || null,
    currency_id: form.currencyId || null,
    exchange_rate: form.currency === baseCurrency ? 1 : form.rate,
    unit_cost: form.unitCost,
    salvage_value: form.salvageValue,
    opening_accum_dep: opening ? form.openingAccumDep : null,
    opening_as_of_date: opening ? form.openingAsOfDate || null : null,
    department_id: form.departmentId || null,
    location_id: form.locationId || null,
  };
}

export type AssetRegisterUiAction =
  "submit" | "delete" | "void" | AssetRegisterWorkflowAction;

/** ใบเคยส่งเข้า workflow แล้ว (ถูกส่งกลับมาเป็นร่าง) — backend ให้ void เท่านั้น ลบไม่ได้ */
export function wasSubmitted(doc: {
  workflow_history?: unknown;
  last_action?: string | null;
}) {
  return (
    !!doc.last_action ||
    (Array.isArray(doc.workflow_history) && doc.workflow_history.length > 0)
  );
}

/**
 * action ที่เสนอบนหน้า Register (ยังไม่รวมสิทธิ์เขียน — call site ต้อง AND canWrite เอง)
 * draft → submit + ลบ (ถ้ายังไม่เคยส่ง) หรือ void (ถ้าเคยส่งแล้ว) · in_review → ตาม `allowed_actions`
 * · posted → void · void → ไม่มี
 */
export function assetRegisterActions(doc: {
  doc_status: AssetRegisterStatus;
  workflow_history?: unknown;
  last_action?: string | null;
  allowed_actions?: readonly AssetRegisterWorkflowAction[];
}): AssetRegisterUiAction[] {
  if (doc.doc_status === "draft")
    return wasSubmitted(doc) ? ["submit", "void"] : ["submit", "delete"];
  if (doc.doc_status === "in_review") return [...(doc.allowed_actions ?? [])];
  if (doc.doc_status === "posted") return ["void"];
  return [];
}

/** ตัด action ที่ gateway จะปฏิเสธ: submit ต้อง `accounting.asset.view`, void ต้อง `accounting.asset.void` */
export function assetRegisterActionsAllowed(
  actions: readonly AssetRegisterUiAction[],
  can: (permission: Permission) => boolean,
): AssetRegisterUiAction[] {
  return actions.filter((action) => {
    if (action === "submit") return can(PERMISSIONS.accounting.asset.view);
    if (action === "void") return can(PERMISSIONS.accounting.asset.void);
    return true;
  });
}

/** อายุเป็นเดือน → ข้อความปี/เดือน (BE เก็บเดือน · spec ให้ FE แปลงตอนแสดง) */
export function lifeParts(months: number | null | undefined) {
  if (!months || months <= 0) return null;
  return { years: Math.floor(months / 12), months: months % 12 };
}

export type AssetPeriodState = "open" | "gl_closed" | "module_closed";

/**
 * สถานะงวดของวันที่หนึ่ง ๆ สำหรับโมดูล asset — กฎเดียวกับ `resolvePostingPeriodState` ของ backend
 * (ไม่พบงวด/GL ไม่ open = gl_closed · งวดโมดูล asset ไม่ open = module_closed)
 * ใช้บอกผู้ใช้ก่อนกด — backend ยังตรวจซ้ำทุกครั้ง · ยังไม่มีข้อมูลงวด (กำลังโหลด/โหลดไม่ได้) → null ไม่บล็อก
 */
export function assetPeriodState(
  periods: readonly GlPeriodMaster[] | undefined,
  date: string,
): AssetPeriodState | null {
  if (!periods || !date) return null;
  const period = periods.find(
    (row) =>
      row.period_number !== 13 &&
      row.start_date <= date &&
      date <= row.end_date,
  );
  if (!period || period.status !== "open") return "gl_closed";
  // backend เก่าที่ยังไม่ส่ง modules → ไม่รู้ ปล่อยให้ backend ตัดสิน
  if (!period.modules) return "open";
  return period.modules.asset?.status === "open" ? "open" : "module_closed";
}
