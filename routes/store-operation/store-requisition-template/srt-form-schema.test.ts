import { describe, it, expect } from "vitest";
import type { StoreRequisitionTemplate } from "@/types/store-requisition";
import {
  buildSrtPayload,
  createSrtSchema,
  getDefaultValues,
  mapItemToPayload,
  EMPTY_FORM,
  SRT_ITEM,
  type SrtFormValues,
} from "./srt-form-schema";

// ข้อความ validation ไม่ใช่ประเด็นของเทสต์นี้ — คืน key ให้เทียบได้ตรง ๆ
const tv = (key: string) => key;
const tf = (key: string) => key;
const schema = createSrtSchema(tv, tf);

const template: StoreRequisitionTemplate = {
  id: "srt-1",
  name: "Kitchen weekly",
  description: "Standing requisition for the kitchen",
  workflow_id: "wf-1",
  workflow_name: "SR Approval",
  from_location_id: "loc-main",
  from_location_code: "MS",
  from_location_name: "Main Store",
  to_location_id: "loc-kitchen",
  to_location_code: "KT",
  to_location_name: "Kitchen",
  is_active: true,
  doc_version: 4,
  store_requisition_template_detail: [
    {
      id: "d-1",
      sequence_no: 1,
      product_id: "p-1",
      product_code: "FB001",
      product_name: "Coca-Cola 325ml",
      product_local_name: "โค้ก 325 มล.",
      inventory_unit_id: "u-can",
      inventory_unit_name: "CAN",
      requested_qty: 24,
      description: "for staff canteen",
      doc_version: 2,
    },
    {
      id: "d-2",
      sequence_no: 2,
      product_id: "p-2",
      product_code: "FB002",
      product_name: "Water 600ml",
      inventory_unit_name: "BTL",
      requested_qty: 0,
      description: null,
    },
  ],
};

const valid = (over: Partial<SrtFormValues> = {}): SrtFormValues => ({
  ...getDefaultValues(template),
  ...over,
});

describe("getDefaultValues", () => {
  it("returns the empty form when there is no template", () => {
    expect(getDefaultValues()).toEqual(EMPTY_FORM);
  });

  it("maps the header and every line of a saved template", () => {
    const v = getDefaultValues(template);
    expect(v).toMatchObject({
      name: "Kitchen weekly",
      description: "Standing requisition for the kitchen",
      workflow_id: "wf-1",
      from_location_id: "loc-main",
      to_location_id: "loc-kitchen",
      is_active: true,
    });
    expect(v.items).toEqual([
      {
        id: "d-1",
        doc_version: 2,
        product_id: "p-1",
        product_name: "Coca-Cola 325ml",
        product_local_name: "โค้ก 325 มล.",
        product_code: "FB001",
        inventory_unit_name: "CAN",
        requested_qty: 24,
        description: "for staff canteen",
      },
      {
        // ไม่มี doc_version ของแถวจาก API = ไม่ใส่คีย์ (ไม่ใช่ undefined/null ที่ zod ตีกลับ)
        id: "d-2",
        product_id: "p-2",
        product_name: "Water 600ml",
        product_local_name: "",
        product_code: "FB002",
        inventory_unit_name: "BTL",
        requested_qty: 0,
        description: "",
      },
    ]);
  });

  it("tolerates a list row with no lines attached", () => {
    const { store_requisition_template_detail: _drop, ...header } = template;
    expect(getDefaultValues(header).items).toEqual([]);
  });
});

describe("createSrtSchema", () => {
  it("accepts a complete template — 0 is a valid template quantity", () => {
    expect(schema.safeParse(valid()).success).toBe(true);
  });

  it.each<[string, Partial<SrtFormValues>]>([
    ["name", { name: "" }],
    ["workflow_id", { workflow_id: "" }],
    ["from_location_id", { from_location_id: "" }],
    ["to_location_id", { to_location_id: "" }],
    ["items", { items: [] }],
  ])("requires %s", (path, over) => {
    const r = schema.safeParse(valid(over));
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.path[0])).toContain(path);
  });

  it("requires a product on every line and a non-negative quantity", () => {
    const r = schema.safeParse(
      valid({
        items: [
          { ...SRT_ITEM },
          { ...SRT_ITEM, product_id: "p", requested_qty: -1 },
        ],
      }),
    );
    expect(r.success).toBe(false);
    const paths = r.error?.issues.map((i) => i.path.join("."));
    expect(paths).toContain("items.0.product_id");
    expect(paths).toContain("items.1.requested_qty");
  });
});

describe("mapItemToPayload", () => {
  it("sends only what the API accepts — names/codes/unit are server-filled", () => {
    const [line] = getDefaultValues(template).items;
    expect(mapItemToPayload(line)).toEqual({
      doc_version: 2,
      product_id: "p-1",
      requested_qty: 24,
      description: "for staff canteen",
    });
  });

  it("omits doc_version on a new line", () => {
    expect(
      mapItemToPayload({ ...SRT_ITEM, product_id: "p-9", requested_qty: 3 }),
    ).toEqual({ product_id: "p-9", requested_qty: 3, description: "" });
  });
});

describe("buildSrtPayload", () => {
  it("create: every line goes to `add`, header fields are sent flat", () => {
    const values = valid({
      items: [
        { ...SRT_ITEM, product_id: "p-1", requested_qty: 5 },
        { ...SRT_ITEM, product_id: "p-2", requested_qty: 0, description: "x" },
      ],
    });
    expect(buildSrtPayload(values, [])).toEqual({
      name: "Kitchen weekly",
      description: "Standing requisition for the kitchen",
      workflow_id: "wf-1",
      from_location_id: "loc-main",
      to_location_id: "loc-kitchen",
      is_active: true,
      store_requisition_template_detail: {
        add: [
          { product_id: "p-1", requested_qty: 5, description: "" },
          { product_id: "p-2", requested_qty: 0, description: "x" },
        ],
      },
    });
  });

  it("update: diffs lines into add / update / remove — the removal key is `remove`, not PR template's `delete`", () => {
    const baseline = getDefaultValues(template).items;
    const [first] = baseline;
    const values = valid({
      // แก้จำนวนแถวแรก ลบแถวสอง เพิ่มแถวใหม่บนสุด
      items: [
        { ...SRT_ITEM, product_id: "p-3", requested_qty: 1 },
        { ...first, requested_qty: 30 },
      ],
    });
    const detail = buildSrtPayload(
      values,
      baseline,
    ).store_requisition_template_detail;

    expect(detail).toEqual({
      add: [{ product_id: "p-3", requested_qty: 1, description: "" }],
      update: [
        {
          id: "d-1",
          doc_version: 2,
          product_id: "p-1",
          requested_qty: 30,
          description: "for staff canteen",
        },
      ],
      remove: [{ id: "d-2" }],
    });
    expect(detail).not.toHaveProperty("delete");
  });

  it("update with untouched lines sends an empty detail object", () => {
    const baseline = getDefaultValues(template).items;
    expect(
      buildSrtPayload(valid({ name: "Renamed" }), baseline)
        .store_requisition_template_detail,
    ).toEqual({});
  });
});
