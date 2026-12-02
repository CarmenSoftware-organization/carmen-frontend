import type { PoForGrn, PoGrnDetail } from "@/types/purchase-order";
import type { GrnFormValues } from "../grn-form-schema";
import { mapPoDetailToItems } from "../grn-item-table";
import { isDetailUsable, usableLocations } from "../grn-po-usable";
import { applyOcrToItems, ocrRowKey } from "./apply-ocr-result";
import type { OcrLineResult, OcrMatchResponse } from "./grn-ocr.types";

export type Item = GrnFormValues["items"][number];
export type RowEdit = { received_qty?: number; foc_qty?: number };
/** key = ocrRowKey(detailId, locationId) */
export type Edits = Record<string, RowEdit>;

/** บรรทัด PO หนึ่งบรรทัดในหน้า */
export interface ReviewLine {
  po: PoForGrn;
  detail: PoGrnDetail;
  rows: Item[];
  ocr?: OcrLineResult;
}

export interface ProductGroup {
  key: string;
  productName: string;
  orderUnitName: string;
  /** เรียงตามลำดับเท */
  lines: ReviewLine[];
  /** หน่วยสั่งซื้อ */
  remainTotal: number;
  /** null = ยังไม่สแกน */
  docQty: number | null;
  /** รับ + FOC ทุกแถว แปลงเป็นหน่วยสั่งซื้อ */
  receivedTotal: number;
  /** docQty - receivedTotal; null ถ้ายังไม่สแกน */
  diff: number | null;
}

type LineRef = { po: PoForGrn; detail: PoGrnDetail };

/** DB เป็น Decimal(20,5) — ปัด 5 ตำแหน่ง (เหมือน apply-ocr-result) */
const round5 = (n: number) => Math.round(n * 1e5) / 1e5;

const groupKey = (d: PoGrnDetail) => `${d.product_id}|${d.order_unit_id}`;

/** string compare — ค่าว่าง/null ไปท้าย (export ให้ขั้นเลือก PO ใช้ลำดับเดียวกัน) */
export function cmpStr(a?: string | null, b?: string | null): number {
  const ea = !a;
  const eb = !b;
  if (ea || eb) return ea === eb ? 0 : ea ? 1 : -1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** delivery_date → order_date → po_no → sequence_no (เก่าก่อน) */
export const lineOrder = (a: LineRef, b: LineRef): number =>
  cmpStr(a.po.delivery_date, b.po.delivery_date) ||
  cmpStr(a.po.order_date, b.po.order_date) ||
  cmpStr(a.po.po_no, b.po.po_no) ||
  a.detail.sequence_no - b.detail.sequence_no;

/** ยอดค้างรับของบรรทัด (หน่วยสั่งซื้อ) — หัวบรรทัดในขั้นรายการใช้ตัวนี้ด้วย
 * ให้ตัวเลขตรงกับยอดค้างรายคลังข้างใต้ */
export function lineRemain(po: PoForGrn, d: PoGrnDetail): number {
  if (!d.locations?.length) return Math.max(0, d.order_qty - d.received_qty);
  return usableLocations(po, d).reduce(
    (s, l) => s + (l.remain_qty ?? l.order_qty),
    0,
  );
}

const rowFactor = (d: PoGrnDetail, locationId: string | null | undefined) =>
  (locationId
    ? d.locations?.find((l) => l.location_id === locationId)
        ?.request_base_factor
    : undefined) ?? d.order_unit_conversion_factor;

function usableLines(
  pos: readonly PoForGrn[],
  detailIds: ReadonlySet<string>,
): LineRef[] {
  return pos
    .flatMap((po) =>
      po.po_detail
        .filter((d) => detailIds.has(d.id) && isDetailUsable(po, d))
        .map((detail) => ({ po, detail })),
    )
    .sort(lineOrder);
}

function groupLines(lines: LineRef[]): Map<string, LineRef[]> {
  const m = new Map<string, LineRef[]>();
  for (const l of lines) {
    const k = groupKey(l.detail);
    const arr = m.get(k);
    if (arr) arr.push(l);
    else m.set(k, [l]);
  }
  return m;
}

/**
 * เทยอดที่ AI อ่านได้ของสินค้าเดียวกัน (รวมทุกบรรทัด) ลงบรรทัด PO ตามลำดับ
 * delivery date — เติมเต็มยอดค้างทีละบรรทัด เศษที่เหลือบวกบรรทัดสุดท้าย
 */
export function reallocateOcr(
  pos: readonly PoForGrn[],
  detailIds: ReadonlySet<string>,
  ocr: OcrMatchResponse,
): OcrMatchResponse {
  const aiByDetail = new Map(ocr.lines.map((l) => [l.po_detail_id, l]));
  const lines: OcrLineResult[] = [];

  for (const group of groupLines(usableLines(pos, detailIds)).values()) {
    const total = round5(
      group.reduce((s, { detail }) => {
        const l = aiByDetail.get(detail.id);
        return l && l.result !== "not_found" ? s + l.qty : s;
      }, 0),
    );
    if (total <= 0) continue;

    let left = total;
    group.forEach(({ po, detail }, i) => {
      const isLast = i === group.length - 1;
      const take = isLast ? left : Math.min(left, lineRemain(po, detail));
      const qty = round5(Math.max(0, take));
      left = round5(left - qty);

      const orig = aiByDetail.get(detail.id);
      if (!orig) {
        lines.push({
          po_detail_id: detail.id,
          result: "not_match",
          qty,
          price_check: "absent",
        });
        return;
      }
      lines.push({
        ...orig,
        qty,
        result:
          orig.result === "not_found" && qty > 0 ? "not_match" : orig.result,
      });
    });
  }

  return { ...ocr, lines };
}

/** `ocr` ต้องเป็นผลของ `reallocateOcr` แล้ว (หรือ null) — คำนวณที่เดียวในหน้า */
export function buildReviewRows(
  pos: readonly PoForGrn[],
  detailIds: ReadonlySet<string>,
  ocr: OcrMatchResponse | null,
  edits: Edits,
): Item[] {
  const lines = usableLines(pos, detailIds);
  const detailById = new Map(lines.map((l) => [l.detail.id, l.detail]));
  let rows: Item[] = lines.flatMap(({ po, detail }) =>
    mapPoDetailToItems(detail, po.id, po.po_no),
  );

  if (ocr) {
    const { items, aiQtyByRow } = applyOcrToItems(rows, pos, ocr);
    rows = items.map((r) =>
      ocrRowKey(r.purchase_order_detail_id ?? "", r.location_id ?? null) in
      aiQtyByRow
        ? r
        : { ...r, received_qty: 0, received_base_qty: 0 },
    );
  }

  return rows.map((r) => {
    const detailId = r.purchase_order_detail_id ?? "";
    const edit = edits[ocrRowKey(detailId, r.location_id ?? null)];
    let next = r;
    const d = detailById.get(detailId);
    const factor = d ? rowFactor(d, r.location_id) : 1;
    if (edit?.received_qty !== undefined) {
      next = {
        ...next,
        received_qty: edit.received_qty,
        received_base_qty: round5(edit.received_qty * factor),
      };
    }
    if (edit?.foc_qty !== undefined) next = { ...next, foc_qty: edit.foc_qty };
    if (next.foc_qty > 0 && !next.foc_unit_id) {
      next = {
        ...next,
        foc_unit_id: next.received_unit_id,
        foc_unit_conversion_factor: factor,
      };
    }
    return next;
  });
}

export function groupByProduct(
  pos: readonly PoForGrn[],
  detailIds: ReadonlySet<string>,
  rows: readonly Item[],
  ocr: OcrMatchResponse | null,
): ProductGroup[] {
  const ocrByDetail = new Map(
    (ocr?.lines ?? []).map((l) => [l.po_detail_id, l]),
  );

  return [...groupLines(usableLines(pos, detailIds)).entries()].map(
    ([key, group]) => {
      const lines: ReviewLine[] = group.map(({ po, detail }) => ({
        po,
        detail,
        rows: rows.filter((r) => r.purchase_order_detail_id === detail.id),
        ocr: ocrByDetail.get(detail.id),
      }));

      const remainTotal = round5(
        group.reduce((s, { po, detail }) => s + lineRemain(po, detail), 0),
      );
      const receivedTotal = round5(
        lines.reduce(
          (s, { detail, rows: rs }) =>
            s +
            rs.reduce(
              (a, r) =>
                a +
                ((r.received_qty + r.foc_qty) *
                  rowFactor(detail, r.location_id)) /
                  (detail.order_unit_conversion_factor || 1),
              0,
            ),
          0,
        ),
      );
      const docQty = ocr
        ? round5(
            lines.reduce(
              (s, l) =>
                l.ocr && l.ocr.result !== "not_found" ? s + l.ocr.qty : s,
              0,
            ),
          )
        : null;

      const first = group[0].detail;
      return {
        key,
        productName: first.product_name ?? "",
        orderUnitName: first.order_unit_name,
        lines,
        remainTotal,
        docQty,
        receivedTotal,
        diff: docQty === null ? null : round5(docQty - receivedTotal),
      };
    },
  );
}

/** บรรทัดของสินค้า/หน่วยเดียวกันจาก PO อื่นที่ยังไม่ถูกเลือก แต่เพิ่มเข้ามารับได้ */
export function addCandidates(
  allPos: readonly PoForGrn[],
  detailIds: ReadonlySet<string>,
  group: ProductGroup,
): ReviewLine[] {
  const currency = group.lines[0]?.po.currency_id;
  const out: ReviewLine[] = [];
  for (const po of allPos) {
    if (po.currency_id !== currency) continue;
    for (const detail of po.po_detail) {
      if (
        groupKey(detail) === group.key &&
        !detailIds.has(detail.id) &&
        isDetailUsable(po, detail) &&
        lineRemain(po, detail) > 0
      ) {
        out.push({ po, detail, rows: [] });
      }
    }
  }
  return out.sort(lineOrder);
}

/** เทส่วนต่างลงแถวคลังของบรรทัด ไม่เกินยอดค้างของคลังและของบรรทัด */
export function fillShortfall(line: ReviewLine, shortfall: number): Edits {
  const { po, detail } = line;
  const edits: Edits = {};
  const slots: { locationId: string | null; cap: number }[] = detail.locations
    ?.length
    ? usableLocations(po, detail).map((l) => ({
        locationId: l.location_id,
        cap: l.remain_qty ?? l.order_qty,
      }))
    : [
        {
          locationId: null,
          cap: Math.max(0, detail.order_qty - detail.received_qty),
        },
      ];

  let left = Math.max(0, shortfall);
  let lineLeft = round5(
    lineRemain(po, detail) -
      line.rows.reduce((sum, r) => sum + r.received_qty, 0),
  );
  for (const { locationId, cap } of slots) {
    if (left <= 0 || lineLeft <= 0) break;
    const row = line.rows.find((r) => (r.location_id ?? null) === locationId);
    const current = row?.received_qty ?? 0;
    const add = round5(Math.min(left, lineLeft, Math.max(0, cap - current)));
    if (add <= 0) continue;
    edits[ocrRowKey(detail.id, locationId)] = {
      received_qty: round5(current + add),
    };
    left = round5(left - add);
    lineLeft = round5(lineLeft - add);
  }
  return edits;
}

export function rowsToConfirm(rows: readonly Item[]): Item[] {
  return rows.filter((r) => r.received_qty > 0 || r.foc_qty > 0);
}
