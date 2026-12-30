import {
  HIDDEN_FIELDS,
  humanize,
  relationLabel,
  rowLabelOf,
} from "@/components/share/activity-format";
import type { ActivityLog } from "@/types/activity-log";

type Row = Record<string, unknown>;

const isRow = (v: unknown): v is Row =>
  !!v && typeof v === "object" && !Array.isArray(v);
const isEmpty = (v: Row | null) => !v || Object.keys(v).length === 0;

/**
 * `old_data` ที่เป็นแค่เงื่อนไขของคำสั่ง (`{ where }`) ไม่ใช่ภาพก่อนแก้ — ตัวดักของ Prisma ฝั่ง
 * backend บันทึกแบบนี้เมื่อไม่ได้อ่านแถวเดิมไว้ก่อน เอาไปเทียบกับ `new_data` จะได้ว่า
 * "เปลี่ยนทุกฟิลด์" ซึ่งไม่จริง
 */
const isWhereOnly = (v: Row | null) =>
  !!v && Object.keys(v).length === 1 && isRow(v.where);

/** `new_data` ของคำสั่งแก้หลายแถวพร้อมกัน — `data` คือฟิลด์ที่ตั้งค่า `count` คือจำนวนแถว */
function bulkOf(log: ActivityLog): { data: Row; count: number } | null {
  const d = log.new_data;
  if (!d || Object.keys(d).length !== 2 || typeof d.count !== "number")
    return null;
  if (isRow(d.data)) return { data: d.data, count: d.count };
  // createMany: หลายแถว ค่าต่างกันทุกแถว เหลือให้บอกได้แค่จำนวน
  return Array.isArray(d.data) ? { data: {}, count: d.count } : null;
}

/** รู้อะไรบ้างเกี่ยวกับการเปลี่ยนแปลงครั้งนี้ — แสดงเกินกว่านี้คือเดา */
export type ActivityEvidence =
  /** มีทั้งก่อนและหลัง เทียบได้จริง */
  | { kind: "diff" }
  /** มีภาพเดียว: สร้าง · ลบ · หรือแก้โดยไม่ได้เก็บค่าก่อนแก้ (`beforeMissing`) */
  | { kind: "snapshot"; values: Row; count?: number; beforeMissing: boolean }
  | { kind: "none" };

export function getEvidence(log: ActivityLog): ActivityEvidence {
  if (log.entity_type === "auth") return { kind: "none" };
  const before =
    isEmpty(log.old_data) || isWhereOnly(log.old_data) ? null : log.old_data;
  const created = log.action === "create";
  const bulk = bulkOf(log);
  if (bulk)
    return {
      kind: "snapshot",
      values: bulk.data,
      count: bulk.count,
      beforeMissing: !created,
    };
  const after = isEmpty(log.new_data) ? null : log.new_data;
  if (before && after) return { kind: "diff" };
  if (after)
    return { kind: "snapshot", values: after, beforeMissing: !created };
  if (before) return { kind: "snapshot", values: before, beforeMissing: false };
  return { kind: "none" };
}

// เลขเอกสารของตัวรายการเอง — `invoice_no` ท้ายสุดเพราะบนใบรับสินค้าคือเลขใบของผู้ขาย
const DOC_NO_FIELDS = [
  "sr_no",
  "pr_no",
  "po_no",
  "grn_no",
  "cn_no",
  "si_no",
  "so_no",
  "jv_no",
  "spot_check_no",
  "physical_count_no",
  "inventory_doc_no",
  "pricelist_no",
  "invoice_no",
];

/** เลขที่หรือชื่อที่ใช้เรียกรายการนี้ — ว่างเมื่อ log ไม่ได้เก็บอะไรที่คนอ่านรู้เรื่องไว้ */
export function getRecordName(log: ActivityLog): string {
  const row = isEmpty(log.new_data) ? log.old_data : log.new_data;
  if (!row || log.entity_type === "auth" || bulkOf(log)) return "";
  const text = (key: string) => {
    const v = row[key];
    return typeof v === "string" ? v.trim() : "";
  };
  if (log.entity_type.endsWith("_detail")) return rowLabelOf(row, "");
  const docNo = DOC_NO_FIELDS.map(text).find(Boolean);
  if (docNo) return docNo;
  const named = [text("code"), text("name")].filter(Boolean).join(" · ");
  return named || text("key") || text("file_name") || text("title");
}

// ระบบเขียนเองทุกครั้งที่เอกสารเดินขั้น ไม่ใช่สิ่งที่ผู้ใช้แก้
const BOOKKEEPING = new Set([
  "id",
  "last_action",
  "last_action_by_name",
  "created_at",
  "created_by_id",
]);

const isChildTable = (v: unknown): v is Row[] =>
  Array.isArray(v) && v.length > 0 && v.every(isRow);

function changedKeys(before: Row, after: Row): string[] {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (key) =>
      JSON.stringify(before[key] ?? null) !==
      JSON.stringify(after[key] ?? null),
  );
}

export interface ChangedField {
  label: string;
  /** ค่าสั้นที่อ่านจบในแถวได้ · ไม่มี = ต้องเปิดดูในแผงรายละเอียด */
  values?: { old: string; new: string };
  /** จำนวนบรรทัดของเอกสารที่เพิ่ม ลบ หรือแก้ */
  lines?: number;
}

const SHORT_VALUE = 24;
const UNREADABLE = /^[0-9a-f]{8}-[0-9a-f]{4}-|^\d{4}-\d{2}-\d{2}T/i;

/** `null` = ยาวหรืออ่านไม่รู้เรื่อง (uuid · เวลา UTC ดิบ · object) */
function shortValue(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return null;
  const text = String(value);
  return text.length > SHORT_VALUE || UNREADABLE.test(text) ? null : text;
}

function countChangedRows(before: unknown, after: unknown): number {
  const index = (rows: unknown) =>
    new Map(
      (isChildTable(rows) ? rows : []).map((r, i) => [
        String(r.id ?? i),
        JSON.stringify(
          Object.entries(r).filter(([key]) => !HIDDEN_FIELDS.has(key)),
        ),
      ]),
    );
  const from = index(before);
  const to = index(after);
  return [...new Set([...from.keys(), ...to.keys()])].filter(
    (id) => from.get(id) !== to.get(id),
  ).length;
}

/** ฟิลด์ที่เปลี่ยน — ที่บอกค่าได้ขึ้นก่อน · `[]` = เทียบแล้วไม่มีอะไรเปลี่ยน */
export function getChangedFields(log: ActivityLog): ChangedField[] {
  const evidence = getEvidence(log);
  if (evidence.kind === "none") return [];
  const isDiff = evidence.kind === "diff";
  const before = isDiff ? (log.old_data ?? {}) : {};
  const after = isDiff ? (log.new_data ?? {}) : evidence.values;

  const keys = changedKeys(before, after).filter((k) => !HIDDEN_FIELDS.has(k));
  const own = keys.filter((k) => !BOOKKEEPING.has(k));
  const shown = own.length > 0 ? own : keys;
  const set = new Set(shown);
  const fields = shown
    // vendor_id คู่กับ vendor_name คือการเปลี่ยนเรื่องเดียว
    .filter((k) => !(k.endsWith("_id") && set.has(`${k.slice(0, -3)}_name`)))
    .flatMap((k): ChangedField[] => {
      if (isChildTable(before[k]) || isChildTable(after[k])) {
        const lines = countChangedRows(before[k], after[k]);
        // ต่างแค่ฟิลด์ที่ระบบขยับเอง (doc_version, updated_at)
        return lines === 0
          ? []
          : [{ label: relationLabel(k, log.entity_type), lines }];
      }
      const old = isDiff ? shortValue(before[k]) : null;
      const next = isDiff ? shortValue(after[k]) : null;
      return [
        {
          label: humanize(k),
          values:
            old !== null && next !== null ? { old, new: next } : undefined,
        },
      ];
    });
  const rank = (f: ChangedField) => (f.values ? 0 : f.lines ? 1 : 2);
  return fields.toSorted((a, b) => rank(a) - rank(b));
}

/** ประโยคที่คนหรือระบบเขียนเอง — ตัดประโยคที่สร้างอัตโนมัติซึ่งซ้ำกับคอลัมน์อื่นทั้งหมด */
export function getWrittenDescription(log: ActivityLog): string {
  const text = log.description?.trim() ?? "";
  return / on tb_\w+( \(.*\))?$/.test(text) || log.entity_type === "auth"
    ? ""
    : text;
}
