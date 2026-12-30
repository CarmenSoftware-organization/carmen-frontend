import {
  WORKFLOW_DOC_TYPES,
  WORKFLOW_TYPE_BY_DOC_TYPE,
} from "@/hooks/use-workflow";

const WORKFLOW_PATH = "/system-admin/workflow";

/** หน้ารายการทุกชนิด — ใช้ตอนยังไม่รู้ชนิด (โหลด workflow ไม่สำเร็จ) ตัวแรกคือ landing */
export const WORKFLOW_LIST_PATHS: readonly string[] = [
  WORKFLOW_PATH,
  ...WORKFLOW_DOC_TYPES.map((docType) => `${WORKFLOW_PATH}/${docType}`),
];

/**
 * หน้ารายการของ workflow ชนิดนี้ — `/system-admin/workflow` เป็น landing ไม่ใช่ list
 * ถ้าใช้เป็นทางกลับ `useListReturn` จะทิ้ง query ที่ list แนบมาเพราะ path ไม่ตรง
 * ชนิดที่ไม่รู้จักหรือยังไม่เลือกกลับไป landing
 */
export function workflowListPath(workflowType: string | undefined): string {
  const docType = WORKFLOW_DOC_TYPES.find(
    (type) => WORKFLOW_TYPE_BY_DOC_TYPE[type] === workflowType,
  );
  return docType ? `${WORKFLOW_PATH}/${docType}` : WORKFLOW_PATH;
}

/**
 * หน้ารายละเอียดของ workflow — ชนิดเอกสารอยู่ใน URL (`/workflow/purchase-request/<id>`) เมนูซ้ายกับ
 * breadcrumb จับคู่จาก pathname จึงยังชี้ชนิดที่เปิดอยู่ ไม่เด้งไปที่ "Workflows" ·
 * path แบบเก่าที่ไม่มีชนิด (`/workflow/<id>`) ยังเปิดได้ `WfEditContent` พามาที่นี่เอง
 */
export function workflowDetailPath(
  workflowType: string | undefined,
  id: string,
): string {
  return `${workflowListPath(workflowType)}/${id}`;
}

/**
 * prefix สิทธิ์ของทุกหน้า workflow — ห้ามให้ `FormToolbar` เดาจาก pathname: leaf ของแต่ละชนิดมีแค่
 * สิทธิ์ `view` (`system_admin.workflow.purchase_request.view`) ต่อเป็น `.update`/`.delete` แล้วไม่มี
 * ใน catalog ปุ่ม Save/Delete จะไม่ถูกตรวจสิทธิ์เลย
 */
export const WORKFLOW_PERMISSION_PREFIX = "system_admin.workflow";
