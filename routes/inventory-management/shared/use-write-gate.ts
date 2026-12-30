import { useCan } from "@/hooks/use-can";
import { dispatchPermissionDenied } from "@/components/permission-denied-dialog";
import type { Permission } from "@/constant/permissions";

interface WriteGate {
  /** ผู้ใช้ไม่มีสิทธิ์นี้ — ใช้ทำปุ่มจาง (`aria-disabled` + `opacity-50`) */
  readonly denied: boolean;
  /** เรียกต้น handler: ไม่มีสิทธิ์ = เด้ง dialog ไม่มีสิทธิ์แล้วคืน `true` ให้ handler หยุด */
  readonly block: () => boolean;
}

/**
 * ด่านสิทธิ์ของปุ่มเขียนในหน้าตรวจนับ / Spot Check — หน้าพวกนี้ไม่ได้ใช้ `FormToolbar`
 * (ซึ่งเช็คสิทธิ์ให้เอง) ปุ่มเริ่มนับ · บันทึก · ส่งผล เดิมจึงไม่เช็คอะไรเลย คนที่มีแค่สิทธิ์ดู
 * ก็กดแล้วยิงคำขอเขียนได้ · หน้าตาเดียวกับปุ่มของ `FormToolbar`: ปุ่มจางแต่ยังกดได้
 * กดแล้วเด้ง dialog ไม่มีสิทธิ์
 *
 * @param permission - คีย์สิทธิ์ที่ปุ่มต้องการ (คีย์เดียวกับที่ API ตรวจ)
 * @returns `denied` สำหรับทำปุ่มจาง และ `block` สำหรับเรียกต้น handler
 * @example
 * ```tsx
 * const saveGate = useWriteGate(PERMISSIONS.inventory_management.spot_check.update);
 * const handleSave = () => {
 *   if (saveGate.block()) return;
 *   save.mutate(payload);
 * };
 * <Button onClick={handleSave} aria-disabled={saveGate.denied || undefined} />
 * ```
 */
export function useWriteGate(permission: Permission): WriteGate {
  const { can } = useCan();
  const denied = !can(permission);
  const block = () => {
    if (denied) dispatchPermissionDenied(permission);
    return denied;
  };
  return { denied, block };
}
