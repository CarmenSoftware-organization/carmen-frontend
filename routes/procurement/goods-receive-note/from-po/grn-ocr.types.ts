/** รหัสข้อผิดพลาดของสแกนใบส่งของ (`ApiError.appCode`) */
export const GRN_OCR_ERROR_CODES = {
  NOT_CONFIGURED: "GRN_OCR_NOT_CONFIGURED",
  UNREADABLE_DOCUMENT: "GRN_OCR_UNREADABLE_DOCUMENT",
  TOO_MANY_PO_LINES: "GRN_OCR_TOO_MANY_PO_LINES",
  UNSUPPORTED_FILE: "GRN_OCR_UNSUPPORTED_FILE",
  FILE_TOO_LARGE: "GRN_OCR_FILE_TOO_LARGE",
  SERVICE_FAILED: "GRN_OCR_SERVICE_FAILED",
  TIMEOUT: "GRN_OCR_TIMEOUT",
} as const;

export interface OcrRaw {
  text?: string | null;
  qty?: number | null;
  unit?: string | null;
  unit_price?: number | null;
  discount?: { amount: number; type: "percent" | "amount" } | null;
}

export interface OcrLineResult {
  po_detail_id: string;
  result: "match" | "not_match" | "not_found";
  /** หน่วยสั่งซื้อของบรรทัด PO เสมอ · ทศนิยมได้ */
  qty: number;
  confidence?: number | null;
  price_check: "match" | "mismatch" | "absent";
  raw?: OcrRaw | null;
}

export interface OcrMatchResponse {
  request_id: string;
  pages_processed: number;
  document: {
    doc_no?: string | null;
    doc_date?: string | null;
    vendor_name?: string | null;
    vendor_tax_id?: string | null;
    vendor_match?: boolean | null;
  };
  lines: OcrLineResult[];
  unmatched_doc_lines: { raw: OcrLineResult["raw"] }[];
  /** ว่าง = ผู้ขายไม่มีบรรทัดค้างรับ จึงไม่ได้อัปโหลดไฟล์ */
  file_token: string;
  file_name: string;
}
