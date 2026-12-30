import type {
  AssetPreRegisterItemPayload,
  AssetPreRegisterLine,
} from "./use-asset-pre-register";
import { ASSET_PRE_REGISTER_MAX_ITEMS } from "./use-asset-pre-register";

export const ASSET_PRE_REGISTER_PATH = "/asset/pre-register";
/** ตรงกับ `name.max` ของ backend */
export const PRE_REGISTER_NAME_MAX = 200;

/**
 * แบ่งจำนวนของบรรทัดเป็น k ชิ้น — k-1 ชิ้นแรกได้ ceil(total/k) ชิ้นสุดท้ายได้ที่เหลือ
 * (8 แบ่ง 3 = [3,3,2]) · ถ้าชิ้นสุดท้ายจะเหลือไม่ถึง 1 (4 แบ่ง 3) กระจายเท่า ๆ กัน ([2,1,1])
 * ค่าที่แบ่งไม่ได้ (k > total, ไม่ใช่จำนวนเต็ม) คืน [] — ตรงกับ `splitQuantity` ของ backend
 */
export function splitQuantity(total: number, k: number): number[] {
  if (!Number.isInteger(total) || !Number.isInteger(k)) return [];
  if (total < 1 || k < 1 || k > total) return [];
  const head = Math.ceil(total / k);
  const last = total - head * (k - 1);
  if (last >= 1) return [...Array<number>(k - 1).fill(head), last];
  const base = Math.floor(total / k);
  const extra = total % k;
  return Array.from({ length: k }, (_, i) => base + (i < extra ? 1 : 0));
}

/** จำนวนชิ้นสูงสุดที่แบ่งได้ — ไม่เกินจำนวนของบรรทัดและเพดานของ backend */
export const maxSplitCount = (total: number) =>
  Math.max(1, Math.min(total, ASSET_PRE_REGISTER_MAX_ITEMS));

/** วันที่ใบแจ้งหนี้ → `YYYY-MM-DD` (backend ส่งวันล้วน เก็บเป็น UTC จึงตัดตรง ๆ ไม่ผ่าน timezone) */
export const lineInvoiceDay = (
  line: Pick<AssetPreRegisterLine, "invoice_date">,
) => line.invoice_date.slice(0, 10);

export interface PreRegisterRow {
  readonly key: number;
  readonly quantity: number;
  readonly name: string;
  readonly categoryId: string | null;
  readonly locationId: string | null;
  readonly departmentId: string | null;
}

export function newRow(
  key: number,
  quantity: number,
  name: string,
  from?: Pick<PreRegisterRow, "categoryId" | "locationId" | "departmentId">,
): PreRegisterRow {
  return {
    key,
    quantity,
    name,
    categoryId: from?.categoryId ?? null,
    locationId: from?.locationId ?? null,
    departmentId: from?.departmentId ?? null,
  };
}

export const rowsQuantity = (rows: readonly PreRegisterRow[]) =>
  rows.reduce(
    (sum, row) => sum + (Number.isFinite(row.quantity) ? row.quantity : 0),
    0,
  );

export const isRowComplete = (row: PreRegisterRow) =>
  Number.isInteger(row.quantity) &&
  row.quantity >= 1 &&
  row.name.trim().length > 0 &&
  row.name.length <= PRE_REGISTER_NAME_MAX &&
  !!row.categoryId &&
  !!row.locationId &&
  !!row.departmentId;

/** ลงทะเบียนได้เมื่อทุกแถวครบและผลรวมจำนวน = จำนวนของบรรทัด (วันที่ต้องไม่ว่าง) */
export function canRegister(
  rows: readonly PreRegisterRow[],
  lineQuantity: number,
  docDate: string,
  acquireDate: string,
): boolean {
  return (
    rows.length >= 1 &&
    rows.length <= ASSET_PRE_REGISTER_MAX_ITEMS &&
    !!docDate &&
    !!acquireDate &&
    rows.every(isRowComplete) &&
    rowsQuantity(rows) === lineQuantity
  );
}

export function toItemsPayload(
  rows: readonly PreRegisterRow[],
  docDate: string,
  acquireDate: string,
): AssetPreRegisterItemPayload[] {
  return rows.map((row) => ({
    quantity: row.quantity,
    name: row.name.trim(),
    asset_category_id: row.categoryId!,
    asset_location_id: row.locationId!,
    asset_department_id: row.departmentId!,
    doc_date: docDate,
    acquire_date: acquireDate,
  }));
}

/** แถวของตารางที่ void ได้ / ลงทะเบียนได้ ตามสถานะ */
export const canRegisterLine = (line: Pick<AssetPreRegisterLine, "status">) =>
  line.status === "pending";
export const canVoidLine = (line: Pick<AssetPreRegisterLine, "status">) =>
  line.status === "pending" || line.status === "registered";
export const canUnvoidLine = (line: Pick<AssetPreRegisterLine, "status">) =>
  line.status === "void";

/** KPI ของหน้ารายการ — นับเฉพาะแถวในหน้าที่โหลด */
export function preRegisterKpis(rows: readonly AssetPreRegisterLine[]) {
  let pending = 0;
  let registered = 0;
  let pendingAmount = 0;
  for (const row of rows) {
    if (row.status === "pending") {
      pending += 1;
      pendingAmount += Number(row.total_amount) || 0;
    } else if (row.status === "registered") registered += 1;
  }
  return { pending, registered, pendingAmount };
}
