/**
 * ค่าตัวกรอง Type ของหน้า Inventory Adjustment ใน URL (`type|string:stock-in`) → clause
 * ที่ gateway รับ (`type|string:stock_in`) — ขีดกลางเป็นรูปแบบของหน้าบ้าน ค่า enum ฝั่ง
 * backend (`enum_adjustment_type`) เป็นขีดล่าง
 *
 * @param value - ค่าจาก URL
 * @returns clause ที่ส่งให้ backend
 */
export function toAdjustmentTypeClause(value: string): string {
  return value.replace(/:(stock|eop)-(in|out)$/, ":$1_$2");
}
