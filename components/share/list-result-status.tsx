import { useTranslations } from "use-intl";

interface ListResultStatusProps {
  /** กำลังโหลด หรือยังโชว์แถวของเงื่อนไขเดิมอยู่ */
  readonly busy: boolean;
  readonly total: number;
  /** มีคำค้นหรือตัวกรองอยู่ — ใช้เลือกข้อความตอนไม่พบรายการ */
  readonly filtered: boolean;
}

/**
 * บอกผลการค้น/กรองของหน้ารายการให้ screen reader
 *
 * ว่างระหว่างโหลด แล้วค่อยใส่ผล จึงอ่านทุกครั้งที่กรอง แม้จำนวนเท่าเดิม
 */
export function ListResultStatus({
  busy,
  total,
  filtered,
}: ListResultStatusProps) {
  const tc = useTranslations("common");
  const message = () => {
    if (busy) return "";
    if (total > 0) return tc("resultCount", { count: total });
    return filtered ? tc("noSearchResult") : tc("noDataFound");
  };
  return (
    <p role="status" className="sr-only">
      {message()}
    </p>
  );
}
