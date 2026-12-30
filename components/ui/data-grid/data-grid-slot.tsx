import type { ReactNode } from "react";
import { flexRender } from "@tanstack/react-table";

interface DataGridSlotProps<TContext extends object> {
  /** `columnDef.header` / `columnDef.cell` */
  readonly def: Parameters<typeof flexRender<TContext>>[0];
  readonly context: TContext;
}

/**
 * วาด header/cell ของคอลัมน์ โดยไม่ mount ใหม่เมื่อคอลัมน์ถูกสร้างใหม่
 *
 * `flexRender` ถือฟังก์ชัน cell เป็น component — hook ของตารางที่ประกาศคอลัมน์ใหม่ทุก render
 * จึงทำให้ปุ่มทุกปุ่มในตารางถูกถอดแล้วสร้างใหม่ โฟกัสหลุดตอนกดเรียง และกล่องยืนยันไม่มีปุ่ม
 * ให้คืนโฟกัส · ที่นี่ component เป็นตัวเดิมเสมอ แล้วเรียกฟังก์ชันข้างใน (hook ใน cell ยังใช้ได้)
 */
export function DataGridSlot<TContext extends object>({
  def,
  context,
}: DataGridSlotProps<TContext>): ReactNode {
  // context เป็นตัวเดิมแต่ค่าข้างในเปลี่ยน (ติ๊ก · เรียง) — ห้ามให้ compiler จำผล
  "use no memo";
  if (typeof def === "function" && !def.prototype?.isReactComponent)
    return (def as (context: TContext) => ReactNode)(context);
  return flexRender(def, context);
}
