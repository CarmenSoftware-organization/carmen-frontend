import { formatDate } from "@/lib/date-utils";

/**
 * ฟิลด์ที่ไม่เอามาแสดง
 * - updated_at/updated_by_id/doc_version: ขยับทุกครั้งที่บันทึก ไม่ได้บอกว่าผู้ใช้
 *   แก้อะไร (ตรงกับ HOUSEKEEPING_FIELDS ฝั่ง backend ที่ไม่นับใน `has_changes`)
 * - history/workflow_history: JSON ก้อนใหญ่ที่ระบบเขียนเอง อ่านไม่รู้เรื่องใน diff
 *   และประวัติ workflow มีหน้าเฉพาะของมันอยู่แล้ว
 * - stages_status/user_action/last_action_*: สถานะภายในของ workflow — ใครทำและเมื่อไร
 *   อยู่บนหัวของ log แถวนั้นแล้ว
 */
export const HIDDEN_FIELDS = new Set([
  "updated_at",
  "updated_by_id",
  "doc_version",
  "history",
  "workflow_history",
  "stages_status",
  "user_action",
  "last_action_by_id",
  "last_action_at_date",
]);

const ROW_NAME_FIELDS = [
  "product_name",
  "product_local_name",
  "name",
  "product_code",
  "location_name",
  "description",
];

export function humanize(value: string): string {
  return value
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * ชื่อตารางลูก → หัวข้อที่ผู้ใช้อ่านรู้เรื่อง เช่น `tb_purchase_request_detail`
 * → `Detail` โดยตัด `tb_` และชื่อเอกสารแม่ที่ซ้ำอยู่ข้างหน้าออก (ผู้ใช้ไม่รู้จัก
 * ชื่อตารางจริง และรู้อยู่แล้วว่ากำลังดูเอกสารใบไหน)
 * @param relation - ชื่อ relation จาก diff
 * @param entityType - entity_type ของ log ใช้ตัดคำนำหน้าที่ซ้ำ
 * @returns หัวข้อของบล็อกตารางลูก
 */
export function relationLabel(relation: string, entityType: string): string {
  const parent = entityType.replace(/^tb_/, "");
  const name = relation.replace(/^tb_/, "");
  const stripped = name.startsWith(`${parent}_`)
    ? name.slice(parent.length + 1)
    : name;
  return humanize(stripped || name);
}

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

/**
 * ค่าในประวัติเป็นข้อความที่อ่านได้ — เวลา UTC ของ API แปลงเป็นเวลาท้องถิ่นตามรูปแบบของผู้ใช้
 * เที่ยงคืน UTC พอดีคือฟิลด์วันที่ล้วน (เช่น `sr_date`) จึงไม่ต่อเวลาให้ดูเหมือนมีเวลาจริง
 */
export function formatValue(value: unknown, dateFormat: string): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string" && ISO_INSTANT.test(value))
    return formatDate(
      value,
      /T00:00:00(\.0+)?Z$/.test(value) || dateFormat.includes("HH")
        ? dateFormat
        : `${dateFormat} HH:mm:ss`,
    );
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/**
 * ชื่อเรียกแถวลูกให้คนอ่านรู้ว่าเป็นแถวไหน เช่น `#2 · Coffee Beans`
 * diff ของแถวที่ถูกแก้ให้มาแค่ id กับฟิลด์ที่เปลี่ยน จึงต้องหาแถวจริงใน snapshot
 * มาตั้งชื่อ ไม่งั้นผู้ใช้เห็นแค่ตัวเลขที่เปลี่ยนโดยไม่รู้ว่าของรายการไหน
 * @param row - แถวจาก snapshot (undefined ได้ถ้าหาไม่เจอ)
 * @param fallbackId - id ของแถว ใช้เมื่อไม่มีฟิลด์ชื่อให้อ่าน
 * @returns ข้อความสั้นสำหรับหัวแถว
 */
export function rowLabelOf(
  row: Record<string, unknown> | undefined,
  fallbackId: string,
): string {
  const sequence = row?.sequence_no;
  const name = ROW_NAME_FIELDS.map((key) => row?.[key]).find(
    (value) => typeof value === "string" && value.trim(),
  );
  const parts: string[] = [];
  if (sequence !== null && sequence !== undefined && sequence !== "")
    parts.push(`#${String(sequence)}`);
  if (name) parts.push(String(name));
  return parts.length ? parts.join(" · ") : fallbackId.slice(0, 8);
}

export function indexRows(
  snapshot: Record<string, unknown> | null,
  relation: string,
): Map<string, Record<string, unknown>> {
  const rows = snapshot?.[relation];
  const byId = new Map<string, Record<string, unknown>>();
  if (!Array.isArray(rows)) return byId;
  for (const row of rows) {
    if (row && typeof row === "object" && typeof row.id === "string")
      byId.set(row.id, row as Record<string, unknown>);
  }
  return byId;
}
