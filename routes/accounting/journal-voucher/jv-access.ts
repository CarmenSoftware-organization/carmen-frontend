import { PERMISSIONS, type Permission } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import {
  useJvPermissionLayout,
  type JvPermissionLayout,
} from "@/hooks/use-jv-permission-layout";
import type { JournalVoucherCapabilities } from "@/types/journal-voucher";

/** สิ่งที่ผู้ใช้ทำกับใบสำคัญ (JV) ได้ตามสิทธิ์ `accounting.gl` ของตัวเอง */
export interface JvAccess {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  /** กด Submit ได้ — BU ที่ไม่เปิด workflow การ submit คือการลงบัญชีทันที จึงต้องมี post */
  canSubmit: boolean;
  canVoid: boolean;
  canReverse: boolean;
}

/**
 * คำนวณสิ่งที่ทำได้จากแบบการวางสิทธิ์ของ BU — กติกาเดียวกับที่ backend บังคับ
 *
 * - `crud` (BU ไม่เปิด workflow ของ gl_jv): create / update / delete คุมใบร่าง และ submit ต้องมี post
 * - `workflow` หรือยังไม่รู้แบบ (`undefined`): ไม่ตัดการร่างออก — workflow เป็นผู้ตัดสิน
 *   และ backend เป็นด่านจริงอยู่แล้ว
 * - void / reverse เป็นสิทธิ์ของ ledger ใช้เหมือนกันทั้งสองแบบ (gateway เช็กเสมอ)
 */
export function jvAccessFor(
  layout: JvPermissionLayout | undefined,
  can: (permission: Permission) => boolean,
): JvAccess {
  const gl = PERMISSIONS.accounting.gl;
  const isCrud = layout === "crud";
  return {
    canCreate: !isCrud || can(gl.create),
    canUpdate: !isCrud || can(gl.update),
    canDelete: !isCrud || can(gl.delete),
    canSubmit: !isCrud || can(gl.post),
    canVoid: can(gl.void),
    canReverse: can(gl.reverse),
  };
}

/**
 * ตัดปุ่มของใบออกตามสิทธิ์ — `capabilities` บอกว่า "สถานะของใบ" ยอมให้ทำอะไร
 * ส่วนนี้ตัดสิ่งที่ "ผู้ใช้คนนี้" ไม่มีสิทธิ์ทำออก (approve / reject / send back มาจาก
 * `allowed_actions` ของ backend อยู่แล้ว จึงไม่แตะ)
 */
export function restrictJvCapabilities(
  capabilities: JournalVoucherCapabilities,
  access: JvAccess,
): JournalVoucherCapabilities {
  return {
    ...capabilities,
    can_edit_accounting_fields:
      capabilities.can_edit_accounting_fields && access.canUpdate,
    can_submit: capabilities.can_submit && access.canSubmit,
    can_delete: capabilities.can_delete && access.canDelete,
    can_void_draft: capabilities.can_void_draft && access.canVoid,
    can_void: capabilities.can_void && access.canVoid,
    can_reverse: capabilities.can_reverse && access.canReverse,
  };
}

/**
 * Hook สิ่งที่ผู้ใช้ปัจจุบันทำกับ JV ได้ใน BU นี้
 *
 * @example
 * const access = useJvAccess();
 * <DocumentListActions addDisabled={!access.canCreate} … />
 */
export function useJvAccess(): JvAccess {
  const { can } = useCan();
  return jvAccessFor(useJvPermissionLayout(), can);
}
