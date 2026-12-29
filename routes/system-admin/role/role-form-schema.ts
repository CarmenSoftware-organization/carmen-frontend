import { z } from "zod";
import type { RoleDetail } from "@/types/role";

export const createRoleSchema = (nameRequired: string) =>
  z.object({
    application_role_name: z.string().min(1, nameRequired),
    permissions: z.array(z.string()),
  });

export type RoleFormValues = z.infer<ReturnType<typeof createRoleSchema>>;

export const EMPTY_FORM: RoleFormValues = {
  application_role_name: "",
  permissions: [],
};

/** id ของ permission ที่ role ถือจริง — `permissions` ของ detail คือ catalog ทั้งหมด */
export function grantedPermissionIds(role: RoleDetail): string[] {
  return role.permissions
    .filter((p) => p.is_granted !== false)
    .map((p) => p.permission_id);
}

export function getDefaultValues(role?: RoleDetail): RoleFormValues {
  if (!role) return EMPTY_FORM;
  return {
    application_role_name: role.application_role_name,
    permissions: grantedPermissionIds(role),
  };
}
