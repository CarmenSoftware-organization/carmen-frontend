import type {
  AssetGroup,
  AssetGroupCreatePayload,
  AssetGroupStatus,
  AssetGroupUpdatePayload,
} from "./use-asset-group";

export const ASSET_GROUP_PATH = "/asset/group";
/** เพดานความยาวชื่อกลุ่ม — ตรงกับ `name` (1..200) ของ backend */
export const ASSET_GROUP_NAME_MAX = 200;
/** ขนาดหน้าของตัวเลือกสมาชิก — ต้องมีเพดาน (backend ไม่มีค่าเริ่มต้นที่ปลอดภัยสำหรับ -1) */
export const ASSET_GROUP_PICKER_PERPAGE = 20;
/** `asset_ids` ต่อคำขอ ≤ 500 ตาม backend */
export const ASSET_GROUP_ADD_MAX = 500;

/** ข้อมูลในฟอร์ม — ช่องเลือกที่ว่างเป็น "" */
export interface AssetGroupForm {
  id: string;
  version: number | null;
  code: string;
  name: string;
  categoryId: string;
  locationId: string;
  departmentId: string;
  status: AssetGroupStatus;
  remark: string;
}

export function newAssetGroup(): AssetGroupForm {
  return {
    id: "",
    version: null,
    code: "",
    name: "",
    categoryId: "",
    locationId: "",
    departmentId: "",
    status: "active",
    remark: "",
  };
}

export function groupFromDocument(doc: AssetGroup): AssetGroupForm {
  return {
    id: doc.id,
    version: doc.doc_version,
    code: doc.code,
    name: doc.name,
    categoryId: doc.main_asset_category_id,
    locationId: doc.asset_location_id,
    departmentId: doc.asset_department_id,
    status: doc.status,
    remark: doc.remark ?? "",
  };
}

/** ชื่อที่ต้องกรอก · category/location/department ต้องเลือก — คืนคีย์ error หรือ null */
export function groupViolation(
  form: AssetGroupForm,
  isNew: boolean,
):
  | "nameRequired"
  | "categoryRequired"
  | "locationRequired"
  | "departmentRequired"
  | null {
  if (!form.name.trim()) return "nameRequired";
  if (isNew && !form.categoryId) return "categoryRequired";
  if (!form.locationId) return "locationRequired";
  if (!form.departmentId) return "departmentRequired";
  return null;
}

const remarkOrNull = (value: string) => value.trim() || null;

export function toCreatePayload(form: AssetGroupForm): AssetGroupCreatePayload {
  return {
    name: form.name.trim(),
    main_asset_category_id: form.categoryId,
    asset_location_id: form.locationId,
    asset_department_id: form.departmentId,
    status: form.status,
    remark: remarkOrNull(form.remark),
  };
}

export function toUpdatePayload(
  form: AssetGroupForm,
  version: number,
): AssetGroupUpdatePayload {
  return {
    id: form.id,
    doc_version: version,
    name: form.name.trim(),
    asset_location_id: form.locationId,
    asset_department_id: form.departmentId,
    status: form.status,
    remark: remarkOrNull(form.remark),
  };
}

/** ข้อความ "รหัส · ชื่อ" ของ ref ที่อาจเป็น null */
export function refText(
  ref: { code: string; name: string } | null | undefined,
): string {
  return ref ? `${ref.code} · ${ref.name}` : "";
}
