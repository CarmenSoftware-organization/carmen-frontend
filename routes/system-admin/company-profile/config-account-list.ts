/**
 * ค่า config ชนิด `account-list` เก็บเป็นสตริง JSON array ของ id บัญชี (`["uuid", ...]`)
 * ว่าง = "" — backend อ่านได้ทั้งสตริง JSON และอาร์เรย์ (ดู `asset.pre_register.asset_accounts`)
 */
export function parseAccountList(value: string): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed))
      return parsed.filter((v): v is string => typeof v === "string" && !!v);
  } catch {
    // ค่าเก่าคั่นด้วยจุลภาค
  }
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

export function serializeAccountList(ids: readonly string[]): string {
  return ids.length === 0 ? "" : JSON.stringify(ids);
}
