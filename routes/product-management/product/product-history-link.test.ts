import { describe, it, expect } from "vitest";
import { productHistoryHref } from "./product-history-link";

describe("productHistoryHref", () => {
  it.each([
    ["purchase_request", "/procurement/purchase-request/doc-1"],
    ["purchase_order", "/procurement/purchase-order/doc-1"],
    ["good_received_note", "/procurement/goods-receive-note/doc-1"],
    ["credit_note", "/procurement/credit-note/doc-1"],
    ["store_requisition", "/store-operation/store-requisition/doc-1"],
    ["price_list", "/vendor-management/price-list/doc-1"],
  ])("opens %s at its detail page", (docType, href) => {
    expect(productHistoryHref(docType, "doc-1")).toBe(href);
  });

  it.each([
    ["stock_in", "stock-in"],
    ["eop_in", "stock-in"],
    ["stock_out", "stock-out"],
    ["eop_out", "stock-out"],
  ])(
    "opens %s on the inventory adjustment page with type=%s",
    (docType, type) => {
      expect(productHistoryHref(docType, "doc-1")).toBe(
        `/inventory-management/inventory-adjustment/doc-1?type=${type}`,
      );
    },
  );

  it("encodes the id", () => {
    expect(productHistoryHref("credit_note", "a/b")).toBe(
      "/procurement/credit-note/a%2Fb",
    );
  });

  it("returns null for an unknown type or a missing id", () => {
    expect(productHistoryHref("physical_count", "doc-1")).toBeNull();
    expect(productHistoryHref("credit_note", null)).toBeNull();
    expect(productHistoryHref("credit_note", "")).toBeNull();
  });
});
