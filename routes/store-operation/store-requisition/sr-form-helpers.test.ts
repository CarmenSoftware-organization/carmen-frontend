import { describe, it, expect } from "vitest";
import {
  buildSrDefaultValues,
  buildSrDuplicateValues,
  buildSrTemplateValues,
  srNewFromTemplatePath,
  srStockVisible,
  srPostedCostByDetail,
} from "./sr-form-helpers";
import type {
  SrStockMovementItem,
  StoreRequisition,
  StoreRequisitionTemplate,
} from "@/types/store-requisition";

const sr = {
  id: "5f0b1b3e-2f0a-4a34-9b0a-3d2a1c4e5f60",
  sr_no: "SR260600012",
  sr_type: "transfer",
  sr_date: "2026-06-11T00:00:00.000Z",
  expected_date: "2026-06-12T00:00:00.000Z",
  description: "เบิกของเข้าครัว",
  doc_status: "in_progress",
  doc_version: 3,
  workflow: { id: "8c1d6a7e-0000-4d55-9f1a-b0c9d8e7f612", name: "General" },
  requestor: { id: "a1b2c3d4-1111-4222-8333-444455556666", name: "สมชาย" },
  department: {
    id: "d1e2f3a4-7777-4888-8999-000011112222",
    name: "Kitchen",
  },
  from_location: { id: "loc-from", name: "From" },
  to_location: { id: "loc-to", name: "To" },
  store_requisition_detail: [
    {
      id: "detail-1",
      doc_version: 2,
      product: {
        id: "prod-1",
        name: "Coca-Cola 325ml",
        local_name: "โค้ก 325 มล.",
      },
      inventory_unit_name: "CAN",
      description: "",
      requested_qty: 24,
      approved_qty: 20,
      issued_qty: 18,
      current_stage_status: "approve",
      history: [{ seq: 1 }],
    },
  ],
} as unknown as StoreRequisition;

const REQUESTOR = "me-user-id";
const DEPARTMENT = "my-department-id";

describe("buildSrDefaultValues", () => {
  it("ไม่มีใบ = ฟอร์มเปล่า วันคาดว่าได้รับเป็นวันรุ่งขึ้นของวันที่ใบ", () => {
    const values = buildSrDefaultValues(undefined, REQUESTOR, DEPARTMENT);
    expect(values.items).toEqual([]);
    expect(values.workflow_id).toBe("");
    expect(values.requestor_id).toBe(REQUESTOR);
    expect(values.department_id).toBe(DEPARTMENT);

    const gap =
      new Date(values.expected_date).getTime() -
      new Date(values.sr_date).getTime();
    expect(gap).toBe(24 * 60 * 60 * 1000);
  });

  it("มีใบ = แปลง detail เป็นแถวฟอร์ม พร้อม snapshot สถานะจาก server", () => {
    const values = buildSrDefaultValues(sr, REQUESTOR, DEPARTMENT);
    expect(values.doc_version).toBe(3);
    expect(values.items).toHaveLength(1);

    const item = values.items[0];
    expect(item.id).toBe("detail-1");
    expect(item.unit_name).toBe("CAN");
    expect(item.approved_qty).toBe(20);
    expect(item.issued_qty).toBe(18);
    // stage_status เริ่มว่างเสมอ = "รอบนี้ยังไม่ได้ตัดสินอะไร"
    expect(item.stage_status).toBe("");
    // ส่วน _initial_ คือของที่ server ส่งมา ใช้ล็อกปุ่มล้างสถานะ
    expect(item._initial_stage_status).toBe("approve");
    expect(item.history).toHaveLength(1);
  });
});

describe("buildSrDuplicateValues", () => {
  const values = buildSrDuplicateValues(sr, REQUESTOR, DEPARTMENT);

  it("ก๊อปของที่เบิก แต่ไม่ก๊อปตัวตนของใบเดิม", () => {
    expect(values.description).toBe("เบิกของเข้าครัว");
    expect(values.workflow_id).toBe(sr.workflow?.id);
    expect(values.from_location_id).toBe("loc-from");
    expect(values.to_location_id).toBe("loc-to");
    expect(values.doc_version).toBeUndefined();
  });

  it("คนกดก๊อปเป็นผู้ขอคนใหม่ วันที่เริ่มนับใหม่", () => {
    const blank = buildSrDefaultValues(undefined, REQUESTOR, DEPARTMENT);
    expect(values.requestor_id).toBe(REQUESTOR);
    expect(values.sr_date).not.toBe(sr.sr_date);
    expect(values.sr_date.slice(0, 10)).toBe(blank.sr_date.slice(0, 10));
  });

  it("รายการติดไปแค่สินค้ากับจำนวนที่ขอ — ที่เหลือเริ่มรอบใหม่", () => {
    const item = values.items[0];
    expect(item.product_id).toBe("prod-1");
    expect(item.requested_qty).toBe(24);
    expect(item.id).toBeUndefined();
    expect(item.doc_version).toBeUndefined();
    expect(item.approved_qty).toBe(0);
    expect(item.issued_qty).toBe(0);
    expect(item.current_stage_status).toBe("pending");
    expect(item._initial_stage_status).toBe("pending");
    expect(item.history).toBeUndefined();
  });
});

describe("buildSrTemplateValues", () => {
  const template: StoreRequisitionTemplate = {
    id: "srt-1",
    name: "Kitchen weekly",
    description: "คำอธิบายของแม่แบบ ไม่ใช่ของใบ",
    workflow_id: "wf-sr",
    from_location_id: "loc-main",
    from_location_name: "Main Store",
    to_location_id: "loc-kitchen",
    to_location_name: "Kitchen",
    is_active: true,
    doc_version: 7,
    store_requisition_template_detail: [
      {
        id: "tpl-line-1",
        product_id: "prod-1",
        product_code: "FB001",
        product_name: "Coca-Cola 325ml",
        product_local_name: "โค้ก 325 มล.",
        inventory_unit_name: "CAN",
        requested_qty: 24,
        description: "staff canteen",
        doc_version: 2,
      },
      {
        // แถวเสียที่ไม่มีสินค้า — ต้องไม่โผล่เป็นแถวแดงในฟอร์ม
        id: "tpl-line-2",
        product_id: null,
        requested_qty: 5,
      },
    ],
  };
  const values = buildSrTemplateValues(template, REQUESTOR, DEPARTMENT);

  it("เติมเวิร์กโฟลว์และคู่คลังจากแม่แบบ", () => {
    expect(values.workflow_id).toBe("wf-sr");
    expect(values.from_location_id).toBe("loc-main");
    expect(values.to_location_id).toBe("loc-kitchen");
  });

  it("ผู้ขอ แผนก และวันที่เป็นค่าตั้งต้นของฟอร์ม ไม่ได้มาจากแม่แบบ", () => {
    const blank = buildSrDefaultValues(undefined, REQUESTOR, DEPARTMENT);
    expect(values.requestor_id).toBe(REQUESTOR);
    expect(values.department_id).toBe(DEPARTMENT);
    expect(values.sr_date.slice(0, 10)).toBe(blank.sr_date.slice(0, 10));
    expect(values.expected_date.slice(0, 10)).toBe(
      blank.expected_date.slice(0, 10),
    );
    // description ของแม่แบบอธิบายตัวแม่แบบ — ไม่ก็อปเป็นคำอธิบายใบ (ทรงเดียวกับ PR)
    expect(values.description).toBe("");
    expect(values.doc_version).toBeUndefined();
  });

  it("บรรทัดได้สินค้า + จำนวน + คำอธิบาย เป็นแถวใหม่ที่ยังไม่ผูกกับแม่แบบ", () => {
    expect(values.items).toHaveLength(1);
    const item = values.items[0];
    expect(item).toMatchObject({
      product_id: "prod-1",
      product_name: "Coca-Cola 325ml",
      product_local_name: "โค้ก 325 มล.",
      unit_name: "CAN",
      requested_qty: 24,
      description: "staff canteen",
      approved_qty: 0,
      issued_qty: 0,
      current_stage_status: "pending",
      _initial_stage_status: "pending",
    });
    // id/doc_version ของบรรทัดแม่แบบห้ามติดไป — ใบเบิกจะส่งเป็น update แทน add
    expect(item.id).toBeUndefined();
    expect(item.doc_version).toBeUndefined();
  });

  it("แม่แบบที่ list ไม่แนบบรรทัดมา = ฟอร์มไม่มีรายการ ไม่ crash", () => {
    const { store_requisition_template_detail: _drop, ...header } = template;
    expect(buildSrTemplateValues(header, REQUESTOR, DEPARTMENT).items).toEqual(
      [],
    );
  });
});

describe("srNewFromTemplatePath", () => {
  // สัญญาเดียวกับ widget "แม่แบบใบเบิกของฉัน" (table-row-link.ts)
  it("builds the direct-link URL of the new-SR form", () => {
    expect(srNewFromTemplatePath("019638a6-2a00-7c4f-8e46-9b7a52c80c4d")).toBe(
      "/store-operation/store-requisition/new?template_id=019638a6-2a00-7c4f-8e46-9b7a52c80c4d",
    );
    expect(srNewFromTemplatePath("a&b")).toBe(
      "/store-operation/store-requisition/new?template_id=a%26b",
    );
  });
});

describe("srStockVisible", () => {
  it("เห็นการเคลื่อนไหวสต๊อกได้เฉพาะใบที่ปิดจบแล้ว", () => {
    expect(srStockVisible("completed")).toBe(true);
  });

  it("ก่อนถึง completed ตัวเลขยังเป็นการคาดการณ์ — ไม่โชว์", () => {
    for (const status of [
      undefined,
      "",
      "draft",
      "in_progress",
      "cancelled",
      "voided",
    ]) {
      expect(srStockVisible(status)).toBe(false);
    }
  });
});

describe("srPostedCostByDetail", () => {
  const row = (over: Partial<SrStockMovementItem>): SrStockMovementItem =>
    ({
      id: "m",
      inventory_transaction_id: "t",
      store_requisition_detail_id: "d1",
      qty_in: 0,
      qty_out: 0,
      cost_per_unit: 0,
      total_cost: 0,
      ...over,
    }) as SrStockMovementItem;

  // ใบที่จ่ายแล้ว: ต้นทุนของบรรทัด = รายการขาออกที่คลังต้นทาง ไม่นับฝั่งขาเข้าที่ปลายทางซ้ำ
  it("sums the out rows of each line and ignores the matching in rows", () => {
    const posted = srPostedCostByDetail([
      row({ store_requisition_detail_id: "d1", qty_out: 10, total_cost: 500 }),
      row({ store_requisition_detail_id: "d1", qty_out: 5, total_cost: 300 }),
      row({ store_requisition_detail_id: "d1", qty_in: 15, total_cost: 800 }),
      row({ store_requisition_detail_id: "d2", qty_out: 3, total_cost: 100 }),
    ]);

    expect(posted.get("d1")).toEqual({ total_cost: 800, cost_per_unit: 53.33 });
    expect(posted.get("d2")).toEqual({ total_cost: 100, cost_per_unit: 33.33 });
  });

  it("leaves out a line that has no posted out row", () => {
    const posted = srPostedCostByDetail([
      row({ store_requisition_detail_id: "d1", qty_in: 4, total_cost: 40 }),
    ]);

    expect(posted.has("d1")).toBe(false);
  });
});
