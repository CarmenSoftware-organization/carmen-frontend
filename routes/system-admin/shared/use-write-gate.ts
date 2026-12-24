import { dispatchPermissionDenied } from "@/components/permission-denied-dialog";
import {
  buildPermissionKey,
  type PermissionAction,
} from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";

type WriteAction = Exclude<PermissionAction, "view">;

export interface WriteGate {
  /** ถือสิทธิ์ของ action นี้ และสัญญายังเขียนได้ */
  readonly allowed: (action: WriteAction) => boolean;
  /**
   * ใช้ครอบ handler ของปุ่มเขียน — ทำต่อได้คืน `true` · ไม่ได้ → เด้งกล่อง
   * "ไม่มีสิทธิ์ใช้งาน" (หรือกล่องสัญญาหมดอายุ) แล้วคืน `false`
   */
  readonly pass: (action: WriteAction) => boolean;
  /** props ของปุ่มที่ถูกกัน — จาง + `aria-disabled` (ยังกดได้ เพื่อให้กล่องบอกเหตุผลเด้ง) */
  readonly fade: (action: WriteAction) => {
    "aria-disabled": true | undefined;
    className: string | undefined;
  };
}

/**
 * ด่านของปุ่มเขียนในหน้า System Admin ที่ประกอบปุ่มเอง (ไม่ได้ผ่าน `FormToolbar` /
 * `ConfigListTemplate` ซึ่งเช็คให้อยู่แล้ว)
 *
 * หน้าพวกนี้เปิดให้ผู้ที่ถือแค่ `view` กดปุ่มเพิ่ม/แก้/ลบได้ แล้วไปตาย 403 ที่ API ซึ่งตรวจ
 * create / update / delete แยกกัน hook นี้ให้หน้าจอใช้คีย์ชุดเดียวกับ API ต่อ action
 *
 * @param permissionPrefix - resource ที่ gateway ตรวจ เช่น `"system_admin.running_code"`
 * @example
 * const gate = useWriteGate("system_admin.running_code");
 * <Button {...gate.fade("create")} onClick={() => gate.pass("create") && openDialog()} />
 */
export function useWriteGate(permissionPrefix: string): WriteGate {
  const { can, canWrite } = useCan();
  const allowed = (action: WriteAction) =>
    canWrite && can(buildPermissionKey(permissionPrefix, action));
  const pass = (action: WriteAction) => {
    if (allowed(action)) return true;
    // license มาก่อน permission เสมอ — แก้คนละวิธี (ต่ออายุ ไม่ใช่ขอสิทธิ์)
    dispatchPermissionDenied(
      buildPermissionKey(permissionPrefix, action),
      undefined,
      canWrite ? "permission" : "expired",
    );
    return false;
  };
  const fade = (action: WriteAction) => {
    const denied = !allowed(action);
    return {
      "aria-disabled": denied || undefined,
      className: denied ? "opacity-50" : undefined,
    } as const;
  };
  return { allowed, pass, fade };
}
