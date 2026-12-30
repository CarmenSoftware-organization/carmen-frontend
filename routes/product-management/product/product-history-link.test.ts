import { describe, it, expect } from "vitest";
import { productHistoryListHref } from "./product-history-link";

describe("productHistoryListHref", () => {
  it.each([
    [
      "purchase_request",
      "/procurement/purchase-request?view=all-document&product_id=p-1",
    ],
    [
      "purchase_order",
      "/procurement/purchase-order?view=all-document&product_id=p-1",
    ],
    ["good_received_note", "/procurement/goods-receive-note?product_id=p-1"],
    ["credit_note", "/procurement/credit-note?product_id=p-1"],
    [
      "store_requisition",
      "/store-operation/store-requisition?view=all-document&product_id=p-1",
    ],
    ["price_list", "/vendor-management/price-list?validity=all&product_id=p-1"],
  ])("opens the %s list filtered by the product", (docType, href) => {
    expect(productHistoryListHref(docType, "p-1")).toBe(href);
  });

  it.each([
    ["stock_in", "stock-in"],
    ["stock_out", "stock-out"],
    ["eop_in", "eop-in"],
    ["eop_out", "eop-out"],
  ])(
    "opens %s on the inventory adjustment list with the %s type filter",
    (docType, type) => {
      const href = productHistoryListHref(docType, "p-1")!;
      const [path, query] = href.split("?");
      expect(path).toBe("/inventory-management/inventory-adjustment");
      const params = new URLSearchParams(query);
      expect(params.get("adj_type")).toBe(`type|string:${type}`);
      expect(params.get("product_id")).toBe("p-1");
    },
  );

  it("encodes the product id", () => {
    expect(productHistoryListHref("credit_note", "a&b")).toBe(
      "/procurement/credit-note?product_id=a%26b",
    );
  });

  it("returns null for an unknown type or a missing product id", () => {
    expect(productHistoryListHref("physical_count", "p-1")).toBeNull();
    expect(productHistoryListHref("credit_note", null)).toBeNull();
    expect(productHistoryListHref("credit_note", "")).toBeNull();
  });
});
