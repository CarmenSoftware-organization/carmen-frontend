/**
 * ชนิดเอกสารในแท็บ History ของสินค้า — ค่าตรงกับ `doc_type` ที่ backend ส่ง
 * (`GET /api/:bu_code/products/:product_id/document-summary`)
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

/** ทุกค่าของ `ProductHistoryDocType` ตามลำดับแถวในตารางสรุป */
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
 * หนึ่งแถวของตารางสรุปในแท็บ History = เอกสารชนิดหนึ่งที่มีสินค้านี้
 *
 * - backend ส่งมาเฉพาะชนิดที่มีอย่างน้อยหนึ่งใบ และเฉพาะชนิดที่ผู้ใช้มีสิทธิ์ดู
 * - ไม่นับใบ draft (หน้า list ที่ลิงก์ไปแสดงทุกสถานะ ตัวเลขจึงต่างกันได้เท่าจำนวน draft)
 * - `last_doc_date` เป็น null ได้ (ใบ SI/SO เก่าบางใบไม่มีวันที่)
 */
export interface ProductHistorySummaryRow {
  readonly doc_type: ProductHistoryDocType;
  readonly doc_count: number;
  readonly last_doc_date: string | null;
}
