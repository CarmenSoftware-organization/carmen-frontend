import type { PoForGrn } from "@/types/purchase-order";
import type { GrnFormValues } from "../grn-form-schema";
import { selectableDetailIds } from "../grn-po-usable";
import type { OcrMatchResponse } from "./grn-ocr.types";

type Items = GrnFormValues["items"];

/** DB เป็น Decimal(20,5) — ปัด 5 ตำแหน่ง ไม่ปัดเป็นจำนวนเต็ม */
const round5 = (n: number) => Math.round(n * 1e5) / 1e5;

export const ocrRowKey = (detailId: string, locationId: string | null) =>
  `${detailId}|${locationId ?? ""}`;

/** บรรทัด PO ที่ AI เจอและมีจำนวน > 0 และเลือกรับได้ — ใช้ติ๊กอัตโนมัติ */
export function ocrSelection(
  poList: readonly PoForGrn[],
  ocr: OcrMatchResponse,
): Set<string> {
  const selectable = new Set(selectableDetailIds(poList));
  return new Set(
    ocr.lines
      .filter(
        (l) =>
          l.result !== "not_found" &&
          l.qty > 0 &&
          selectable.has(l.po_detail_id),
      )
      .map((l) => l.po_detail_id),
  );
}

/**
 * เทจำนวนที่ AI อ่านได้ (หน่วยสั่งซื้อ) ลงแถวคลังของแต่ละบรรทัด PO ตามลำดับเดิม
 * คลังละไม่เกินยอดค้าง ส่วนเกินสะสมใน `overByDetail` (ไม่ปัด ไม่ทิ้ง)
 *
 * pure + ไม่ขึ้นกับการเลือก — `items` คือผลของ `mapPoDetailToItems` ทุกบรรทัด PO
 * บรรทัด `not_found` / ไม่มีผล AI คงค่าตั้งต้นเดิม
 */
export function applyOcrToItems(
  items: Items,
  poList: readonly PoForGrn[],
  ocr: OcrMatchResponse,
): {
  items: Items;
  aiQtyByRow: Record<string, number>;
  overByDetail: Record<string, number>;
} {
  const aiQtyByRow: Record<string, number> = {};
  const overByDetail: Record<string, number> = {};

  const detailById = new Map(
    poList.flatMap((po) => po.po_detail).map((d) => [d.id, d] as const),
  );
  const aiByDetail = new Map(
    ocr.lines
      // qty <= 0 เท่ากับอ่านไม่เจอ — แถวคงค่าตั้งต้นของ PO เหมือน not_found
      .filter((l) => l.result !== "not_found" && l.qty > 0)
      .map((l) => [l.po_detail_id, l.qty] as const),
  );

  // ยอดที่เหลือต่อบรรทัด PO — ไล่ตามลำดับแถวที่ปรากฏใน items
  const left = new Map<string, number>(aiByDetail);

  const next = items.map((row) => {
    const detailId = row.purchase_order_detail_id;
    if (!detailId || !aiByDetail.has(detailId)) return row;
    const d = detailById.get(detailId);
    if (!d) return row;

    const loc = row.location_id
      ? d.locations?.find((l) => l.location_id === row.location_id)
      : undefined;
    const cap = loc
      ? (loc.remain_qty ?? loc.order_qty)
      : d.order_qty - d.received_qty;
    const remaining = left.get(detailId) ?? 0;
    const qty = round5(Math.max(0, Math.min(remaining, cap)));
    left.set(detailId, round5(remaining - qty));

    aiQtyByRow[ocrRowKey(detailId, row.location_id ?? null)] = qty;
    const factor = loc?.request_base_factor ?? d.order_unit_conversion_factor;
    return {
      ...row,
      received_qty: qty,
      received_base_qty: round5(qty * factor),
    };
  });

  for (const [detailId, over] of left) {
    // นับเฉพาะบรรทัดที่มีแถวใน items จริง — ไม่งั้นบรรทัดที่ไม่ได้ map จะถูกรายงานว่าเกิน
    const hasRows = items.some((r) => r.purchase_order_detail_id === detailId);
    if (hasRows && over > 0) overByDetail[detailId] = over;
  }

  return { items: next, aiQtyByRow, overByDetail };
}
