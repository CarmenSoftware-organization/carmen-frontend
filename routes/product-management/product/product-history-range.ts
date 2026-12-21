import { endOfDay, startOfDay } from "date-fns";
import type { DateRange } from "@/components/ui/date-range-picker";

/**
 * ช่วงวันที่จาก `DateRangePicker` → ขอบเวลาที่ส่งให้ API แท็บ History
 *
 * ต้นวันแรกถึงท้ายวันสุดท้าย **ตามเวลาเครื่อง** — ตารางแสดงวันที่เอกสารตามเวลาเครื่อง
 * ช่วงจึงตรงกับวันที่ที่ผู้ใช้เห็นเสมอ (วันที่เอกสารใน DB เก็บปนกันทั้งเที่ยงคืน UTC
 * และเที่ยงคืนไทย ถ้าส่งเป็นวันแบบ UTC ใบที่เก็บเที่ยงคืนไทยจะไปตกวันข้าง ๆ)
 *
 * เลือกวันแรกแล้วยังไม่เลือกวันสุดท้าย = กรองวันนั้นวันเดียว ปุ่มของ picker ก็แสดง
 * วันเดียวอยู่แล้ว
 *
 * @param range - ค่าจาก picker (`from`/`to` เป็น ISO หรือสตริงว่าง)
 * @returns `startAt` / `endAt` แบบ ISO หรือว่างทั้งคู่เมื่อยังไม่ได้เลือก
 */
export function toHistoryRange(range: DateRange): {
  startAt?: string;
  endAt?: string;
} {
  if (!range.from) return {};
  const from = new Date(range.from);
  const to = range.to ? new Date(range.to) : from;
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return {};
  return {
    startAt: startOfDay(from).toISOString(),
    endAt: endOfDay(to).toISOString(),
  };
}
