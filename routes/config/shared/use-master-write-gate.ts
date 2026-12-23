import { dispatchPermissionDenied } from "@/components/permission-denied-dialog";
import {
  buildPermissionKey,
  type PermissionAction,
} from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";

type WriteAction = Exclude<PermissionAction, "view">;

export interface MasterWriteGate {
  /** ถือสิทธิ์ของ action นี้ และสัญญายังเขียนได้ */
  readonly allowed: (action: WriteAction) => boolean;
  /**
   * ใช้ครอบ handler ของปุ่มเขียน — ทำต่อได้คืน `true` · ไม่ได้ → เด้งกล่อง
   * "ไม่มีสิทธิ์ใช้งาน" (หรือกล่องสัญญาหมดอายุ) แล้วคืน `false`
   */
  readonly pass: (action: WriteAction) => boolean;
}

/**
 * ด่านของปุ่มเขียนในหน้า master ที่ประกอบตาราง/ปุ่มเอง (ไม่ได้ใช้ `ConfigListTemplate`)
 *
 * หน้าพวกนี้เคยเช็คแค่ `update` ตอนเปิด dialog แก้ไข ส่วนปุ่มเพิ่ม/ลบไม่เช็คอะไรเลย —
 * กดได้แล้วไปตาย 403 ที่ API ซึ่งตรวจ create / update / delete แยกกัน hook นี้ให้หน้าจอ
 * ใช้คีย์ชุดเดียวกับ API ต่อ action
 *
 * @param permissionPrefix - resource ที่ gateway ตรวจ เช่น `"accounting.config.gl"`
 * @example
 * const gate = useMasterWriteGate("accounting.config.gl");
 * <Button aria-disabled={!gate.allowed("create") || undefined}
 *   onClick={() => gate.pass("create") && openDialog()} />
 */
export function useMasterWriteGate(permissionPrefix: string): MasterWriteGate {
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
  return { allowed, pass };
}
