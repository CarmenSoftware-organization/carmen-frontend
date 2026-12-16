import { round2 } from "@/lib/currency-utils";
import { isoToDateInput } from "@/lib/date-utils";
import type {
  AssetDisposalDocument,
  AssetDisposalPayload,
  AssetDisposalPreviewPayload,
  AssetDisposalStatus,
  AssetDisposalType,
} from "./use-asset-disposal";

export const ASSET_DISPOSAL_PATH = "/asset/disposal";
/** ตรงกับ `quantity.max` ของ backend */
export const MAX_DISPOSAL_QUANTITY = 999_999;
/** เวลารอหลังผู้ใช้หยุดแก้ช่องที่กำหนดยอด ก่อนยิง preview */
export const DISPOSAL_PREVIEW_DEBOUNCE_MS = 400;

/** ข้อมูลในฟอร์ม — วันที่เป็น `YYYY-MM-DD`, ช่องเลือกที่ว่างเป็น "" */
export interface AssetDisposalForm {
  id: string;
  version: number | null;
  status: AssetDisposalStatus;
  /** เลขที่ใบ · เลขชั่วคราว `DRAFT-…` จนกว่าจะส่ง */
  docNo: string;
  docDate: string;
  disposalDate: string;
  type: AssetDisposalType;
  /** ใบ Register ที่ชิ้นนี้มาจาก — "" เมื่อเปิดใบเดิม (response ไม่บอก) จนกว่าผู้ใช้เลือกใหม่ */
  registerId: string;
  assetId: string;
  /** Asset No. · ชื่อ — ป้ายของชิ้นที่เลือก */
  assetLabel: string;
  trackingMode: "unit" | "lot";
  /** จำนวนสูงสุดที่จำหน่ายได้ (ล็อตเท่านั้น) · null = ยังไม่รู้ */
  maxQuantity: number | null;
  quantity: number;
  description: string;
  saleAmount: number;
  vatRate: number;
  cashAccountId: string;
  gainLossAccountId: string;
}

export function newAssetDisposal(today: string): AssetDisposalForm {
  return {
    id: "",
    version: null,
    status: "draft",
    docNo: "",
    docDate: today,
    disposalDate: today,
    type: "sale",
    registerId: "",
    assetId: "",
    assetLabel: "",
    trackingMode: "unit",
    maxQuantity: null,
    quantity: 1,
    description: "",
    saleAmount: 0,
    vatRate: 0,
    cashAccountId: "",
    gainLossAccountId: "",
  };
}

const num = (value: number | string | null | undefined) => Number(value ?? 0);
const label = (...parts: (string | null | undefined)[]) =>
  parts.filter(Boolean).join(" · ");

export function disposalFromDocument(
  doc: AssetDisposalDocument,
): AssetDisposalForm {
  return {
    id: doc.id,
    version: doc.doc_version ?? null,
    status: doc.doc_status,
    docNo: doc.doc_no,
    docDate: isoToDateInput(doc.doc_date),
    disposalDate: isoToDateInput(doc.disposal_date),
    type: doc.disposal_type,
    registerId: "",
    assetId: doc.asset_id,
    assetLabel: label(doc.asset_no, doc.asset_name),
    trackingMode: doc.asset_category_tracking_mode ?? "unit",
    maxQuantity: doc.asset_remain_qty ?? null,
    quantity: doc.quantity,
    description: doc.description ?? "",
    saleAmount: num(doc.sale_amount),
    vatRate: num(doc.vat_rate),
    cashAccountId: doc.cash_account_id ?? "",
    gainLossAccountId: doc.gain_loss_account_id ?? "",
  };
}

export type AssetDisposalViolation =
  | "assetRequired"
  | "disposalDateRequired"
  | "quantityInvalid"
  | "quantityExceeds"
  | "saleAmountInvalid"
  | "vatRateInvalid";

/** กฎข้อแรกที่ฟอร์มผิด — ชุดเดียวกับที่ backend ตรวจตอนบันทึก ให้ผู้ใช้เห็นก่อนกดบันทึก */
export function disposalViolation(
  form: AssetDisposalForm,
): AssetDisposalViolation | null {
  if (!form.assetId) return "assetRequired";
  if (!form.disposalDate) return "disposalDateRequired";
  if (form.trackingMode === "lot") {
    if (
      !Number.isInteger(form.quantity) ||
      form.quantity < 1 ||
      form.quantity > MAX_DISPOSAL_QUANTITY
    )
      return "quantityInvalid";
    if (form.maxQuantity !== null && form.quantity > form.maxQuantity)
      return "quantityExceeds";
  }
  if (form.type === "sale") {
    if (!(form.saleAmount >= 0)) return "saleAmountInvalid";
    if (!(form.vatRate >= 0 && form.vatRate <= 100)) return "vatRateInvalid";
  }
  return null;
}

/**
 * ฟิลด์ที่กำหนดยอด — ใช้ทั้ง preview และ payload
 * ชิ้นเดี่ยวไม่ส่งจำนวน (backend ตัดทั้งชิ้น) · ตัดจำหน่ายไม่ส่งราคา/VAT/บัญชีเงินรับ
 */
function amountInputs(form: AssetDisposalForm): AssetDisposalPreviewPayload {
  const sale = form.type === "sale";
  return {
    disposal_date: form.disposalDate,
    disposal_type: form.type,
    asset_id: form.assetId,
    quantity: form.trackingMode === "lot" ? form.quantity : null,
    sale_amount: sale ? form.saleAmount : null,
    vat_rate: sale ? form.vatRate : null,
    cash_account_id: sale ? form.cashAccountId || null : null,
    gain_loss_account_id: form.gainLossAccountId || null,
  };
}

/** body ของ preview · null = ฟอร์มยังไม่พอจะคำนวณ (ไม่ยิง) */
export function toPreviewPayload(
  form: AssetDisposalForm,
): AssetDisposalPreviewPayload | null {
  return disposalViolation(form) ? null : amountInputs(form);
}

export function toAssetDisposalPayload(
  form: AssetDisposalForm,
): AssetDisposalPayload {
  return {
    ...amountInputs(form),
    doc_date: form.docDate,
    description: form.description.trim() || null,
  };
}

/** ค่าที่ preview คืนมาแทนยอดที่บันทึกไว้ — ใช้ตอนแก้ฟอร์ม (ใบที่บันทึกแล้วอ่านจากตัวใบเอง) */
export interface DisposalAmounts {
  saleAmount: number;
  vatAmount: number;
  costOut: number;
  accumDepOut: number;
  depreciationToDate: number;
  nbv: number;
  gainLoss: number;
}

export function amountsFromDocument(
  doc: AssetDisposalDocument,
): DisposalAmounts {
  return {
    saleAmount: num(doc.sale_amount),
    vatAmount: num(doc.vat_amount),
    costOut: num(doc.cost_out),
    accumDepOut: num(doc.accum_dep_out),
    depreciationToDate: num(doc.depreciation_to_date),
    nbv: num(doc.nbv),
    gainLoss: num(doc.gain_loss),
  };
}

/** ยอดรวมของแถวในหน้ารายการ — ใช้ทำแถบ KPI (นับเฉพาะหน้าที่โหลดอยู่) */
export function disposalKpis(rows: readonly AssetDisposalDocument[]) {
  let inReview = 0;
  let saleProceeds = 0;
  let gainLoss = 0;
  for (const row of rows) {
    if (row.doc_status === "in_review") inReview += 1;
    if (row.doc_status !== "posted") continue;
    saleProceeds += num(row.sale_amount);
    gainLoss += num(row.gain_loss);
  }
  return {
    inReview,
    saleProceeds: round2(saleProceeds),
    gainLoss: round2(gainLoss),
  };
}
