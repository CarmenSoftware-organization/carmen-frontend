import { describe, it, expect } from "vitest";
import { normalizeSrTemplate } from "./use-sr-template";

const flat = {
  id: "srt-1",
  name: "Kitchen weekly",
  description: "desc",
  workflow_id: "wf-1",
  workflow_name: "SR Approval",
  from_location_id: "loc-main",
  from_location_code: "MS",
  from_location_name: "Main Store",
  to_location_id: "loc-kitchen",
  to_location_code: "KT",
  to_location_name: "Kitchen",
  is_active: true,
  note: null,
  info: {},
  doc_version: 3,
  audit: { created: { at: "2026-12-01T00:00:00Z", id: "u1", name: "Ann" } },
  store_requisition_template_detail: [
    {
      id: "d-1",
      sequence_no: 1,
      product_id: "p-1",
      product_code: "FB001",
      product_name: "Coke",
      product_local_name: "โค้ก",
      product_sku: null,
      inventory_unit_id: "u-1",
      inventory_unit_name: "CAN",
      // Prisma Decimal มาเป็น string
      requested_qty: "24.50000",
      description: "x",
      comment: null,
      info: {},
    },
  ],
};

describe("normalizeSrTemplate", () => {
  it("keeps the flat contract shape as-is (and coerces Decimal qty to number)", () => {
    const t = normalizeSrTemplate(flat);
    expect(t).toMatchObject({
      id: "srt-1",
      name: "Kitchen weekly",
      workflow_id: "wf-1",
      workflow_name: "SR Approval",
      from_location_id: "loc-main",
      from_location_code: "MS",
      from_location_name: "Main Store",
      to_location_id: "loc-kitchen",
      to_location_name: "Kitchen",
      is_active: true,
      doc_version: 3,
      audit: flat.audit,
    });
    expect(t.store_requisition_template_detail?.[0]).toMatchObject({
      id: "d-1",
      product_id: "p-1",
      product_code: "FB001",
      product_name: "Coke",
      product_local_name: "โค้ก",
      inventory_unit_id: "u-1",
      inventory_unit_name: "CAN",
      requested_qty: 24.5,
    });
  });

  // gateway @CollapseRefs (ทรงของแม่แบบ PR) — ยุบ <base>_id/_name เป็นก้อน <base>
  it("reads the same values from collapsed refs", () => {
    const collapsed = {
      id: "srt-1",
      name: "Kitchen weekly",
      workflow: { id: "wf-1", name: "SR Approval" },
      from_location: { id: "loc-main", code: "MS", name: "Main Store" },
      to_location: { id: "loc-kitchen", code: "KT", name: "Kitchen" },
      is_active: false,
      store_requisition_template_detail: [
        {
          id: "d-1",
          product: {
            id: "p-1",
            code: "FB001",
            name: "Coke",
            local_name: "โค้ก",
          },
          inventory_unit: { id: "u-1", name: "CAN" },
          requested_qty: 2,
        },
      ],
    };
    const t = normalizeSrTemplate(collapsed);
    expect(t).toMatchObject({
      workflow_id: "wf-1",
      workflow_name: "SR Approval",
      from_location_id: "loc-main",
      from_location_code: "MS",
      from_location_name: "Main Store",
      to_location_id: "loc-kitchen",
      to_location_code: "KT",
      to_location_name: "Kitchen",
      is_active: false,
    });
    expect(t.store_requisition_template_detail?.[0]).toMatchObject({
      product_id: "p-1",
      product_code: "FB001",
      product_name: "Coke",
      product_local_name: "โค้ก",
      inventory_unit_id: "u-1",
      inventory_unit_name: "CAN",
      requested_qty: 2,
    });
  });

  it("treats a null ref as empty and keeps missing lines as unknown", () => {
    const t = normalizeSrTemplate({
      id: "srt-2",
      name: "No lines",
      workflow: null,
      from_location_id: null,
      is_active: true,
    });
    expect(t.workflow_id).toBeNull();
    expect(t.from_location_id).toBeNull();
    // list ที่ไม่แนบบรรทัด = ไม่รู้ (undefined) ไม่ใช่ [] — การ์ดจะไม่โชว์ "0 รายการ" ผิด ๆ
    expect(t.store_requisition_template_detail).toBeUndefined();
  });
});
