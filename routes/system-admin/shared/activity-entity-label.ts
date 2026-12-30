import { humanize } from "@/components/share/activity-format";
import { useTranslations } from "use-intl";
import { DOCUMENT_REFERENCE_MODULE_KEY } from "./document-reference-labels";

/** `entity_type` ที่ชื่อตารางไม่ตรงกับ `reference_type` ของไฟล์แนบ → key ใต้ `modules` */
const EXTRA_MODULE_KEY: Record<string, string> = {
  adjustment_type: "adjustmentType",
  ap_invoice: "workflowApInvoice",
  ap_payment: "workflowApPayment",
  ar_invoice: "workflowArInvoice",
  ar_receipt: "workflowArReceipt",
  asset_disposal: "workflowAssetDisposal",
  asset_register: "workflowAssetRegister",
  extra_cost_type: "extraCost",
  gl_jv_header: "journalVoucher",
  inventory_period: "period",
  notification_template: "notificationTemplate",
  recipe_cuisines: "operationCuisine",
  recipe_equipment_category: "operationEquipmentCategory",
};

/**
 * ชื่อชนิดรายการที่คนอ่านรู้เรื่อง · แถวลูก (`*_detail`) ต้องบอกว่าเป็นบรรทัดของเอกสาร ไม่ใช่ตัวเอกสาร
 * ชนิดที่ไม่มีคำแปลแสดงชื่อตารางแบบอ่านง่าย ไม่ยุบเป็น "อื่น ๆ"
 */
export function useEntityLabel() {
  const t = useTranslations("systemAdmin.activityLog");
  const tm = useTranslations("modules");

  const labelOf = (type: string): string => {
    if (type === "auth") return t("signIn");
    // ค่าใช้จ่ายเพิ่มของใบรับ ไม่ใช่ "ประเภทค่าใช้จ่ายเพิ่มเติม" ที่แผนที่ของ Document ชี้ไป
    if (type === "extra_cost") return humanize(type);
    const key = EXTRA_MODULE_KEY[type] ?? DOCUMENT_REFERENCE_MODULE_KEY[type];
    return key ? tm(key) : humanize(type.replace("_tb_", "_"));
  };

  return (type: string): string => {
    // ตารางเชื่อมชื่อยาว เช่น purchase_order_detail_tb_purchase_request_detail = บรรทัดของใบสั่งซื้อ
    const base = type.replace(/_detail_tb_.*$/, "_detail");
    return base.endsWith("_detail")
      ? t("lineOf", { record: labelOf(base.slice(0, -"_detail".length)) })
      : labelOf(base);
  };
}
