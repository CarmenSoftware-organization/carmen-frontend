import type { ProductHistoryDocType } from "@/types/product-history";

/**
 * ชนิดเอกสารในแท็บ History → path หน้ารายละเอียดของใบนั้น
 *
 * SI / SO รวมใบปิดงวด (EOP-IN / EOP-OUT) เปิดที่หน้า inventory adjustment เดียวกัน
 * แยกด้วย `?type=` — ไม่ส่ง type หน้านั้นจะขึ้น error
 */
const DOC_ROUTES: Partial<Record<string, (id: string) => string>> = {
  purchase_request: (id) => `/procurement/purchase-request/${id}`,
  purchase_order: (id) => `/procurement/purchase-order/${id}`,
  good_received_note: (id) => `/procurement/goods-receive-note/${id}`,
  credit_note: (id) => `/procurement/credit-note/${id}`,
  store_requisition: (id) => `/store-operation/store-requisition/${id}`,
  stock_in: (id) =>
    `/inventory-management/inventory-adjustment/${id}?type=stock-in`,
  eop_in: (id) =>
    `/inventory-management/inventory-adjustment/${id}?type=stock-in`,
  stock_out: (id) =>
    `/inventory-management/inventory-adjustment/${id}?type=stock-out`,
  eop_out: (id) =>
    `/inventory-management/inventory-adjustment/${id}?type=stock-out`,
  price_list: (id) => `/vendor-management/price-list/${id}`,
  // ทุกชนิดต้องมีปลายทาง — ลืมชนิดไหน tsc แดง · ค่าที่ backend ส่งมาแต่ไม่อยู่ในนี้ได้ undefined
} satisfies Record<ProductHistoryDocType, (id: string) => string>;

/**
 * path ของเอกสารที่แถวในแท็บ History ชี้ไป
 *
 * @param docType - ชนิดเอกสารจาก backend
 * @param docId - id ของเอกสาร (หัวเอกสาร ไม่ใช่บรรทัด)
 * @returns path หรือ null เมื่อชนิดไม่รู้จักหรือไม่มี id
 */
export function productHistoryHref(
  docType: string,
  docId: string | null | undefined,
): string | null {
  const route = DOC_ROUTES[docType];
  return route && docId ? route(encodeURIComponent(docId)) : null;
}
