import { z } from "zod";
import type { TranslationFn } from "@/lib/i18n-schema";
import { buildItemChanges } from "@/lib/form-helpers";
import type {
  CreateSrtDto,
  StoreRequisitionTemplate,
  SrtDetailPayload,
} from "@/types/store-requisition";

function createSrtDetailSchema(tv: TranslationFn, tf: TranslationFn) {
  return z.object({
    id: z.string().optional(),
    // เวอร์ชันของ "แถว" (ถ้า API ส่งมา) — แถวที่เพิ่งเพิ่มยังไม่มี ไม่ต้องส่งตอน add
    doc_version: z.coerce.number().optional(),
    product_id: z.string().min(1, tv("required", { field: tf("product") })),
    // display เท่านั้น — ไม่ส่งเข้า payload (server เติมชื่อ/รหัส/หน่วยเอง)
    product_name: z.string(),
    product_local_name: z.string(),
    product_code: z.string(),
    inventory_unit_name: z.string(),
    // หน่วยนับคลังของสินค้าเสมอ — ใบเบิกไม่มีช่องเลือกหน่วย
    requested_qty: z.coerce
      .number()
      .min(0, tv("minNumber", { field: tf("qty"), min: 0 })),
    description: z.string(),
  });
}

/**
 * ฟอร์มแม่แบบใบเบิก — เวิร์กโฟลว์ + คลังต้นทาง/ปลายทางบังคับ เพราะช่องเลือกสินค้าของ
 * ใบเบิกดึงเฉพาะของที่มีทั้งสองคลังและอยู่ในชุดของเวิร์กโฟลว์ (`LookupLocationPairProduct`)
 * แม่แบบที่ไม่มีสามค่านี้จึงเลือกสินค้าไม่ได้ และเปิดใบเบิกออกมาก็ต้องกรอกซ้ำอยู่ดี
 */
export function createSrtSchema(tv: TranslationFn, tf: TranslationFn) {
  return z.object({
    name: z.string().min(1, tv("required", { field: tf("name") })),
    description: z.string(),
    workflow_id: z.string().min(1, tv("required", { field: tf("workflow") })),
    from_location_id: z
      .string()
      .min(1, tv("required", { field: tf("fromLocation") })),
    to_location_id: z
      .string()
      .min(1, tv("required", { field: tf("toLocation") })),
    is_active: z.boolean(),
    items: z
      .array(createSrtDetailSchema(tv, tf))
      .min(1, tv("required", { field: tf("items") })),
  });
}

export type SrtFormValues = z.infer<ReturnType<typeof createSrtSchema>>;

// --- Defaults ---

export const SRT_ITEM = {
  product_id: "",
  product_name: "",
  product_local_name: "",
  product_code: "",
  inventory_unit_name: "",
  // เริ่มที่ 0 เหมือนแม่แบบ PR — แม่แบบเก็บ "ของชุดนี้" เป็นหลัก จำนวนจริงมากรอกตอนเปิดใบ
  requested_qty: 0,
  description: "",
} as const;

export const EMPTY_FORM: SrtFormValues = {
  name: "",
  description: "",
  workflow_id: "",
  from_location_id: "",
  to_location_id: "",
  is_active: true,
  items: [],
};

// --- Helpers ---

export function getDefaultValues(
  template?: StoreRequisitionTemplate,
): SrtFormValues {
  if (!template) return EMPTY_FORM;
  return {
    name: template.name ?? "",
    description: template.description ?? "",
    workflow_id: template.workflow_id ?? "",
    from_location_id: template.from_location_id ?? "",
    to_location_id: template.to_location_id ?? "",
    is_active: template.is_active ?? true,
    items:
      template.store_requisition_template_detail?.map((d) => ({
        id: d.id,
        ...(d.doc_version != null ? { doc_version: d.doc_version } : {}),
        product_id: d.product_id ?? "",
        product_name: d.product_name ?? "",
        product_local_name: d.product_local_name ?? "",
        product_code: d.product_code ?? "",
        inventory_unit_name: d.inventory_unit_name ?? "",
        requested_qty: Number(d.requested_qty) || 0,
        description: d.description ?? "",
      })) ?? [],
  };
}

export function mapItemToPayload(
  item: SrtFormValues["items"][number],
): SrtDetailPayload {
  return {
    ...(item.doc_version != null ? { doc_version: item.doc_version } : {}),
    product_id: item.product_id,
    requested_qty: item.requested_qty,
    description: item.description,
  };
}

/**
 * payload ของ POST / PUT — บรรทัดส่งเป็นส่วนต่าง `add` / `update` / `remove` เทียบกับ baseline
 *
 * คีย์ของรายการลบคือ `remove` (ทรงเดียวกับใบเบิก `store_requisition_detail`) — **ไม่ใช่**
 * `delete` แบบแม่แบบ PR · gateway zod ตัดคีย์ที่ไม่รู้จักทิ้งเงียบ ๆ ได้ 200 ทั้งที่ไม่ลบอะไร
 * ฝั่ง backend ต้องรับ `remove` ให้ตรงกับที่นี่
 */
export function buildSrtPayload(
  values: SrtFormValues,
  baselineItems: SrtFormValues["items"],
): CreateSrtDto {
  const changes = buildItemChanges(
    values.items,
    baselineItems,
    mapItemToPayload,
  );
  return {
    name: values.name,
    description: values.description,
    workflow_id: values.workflow_id,
    from_location_id: values.from_location_id,
    to_location_id: values.to_location_id,
    is_active: values.is_active,
    store_requisition_template_detail: {
      ...(changes.add ? { add: changes.add } : {}),
      ...(changes.update ? { update: changes.update } : {}),
      ...(changes.remove ? { remove: changes.remove } : {}),
    },
  };
}
