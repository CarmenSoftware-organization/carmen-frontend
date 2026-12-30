import { PERMISSIONS, type Permission } from "@/constant/permissions";
import { round2 } from "@/lib/currency-utils";
import { isoToDateInput } from "@/lib/date-utils";
import { isDraftDocNo } from "@/lib/draft-doc-no";
import { toDimensionPayload } from "@/lib/dimension-payload";
import type {
  AssetCategoryLegKey,
  AssetCategoryMaster,
  GlPeriodMaster,
} from "@/types/accounting-master";
import type { DimensionRef } from "@/types/gl-dimension";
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

/**
 * แท็บของหน้า detail เก็บใน `?tab=` — เพิ่มแท็บใหม่ (depreciation / disposal / group)
 * โดยต่อท้ายอาร์เรย์นี้ แล้วใส่ id ใน `POSTED_ONLY_TABS` ถ้าเห็นเฉพาะใบ posted/void
 */
export const ASSET_REGISTER_TABS = [
  "register",
  "units",
  "depreciation",
  "disposal",
  "transfer",
  "group",
  "counting",
] as const;
export type AssetRegisterTab = (typeof ASSET_REGISTER_TABS)[number];
export const DEFAULT_ASSET_REGISTER_TAB: AssetRegisterTab = "register";

/** draft / in_review เห็นแค่ Register · posted / void เห็นครบ */
export function availableAssetRegisterTabs(
  status: AssetRegisterStatus,
): readonly AssetRegisterTab[] {
  return status === "posted" || status === "void"
    ? ASSET_REGISTER_TABS
    : [DEFAULT_ASSET_REGISTER_TAB];
}

/** ค่า `?tab=` ที่ไม่รู้จักหรือแท็บที่ใบนี้ไม่เห็น → register */
export function resolveAssetRegisterTab(
  value: string | null,
  status: AssetRegisterStatus,
): AssetRegisterTab {
  const found = availableAssetRegisterTabs(status).find((tab) => tab === value);
  return found ?? DEFAULT_ASSET_REGISTER_TAB;
}

/**
 * แถบสรุปบนหัวใบ — Remain Qty = ผลรวม remain_qty · NBV = ผลรวม (ทุน − ค่าเสื่อมสะสม) ของชิ้นที่ไม่ disposed
 * backend ลดทุนและค่าเสื่อมตามสัดส่วนเมื่อจำหน่ายบางส่วนแล้ว จึงห้ามคูณ remain/qty ซ้ำ
 */
export function registerUnitsSummary(
  units: readonly {
    status: string;
    cost: number | string;
    accum_dep: number | string;
    remain_qty?: number | string | null;
  }[],
) {
  let remainQty = 0;
  let nbv = 0;
  for (const unit of units) {
    remainQty += Number(unit.remain_qty ?? 0);
    if (unit.status !== "disposed")
      nbv += Number(unit.cost ?? 0) - Number(unit.accum_dep ?? 0);
  }
  return { remainQty, nbv };
}

export const LEG_KEYS: readonly AssetCategoryLegKey[] = [
  "asset_cost",
  "accum_dep",
  "dep_expense",
];

/**
 * CC + Dimension ของหนึ่งขา · `touched` = ผู้ใช้แก้เอง (หรือใบเดิมที่มีค่าอยู่แล้ว) —
 * เปลี่ยนหมวด/แผนกจะไม่เขียนทับขาที่ touched โดยไม่ถาม
 */
export interface AssetRegisterLeg {
  costCenterId: string | null;
  dimensions: DimensionRef[];
  touched: boolean;
}

export type AssetRegisterLegs = Record<AssetCategoryLegKey, AssetRegisterLeg>;

/** ข้อมูลในฟอร์ม — วันที่เป็น `YYYY-MM-DD`, ช่องว่างเป็น "" */
export interface AssetRegisterForm {
  id: string;
  version: number | null;
  status: AssetRegisterStatus;
  registerType: AssetRegisterType;
  /** รหัสที่พิมพ์เอง (โหมด manual) หรือรหัสที่ระบบออกแล้ว · "" = ให้ระบบออก */
  code: string;
  docDate: string;
  acquireDate: string;
  invoiceDate: string;
  invoiceNo: string;
  vendorName: string;
  holderName: string;
  barcode: string;
  specification: string;
  name: string;
  description: string;
  /** หน่วยนับ (ไม่บังคับ) — ว่าง = ไม่ระบุ */
  unitId: string;
  unitLabel: string;
  sourceDocRef: string;
  categoryId: string;
  categoryLabel: string;
  /** คัดลอกจากหมวด — แสดงอย่างเดียว ไม่ส่ง backend */
  calcDepre: boolean;
  /** อายุเป็นปีเต็ม · null = ไม่ใช่ปีเต็มหรือไม่คิดค่าเสื่อม */
  lifeYears: number | null;
  /** ซากต่อชิ้น สกุลฐาน (จากหมวด) */
  salvageValue: number;
  quantity: number;
  unitCost: number;
  currency: string;
  currencyId: string;
  rate: number;
  openingAccumDep: number;
  openingAsOfDate: string;
  assetDepartmentId: string;
  assetDepartmentLabel: string;
  /** CC ของแผนกที่เลือกอยู่ — ค่าตั้งต้นของขา Dep Expense */
  assetDepartmentCostCenterId: string | null;
  assetLocationId: string;
  assetLocationLabel: string;
  legs: AssetRegisterLegs;
}

const emptyLeg = (): AssetRegisterLeg => ({
  costCenterId: null,
  dimensions: [],
  touched: false,
});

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
    acquireDate: today,
    invoiceDate: "",
    invoiceNo: "",
    vendorName: "",
    holderName: "",
    barcode: "",
    specification: "",
    name: "",
    description: "",
    unitId: "",
    unitLabel: "",
    sourceDocRef: "",
    categoryId: "",
    categoryLabel: "",
    calcDepre: true,
    lifeYears: null,
    salvageValue: 0,
    quantity: 1,
    unitCost: 0,
    currency,
    currencyId,
    rate: 1,
    openingAccumDep: 0,
    openingAsOfDate: "",
    assetDepartmentId: "",
    assetDepartmentLabel: "",
    assetDepartmentCostCenterId: null,
    assetLocationId: "",
    assetLocationLabel: "",
    legs: {
      asset_cost: emptyLeg(),
      accum_dep: emptyLeg(),
      dep_expense: emptyLeg(),
    },
  };
}

const num = (value: number | string | null | undefined) => Number(value ?? 0);
const dateOrEmpty = (value: string | null | undefined) =>
  value ? isoToDateInput(value) : "";
const label = (code?: string | null, name?: string | null) =>
  [code, name].filter(Boolean).join(" · ");

/**
 * แปลง response เป็นฟอร์ม — ขาที่มี CC หรือ dimension อยู่แล้วถือว่า touched
 * (เปลี่ยนแผนกแล้วต้องถามก่อนทับ) · backend เก็บขาเดิมไว้ตอน update FE จึงเป็นฝ่ายเติมค่าตั้งต้นใหม่
 */
export function registerFromDocument(
  doc: AssetRegisterDocument,
): AssetRegisterForm {
  const calcDepre = doc.calc_depre ?? doc.depreciation_method !== "none";
  const leg = (key: AssetCategoryLegKey): AssetRegisterLeg => {
    const stored = doc.legs?.[key];
    const costCenterId = stored?.cost_center_id ?? null;
    const dimensions = stored?.dimensions ?? [];
    return {
      costCenterId,
      dimensions,
      touched: costCenterId !== null || dimensions.length > 0,
    };
  };
  return {
    id: doc.id,
    version: doc.doc_version ?? null,
    status: doc.doc_status,
    registerType: doc.register_type,
    code: doc.code,
    docDate: dateOrEmpty(doc.doc_date),
    acquireDate: dateOrEmpty(doc.acquire_date),
    invoiceDate: dateOrEmpty(doc.invoice_date),
    invoiceNo: doc.invoice_no ?? "",
    vendorName: doc.vendor_name ?? "",
    holderName: doc.holder_name ?? "",
    barcode: doc.barcode ?? "",
    specification: doc.specification ?? "",
    name: doc.name,
    description: doc.description ?? "",
    unitId: doc.unit_id ?? "",
    unitLabel: doc.unit?.name ?? doc.unit_name ?? "",
    sourceDocRef: doc.source_doc_ref ?? "",
    categoryId: doc.asset_category_id,
    categoryLabel: label(doc.asset_category_code, doc.asset_category_name),
    calcDepre,
    lifeYears: calcDepre ? (doc.useful_life_years ?? null) : null,
    salvageValue: num(doc.salvage_value),
    quantity: doc.quantity,
    unitCost: num(doc.unit_cost),
    currency: doc.currency_code,
    currencyId: doc.currency_id,
    rate: num(doc.exchange_rate) || 1,
    openingAccumDep: num(doc.opening_accum_dep),
    openingAsOfDate: dateOrEmpty(doc.opening_as_of_date),
    assetDepartmentId: doc.asset_department_id ?? "",
    assetDepartmentLabel: label(doc.department_code, doc.department_name),
    assetDepartmentCostCenterId: null,
    assetLocationId: doc.asset_location_id ?? "",
    assetLocationLabel: label(doc.location_code, doc.location_name),
    legs: {
      asset_cost: leg("asset_cost"),
      accum_dep: leg("accum_dep"),
      dep_expense: leg("dep_expense"),
    },
  };
}

/** ขาที่ยังเป็นค่าตั้งต้น (ไม่ touched) ตามหมวด · Dep Expense ให้ CC ของแผนกก่อนถ้ามี */
function defaultLegs(
  form: AssetRegisterForm,
  category: AssetCategoryMaster,
  departmentCostCenterId: string | null,
): AssetRegisterLegs {
  const next = { ...form.legs };
  for (const key of LEG_KEYS) {
    if (form.legs[key].touched) continue;
    const fromCategory = category.legs?.[key];
    next[key] = {
      costCenterId:
        key === "dep_expense" && departmentCostCenterId
          ? departmentCostCenterId
          : (fromCategory?.cost_center_id ?? null),
      dimensions: fromCategory?.dimensions ?? [],
      touched: false,
    };
  }
  return next;
}

/** เปลี่ยนหมวด: อายุ/ซาก/ธงค่าเสื่อมตามหมวดใหม่ และขาที่ยังไม่แก้กลับไปใช้ค่าตั้งต้นของหมวด */
export function applyCategory(
  form: AssetRegisterForm,
  category: AssetCategoryMaster,
): AssetRegisterForm {
  return {
    ...form,
    categoryId: category.id,
    categoryLabel: label(category.code, category.name),
    calcDepre: category.calc_depre,
    lifeYears: category.calc_depre
      ? (category.useful_life_years ?? null)
      : null,
    salvageValue: num(category.salvage_value),
    openingAccumDep: category.calc_depre ? form.openingAccumDep : 0,
    legs: defaultLegs(form, category, form.assetDepartmentCostCenterId),
  };
}

/** แผนกที่เลือกจาก lookup — `costCenterId` = CC ที่ผูกกับแผนก (ไม่บังคับ) */
export interface DepartmentChoice {
  id: string;
  label: string;
  costCenterId: string | null;
}

/**
 * เปลี่ยน Asset Department → เติม CC ขา Dep Expense ใหม่เมื่อแผนกมี CC
 * ขาที่ยังเป็นค่าตั้งต้น (ไม่แตะ / ว่าง / เท่า CC ของแผนกเดิม) เติมเงียบ ๆ ·
 * ผู้ใช้แก้ไว้แล้ว → ไม่ทับ คืน `overwriteCostCenterId` ให้ call site ถามก่อน
 */
export function applyDepartment(
  form: AssetRegisterForm,
  department: DepartmentChoice | null,
): { form: AssetRegisterForm; overwriteCostCenterId: string | null } {
  const next: AssetRegisterForm = {
    ...form,
    assetDepartmentId: department?.id ?? "",
    assetDepartmentLabel: department?.label ?? "",
    assetDepartmentCostCenterId: department?.costCenterId ?? null,
  };
  const target = department?.costCenterId ?? null;
  if (!target) return { form: next, overwriteCostCenterId: null };
  const leg = form.legs.dep_expense;
  const atDefault =
    !leg.touched ||
    leg.costCenterId === null ||
    leg.costCenterId === form.assetDepartmentCostCenterId;
  if (!atDefault)
    return {
      form: next,
      overwriteCostCenterId: leg.costCenterId === target ? null : target,
    };
  return {
    form: {
      ...next,
      legs: {
        ...next.legs,
        dep_expense: { ...leg, costCenterId: target, touched: false },
      },
    },
    overwriteCostCenterId: null,
  };
}

/**
 * ยอดประมาณการแบบเดียวกับ `computeRegisterAmounts` ฝั่ง backend:
 * ราคาทุนต่อชิ้นสกุลฐานปัด 2 ตำแหน่งก่อน แล้วค่อยคูณจำนวน ชิ้นจึงรวมได้เท่ายอด JV
 */
export function registerAmounts(form: AssetRegisterForm) {
  const baseUnitCost = round2(form.unitCost * form.rate);
  const salvage = form.salvageValue;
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
  | "locationRequired"
  | "departmentRequired"
  | "acquireDateRequired"
  | "acquireAfterDocDate"
  | "quantityInvalid"
  | "unitCostInvalid"
  | "rateInvalid"
  | "salvageInvalid"
  | "openingDateRequired"
  | "openingAccumInvalid"
  | "openingAccumOnNone";

/** กฎข้อแรกที่ฟอร์มผิด — ชุดเดียวกับ `registerViolation` ของ backend ให้ผู้ใช้เห็นก่อนกดบันทึก */
export function registerViolation(
  form: AssetRegisterForm,
): AssetRegisterViolation | null {
  if (!form.name.trim()) return "nameRequired";
  if (!form.categoryId) return "categoryRequired";
  if (!form.assetLocationId) return "locationRequired";
  if (!form.assetDepartmentId) return "departmentRequired";
  if (!form.acquireDate) return "acquireDateRequired";
  if (form.acquireDate > form.docDate) return "acquireAfterDocDate";
  if (
    !Number.isInteger(form.quantity) ||
    form.quantity < 1 ||
    form.quantity > MAX_REGISTER_QUANTITY
  )
    return "quantityInvalid";
  if (!(form.unitCost > 0)) return "unitCostInvalid";
  if (!(form.rate > 0)) return "rateInvalid";
  const amounts = registerAmounts(form);
  if (amounts.salvage < 0 || amounts.salvage > amounts.baseUnitCost)
    return "salvageInvalid";
  if (form.registerType === "normal") return null;
  if (!form.openingAsOfDate) return "openingDateRequired";
  if (form.openingAccumDep < 0 || form.openingAccumDep > amounts.depreciable)
    return "openingAccumInvalid";
  if (!form.calcDepre && form.openingAccumDep !== 0)
    return "openingAccumOnNone";
  return null;
}

/**
 * body ที่ส่ง backend — ใบปกติส่งช่องยอดยกมาเป็น null (backend ปฏิเสธถ้ามีค่า)
 * รหัส: ส่งเฉพาะเมื่อพิมพ์และยังไม่ใช่เลขชั่วคราว (โหมด auto backend ออกรหัสตอน submit)
 * อายุ/ซาก/ธงค่าเสื่อมไม่ส่ง — backend คัดลอกจากหมวด · ส่งครบสามขาเสมอ (ขาที่ส่งแทนที่ทั้งขา)
 */
export function toAssetRegisterPayload(
  form: AssetRegisterForm,
  baseCurrency: string,
): AssetRegisterPayload {
  const opening = form.registerType === "opening";
  const code = form.code.trim();
  const leg = (key: AssetCategoryLegKey) => ({
    cost_center_id: form.legs[key].costCenterId,
    dimensions: toDimensionPayload(form.legs[key].dimensions),
  });
  return {
    register_type: form.registerType,
    ...(code && !isDraftDocNo(code) ? { code } : {}),
    doc_date: form.docDate,
    name: form.name.trim(),
    description: form.description.trim() || null,
    unit_id: form.unitId || null,
    source_doc_ref: form.sourceDocRef.trim() || null,
    asset_category_id: form.categoryId,
    quantity: form.quantity,
    acquire_date: form.acquireDate,
    invoice_date: form.invoiceDate || null,
    invoice_no: form.invoiceNo.trim() || null,
    vendor_name: form.vendorName.trim() || null,
    holder_name: form.holderName.trim() || null,
    barcode: form.barcode.trim() || null,
    specification: form.specification.trim() || null,
    asset_location_id: form.assetLocationId,
    asset_department_id: form.assetDepartmentId,
    legs: {
      asset_cost: leg("asset_cost"),
      accum_dep: leg("accum_dep"),
      dep_expense: leg("dep_expense"),
    },
    currency_id: form.currencyId || null,
    exchange_rate: form.currency === baseCurrency ? 1 : form.rate,
    unit_cost: form.unitCost,
    opening_accum_dep: opening ? form.openingAccumDep : null,
    opening_as_of_date: opening ? form.openingAsOfDate || null : null,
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

/** ตัด action ที่ gateway จะปฏิเสธ: submit ต้อง `accounting.asset.create`, delete ต้อง `accounting.asset.delete`, void ต้อง `accounting.asset.void` */
export function assetRegisterActionsAllowed(
  actions: readonly AssetRegisterUiAction[],
  can: (permission: Permission) => boolean,
): AssetRegisterUiAction[] {
  return actions.filter((action) => {
    if (action === "submit") return can(PERMISSIONS.accounting.asset.create);
    if (action === "delete") return can(PERMISSIONS.accounting.asset.delete);
    if (action === "void") return can(PERMISSIONS.accounting.asset.void);
    return true;
  });
}

/**
 * วันสิ้นอายุ (ไม่นับวันนี้): วันที่ได้มา + N ปีปฏิทิน · 29 ก.พ. → 28 ก.พ. ในปีไม่อธิกสุรทิน
 * ตรงกับ `lifeEndDate` ฝั่ง backend · คิดบนสตริง `YYYY-MM-DD` ล้วน ไม่ผ่าน timezone ท้องถิ่น
 */
export function lifeEndDate(acquireDate: string, years: number): string {
  const [year, month, day] = acquireDate.slice(0, 10).split("-").map(Number);
  const target = year + years;
  const lastDay = new Date(Date.UTC(target, month, 0)).getUTCDate();
  const pad = (value: number, width = 2) => String(value).padStart(width, "0");
  return `${pad(target, 4)}-${pad(month)}-${pad(Math.min(day, lastDay))}`;
}

/** หมดอายุแล้วเมื่อ `today >= lifeEndDate` · ไม่มีปี (null) = ไม่มีป้าย · `today` เป็น `YYYY-MM-DD` */
export function isAssetExpired(
  acquireDate: string | null | undefined,
  years: number | null | undefined,
  today: string,
): boolean {
  if (!acquireDate || !years || years <= 0) return false;
  return today >= lifeEndDate(acquireDate, years);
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
