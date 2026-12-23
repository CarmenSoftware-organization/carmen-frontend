import { buildUrl } from "@/lib/build-query-string";
import { PRODUCT_FILTER_KEY } from "@/components/filter/product-filter-field";
import type { ProductHistoryDocType } from "@/types/product-history";

const IA_LIST = "/inventory-management/inventory-adjustment";

/**
 * ชนิดเอกสาร → หน้า list ของชนิดนั้น + พารามิเตอร์ที่ต้องตั้งเพิ่มเพื่อให้เห็นครบ
 *
 * - PR / PO / SR เปิดที่ "รอฉันดำเนินการ" เป็นค่าเริ่ม → ต้อง `view=all-document`
 * - Price List เปิดที่ "ใช้อยู่ตอนนี้" → ต้อง `validity=all` (ใบหมดอายุก็นับในสรุป)
 * - SI / SO / EOP-IN / EOP-OUT อยู่หน้า Inventory Adjustment เดียวกัน แยกด้วยตัวกรอง
 *   ประเภท (`adj_type` ค่าเดียวกับที่ตัวกรองหน้านั้นเขียนลง URL)
 */
const LIST_ROUTES = {
  purchase_request: {
    path: "/procurement/purchase-request",
    params: { view: "all-document" },
  },
  purchase_order: {
    path: "/procurement/purchase-order",
    params: { view: "all-document" },
  },
  good_received_note: { path: "/procurement/goods-receive-note" },
  credit_note: { path: "/procurement/credit-note" },
  store_requisition: {
    path: "/store-operation/store-requisition",
    params: { view: "all-document" },
  },
  stock_in: { path: IA_LIST, params: { adj_type: "type|string:stock-in" } },
  stock_out: { path: IA_LIST, params: { adj_type: "type|string:stock-out" } },
  eop_in: { path: IA_LIST, params: { adj_type: "type|string:eop-in" } },
  eop_out: { path: IA_LIST, params: { adj_type: "type|string:eop-out" } },
  price_list: {
    path: "/vendor-management/price-list",
    params: { validity: "all" },
  },
  // ทุกชนิดต้องมีปลายทาง — ลืมชนิดไหน tsc แดง
} satisfies Record<
  ProductHistoryDocType,
  { path: string; params?: Record<string, string> }
>;

/**
 * path หน้า list ของเอกสารชนิดหนึ่ง กรองเฉพาะใบที่มีสินค้านี้เป็นบรรทัด
 *
 * @param docType - ชนิดเอกสารจาก backend
 * @param productId - id สินค้า
 * @returns path พร้อม query หรือ null เมื่อชนิดไม่รู้จักหรือไม่มี id
 */
export function productHistoryListHref(
  docType: string,
  productId: string | null | undefined,
): string | null {
  const route: { path: string; params?: Record<string, string> } | undefined =
    LIST_ROUTES[docType as ProductHistoryDocType];
  if (!route || !productId) return null;
  return buildUrl(route.path, {
    ...route.params,
    [PRODUCT_FILTER_KEY]: productId,
  });
}
