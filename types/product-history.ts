/**
 * ชนิดของแถวในแท็บ History ของสินค้า — ค่าตรงกับ `doc_type` ที่ backend ส่ง
 * (`GET /api/:bu_code/products/:product_id/document-history`)
 *
 * `eop_in` / `eop_out` คือใบ Stock In / Stock Out ที่ประเภทการปรับเป็นแบบปิดงวด (EOP)
 */
export type ProductHistoryDocType =
  | "purchase_request"
  | "purchase_order"
  | "good_received_note"
  | "credit_note"
  | "store_requisition"
  | "stock_in"
  | "stock_out"
  | "eop_in"
  | "eop_out"
  | "price_list";

/**
 * หนึ่งแถวของแท็บ History = บรรทัดสินค้าหนึ่งบรรทัดในเอกสารหนึ่งใบ
 *
 * - `doc_date` เป็น null ได้ (ใบ SI/SO เก่าบางใบไม่มีวันที่ — backend เรียงตามเวลาที่สร้างแทน)
 * - `price` เป็น null เมื่อเอกสารชนิดนั้นไม่มีราคา (SR) หรือ workflow ซ่อนราคาจากผู้ใช้คนนี้ (PR/PO)
 * - `location_name` ของ SR เป็น "ต้นทาง → ปลายทาง" ของ PO ที่ไปหลาย location คั่นด้วย ", "
 */
export interface ProductHistoryRow {
  readonly doc_type: ProductHistoryDocType;
  readonly doc_id: string;
  readonly doc_no: string | null;
  readonly doc_date: string | null;
  readonly doc_status: string | null;
  readonly location_name: string | null;
  readonly vendor_name: string | null;
  readonly qty: number | null;
  readonly unit_name: string | null;
  readonly price: number | null;
  readonly line_id: string;
}

/** ทุกค่าของ `ProductHistoryDocType` ตามลำดับที่ตัวกรองชนิดเอกสารแสดง */
export const PRODUCT_HISTORY_DOC_TYPES = [
  "purchase_request",
  "purchase_order",
  "good_received_note",
  "credit_note",
  "store_requisition",
  "stock_in",
  "stock_out",
  "eop_in",
  "eop_out",
  "price_list",
] as const satisfies readonly ProductHistoryDocType[];

/**
 * สิ่งที่แท็บ History ขอจาก backend หนึ่งครั้ง
 *
 * - `docTypes` ว่าง = ทุกชนิด
 * - `startAt` / `endAt` เป็นเวลาแบบ ISO รวมขอบทั้งสองข้าง (ต้นวันแรก / ท้ายวันสุดท้าย
 *   ตามเวลาเครื่อง — ช่วงจึงตรงกับวันที่ที่ตารางแสดง) ไม่ใส่ = ไม่จำกัดฝั่งนั้น
 * - `sort` ทิศของวันที่เอกสาร `desc` = ใหม่ไปเก่า
 */
export interface ProductHistoryQuery {
  readonly page: number;
  readonly perpage: number;
  readonly docTypes: readonly ProductHistoryDocType[];
  readonly startAt?: string;
  readonly endAt?: string;
  readonly sort: "asc" | "desc";
}
