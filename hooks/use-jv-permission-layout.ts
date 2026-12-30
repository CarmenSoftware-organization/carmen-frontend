import { useWorkflowTypeQuery } from "@/hooks/use-workflow";
import { WORKFLOW_TYPE } from "@/types/workflows";

/**
 * แบบการวางสิทธิ์ของใบสำคัญลงบัญชี (JV) ของ BU
 *
 * - `workflow` — BU มี workflow ของ `gl_jv` ที่ active: สิทธิ์เหลือแค่ระดับการมองเห็น
 *   (view / view_department / view_all) ส่วนใครร่าง ส่ง อนุมัติได้ workflow เป็นผู้ตัดสิน
 * - `crud` — BU ไม่ได้เปิด workflow: create / update / delete คุมใบร่างแบบ resource ธรรมดา
 *   และการ submit (ลงบัญชีทันที) ต้องมี post
 */
export type JvPermissionLayout = "workflow" | "crud";

/**
 * แปลงรายการ workflow ของ `gl_jv` เป็นแบบการวางสิทธิ์ — กติกาเดียวกับ backend
 * (`resolveJvPermissionLayout` ใน micro-business): มี workflow ที่ active ตัวเดียวก็เป็น `workflow`
 */
export function jvPermissionLayoutOf(
  activeWorkflows: readonly unknown[] | undefined,
): JvPermissionLayout | undefined {
  if (!activeWorkflows) return undefined;
  return activeWorkflows.length > 0 ? "workflow" : "crud";
}

/**
 * Hook บอกว่า BU ปัจจุบันวางสิทธิ์ของ JV แบบไหน
 *
 * อ่านจาก `GET /workflows/type/gl_jv` (คืนเฉพาะ workflow ที่ active) — ไม่มี setting แยก
 * ตัวสลับคือการตั้งค่า workflow เอง คืน `undefined` ระหว่างโหลดหรือโหลดไม่ได้ ผู้เรียกต้อง
 * ไม่ตัดอะไรออกในช่วงนั้น (backend เป็นด่านจริงอยู่แล้ว)
 *
 * @example
 * const layout = useJvPermissionLayout(); // "workflow" | "crud" | undefined
 */
export function useJvPermissionLayout(): JvPermissionLayout | undefined {
  const { data, isSuccess } = useWorkflowTypeQuery(WORKFLOW_TYPE.JV);
  return isSuccess ? jvPermissionLayoutOf(data) : undefined;
}
