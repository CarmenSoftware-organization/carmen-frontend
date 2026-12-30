import { AccessDeniedBlock } from "@/components/route-guard";
import { useCan } from "@/hooks/use-can";
import { useLandingPath } from "@/hooks/use-landing-path";
import { PERMISSIONS } from "@/constant/permissions";
import RecipeEquipmentCategoryComponent from "./recipe-equipment-category-component";

/**
 * หน้านี้ไม่มี leaf ในเมนู (`constant/module-list.ts`) `RouteGuard` จึงไม่มีสิทธิ์ให้ตรวจ
 * และเปิดได้ทุกคนที่พิมพ์ URL — ตรวจ `equipment_category.view` เองที่นี่
 * (ข้อมูลชุดเดียวกับหน้า Equipment Category: `recipe-equipment-categories`)
 *
 * @returns หน้ารายการ หรือกล่องไม่มีสิทธิ์
 */
export function Component() {
  const { can } = useCan();
  const landing = useLandingPath();
  if (!can(PERMISSIONS.operation_plan.equipment_category.view))
    return <AccessDeniedBlock fallbackTo={landing} />;
  return <RecipeEquipmentCategoryComponent />;
}
