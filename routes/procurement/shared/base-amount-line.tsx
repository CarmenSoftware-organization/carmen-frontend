import { CellSub } from "@/components/ui/data-grid/cell-text";
import { useBaseAmount, type BaseAmountSource } from "./use-base-amount";

/**
 * ครอบเซลล์ในโหมดแก้ที่มี `BaseAmountLine` เป็นลูกตรง
 *
 * โหมดแก้จัดเซลล์กึ่งกลางแนวตั้ง — เว้นบนเท่าบรรทัดเล็กใต้ค่า (15px) ค่าจึงอยู่
 * แนวเดียวกับคอลัมน์อื่นในแถว
 */
export const BASE_AMOUNT_FIELD_CLASS = "has-[>[data-slot=cell-sub]]:pt-3.75";

/** ความกว้างขั้นต่ำของคอลัมน์ที่มียอดสกุลหลักหลักล้านอยู่ใต้ค่า ("= 12,345,678.90 THB") */
export const BASE_AMOUNT_COL_WIDTH = 140;

/** บรรทัดเล็กใต้ราคา "= 3,477.50 THB" — ยอดที่แปลงเป็นสกุลหลักด้วยเรตในฟอร์ม ใช้ดูอย่างเดียว */
export function BaseAmountLine(source: BaseAmountSource) {
  const text = useBaseAmount()(source);
  if (!text) return null;
  return (
    <CellSub className="text-right font-normal whitespace-nowrap tabular-nums">
      {text}
    </CellSub>
  );
}
