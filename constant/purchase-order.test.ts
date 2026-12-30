import { describe, expect, it } from "vitest";
import {
  PO_STATUS_CONFIG,
  PURCHASE_ORDER_STATUS_OPTIONS,
} from "./purchase-order";

describe("PO status list", () => {
  it("offers voided in the list filter, sent as the po_status clause", () => {
    const voided = PURCHASE_ORDER_STATUS_OPTIONS.find(
      (option) => option.statusKey === "voided",
    );
    expect(voided).toEqual({
      label: "VOIDED",
      value: "po_status|string:voided",
      dotColor: "var(--status-voided)",
      statusKey: "voided",
    });
  });

  it("keeps voided last so the existing statuses stay in order", () => {
    expect(Object.keys(PO_STATUS_CONFIG)).toEqual([
      "draft",
      "in_progress",
      "approved",
      "sent_or_print",
      "partial",
      "closed",
      "completed",
      "voided",
    ]);
  });
});
