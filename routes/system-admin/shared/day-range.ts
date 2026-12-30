/**
 * วันที่ที่เลือก → ช่วงเวลา UTC ของวันนั้น**ตามเวลาเครื่องผู้ใช้** (ตารางแสดงเวลาท้องถิ่น)
 * วันสุดท้ายนับถึงสิ้นวัน
 */
export function dayRangeToUtc(value: string | undefined) {
  const match = /\|date_range:(\d+)-(\d+)-(\d+),(\d+)-(\d+)-(\d+)$/.exec(
    value ?? "",
  );
  if (!match) return {};
  const [y1, m1, d1, y2, m2, d2] = match.slice(1).map(Number);
  return {
    start_date: new Date(y1, m1 - 1, d1).toISOString(),
    end_date: new Date(y2, m2 - 1, d2, 23, 59, 59, 999).toISOString(),
  };
}
