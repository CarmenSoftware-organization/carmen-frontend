import type { DateRange } from "@/components/ui/date-range-picker";
import type { DateRangeValue } from "./date-range-filter";

const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

function toDateOnly(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * วันตามปฏิทินของเครื่อง (yyyy-MM-dd) จากค่าที่ picker เก็บใน URL
 *
 * picker เก็บเที่ยงคืนท้องถิ่นเป็น ISO แบบ UTC — วันที่ 10 ในเวลาไทยคือ
 * `2026-12-09T17:00:00.000Z` ตัด 10 ตัวแรกตรง ๆ จึงได้วันก่อนหน้า (ของเดิมเลือก
 * 10–15 ธ.ค. แล้วส่ง 9–14 ไป) ค่าที่เป็นวันล้วนอยู่แล้วใช้ตามนั้น ค่าที่อ่านไม่ออกคืน ""
 */
function localDayOf(value: string): string {
  if (!value) return "";
  if (CALENDAR_DAY.test(value)) return value;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : toDateOnly(d);
}

/**
 * ตัด clause `created_at|daterange:from,to` จากช่วงวันที่ — custom picker (ถ้ามี)
 * มาก่อน preset เสมอ (ของเดิม `buildTransactionFilter` ก่อน migrate)
 *
 * @param pickerDateRange - ช่วงจาก custom picker (ค่าใน URL `created_at_from/to`)
 * @param dateRange - preset (today / 7d / 30d / this_month) หรือ "" ถ้าไม่เลือก
 * @param today - วันนี้ (ให้เทสต์กำหนดได้)
 * @returns clause หรือ "" เมื่อไม่มีช่วงวันที่
 */
export function buildDateRangeClause(
  pickerDateRange: DateRange | undefined,
  dateRange: DateRangeValue | "",
  today: Date = new Date(),
): string {
  let fromStr: string | null = null;
  let toStr: string | null = null;
  if (pickerDateRange?.from) {
    fromStr = localDayOf(pickerDateRange.from);
    toStr = localDayOf(pickerDateRange.to ?? pickerDateRange.from);
  } else if (dateRange) {
    toStr = toDateOnly(today);
    if (dateRange === "today") {
      fromStr = toStr;
    } else if (dateRange === "7d") {
      const from = new Date(today);
      from.setDate(from.getDate() - 7);
      fromStr = toDateOnly(from);
    } else if (dateRange === "30d") {
      const from = new Date(today);
      from.setDate(from.getDate() - 30);
      fromStr = toDateOnly(from);
    } else if (dateRange === "this_month") {
      const from = new Date(today.getFullYear(), today.getMonth(), 1);
      fromStr = toDateOnly(from);
    }
  }
  if (fromStr && toStr) return `created_at|daterange:${fromStr},${toStr}`;
  return "";
}
