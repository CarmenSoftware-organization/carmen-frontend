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
