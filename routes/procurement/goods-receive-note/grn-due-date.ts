import { addDays } from "@/lib/date-utils";

/**
 * กฎวันครบกำหนดชำระจากวันที่ใบแจ้งหนี้ — ใช้ร่วมกันทั้งตอนผู้ใช้เลือกวันที่
 * (grn-form-header) และตอนเติมวันที่จากผลสแกนใบส่งของ (grn-form)
 * คืน `undefined` เมื่อไม่ต้องเปลี่ยนค่า
 */
export function resolvePaymentDueDate(
  invoiceDate: string | null | undefined,
  creditTermDays: number | null | undefined,
  currentDue: string | null | undefined,
): string | undefined {
  if (!invoiceDate) return undefined;
  if (creditTermDays != null) return addDays(invoiceDate, creditTermDays);
  if (currentDue && new Date(currentDue) < new Date(invoiceDate)) {
    return invoiceDate;
  }
  return undefined;
}
