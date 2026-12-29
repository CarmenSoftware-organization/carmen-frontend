import { useLocation } from "react-router";
import { useTranslations } from "use-intl";
import { moduleList } from "@/constant/module-list";

function isIdSegment(segment: string) {
  // numeric id
  if (/^\d+$/.test(segment)) return true;
  // UUID
  if (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      segment,
    )
  )
    return true;
  // MongoDB ObjectId (24 hex chars)
  if (/^[0-9a-f]{24}$/i.test(segment)) return true;
  return false;
}

// หาจาก path เต็มก่อน แล้วค่อยถอยไปใช้ segment ท้าย — segment ซ้ำกันได้ข้ามโมดูล
// (`/product-management/category` กับ `/operation-plan/category`) ถ้าใช้ segment
// อย่างเดียว ตัวที่ลงทะเบียนทีหลังจะทับ หน้า Category สินค้าเลยขึ้น "Recipe Category"
const PATH_TO_KEY: Record<string, string> = {};
const SEGMENT_TO_KEY: Record<string, string> = {};
function addModuleSegments(modules: typeof moduleList) {
  for (const mod of modules) {
    const segment = mod.path.split("/").pop()!;
    // โมดูลแม่ชนะ — dashboard ของ GL/AP/AR/Asset ใช้ path เดียวกับโมดูล
    // breadcrumb ระดับแรกต้องเป็นชื่อโมดูล ไม่ใช่ "Dashboard"
    PATH_TO_KEY[mod.path] ??= mod.name;
    SEGMENT_TO_KEY[segment] = mod.name;
    if (mod.subModules) {
      addModuleSegments(mod.subModules);
    }
  }
}
addModuleSegments(moduleList);

/**
 * segment ที่ไม่ใช่โมดูลแต่โผล่ใน URL จริง
 *
 * ไม่มีใน `moduleList` เลยตกไป fallback ที่แปลง kebab-case เป็น Title Case ซึ่ง
 * เป็นภาษาอังกฤษเสมอ — ภาษาไทยเลยได้ "ใบขอซื้อ > New" ปนกันครึ่งบรรทัด
 */
const EXTRA_SEGMENT_KEY: Record<string, string> = {
  new: "new",
  entry: "entry",
  review: "review",
  setting: "setting",
  notifications: "notifications",
  "from-price-list": "fromPriceList",
  history: "history",
};

/**
 * path ที่ไม่ใช่โมดูลแต่ segment ไปชนชื่อโมดูลอื่น — ดูก่อน `SEGMENT_TO_KEY`
 *
 * `/profile` (โปรไฟล์ผู้ใช้) ไม่อยู่ใน `moduleList` segment `profile` จึงตกไปเจอ
 * `/accounts-receivable/profile` แล้วขึ้น "AR Profile"
 */
const EXTRA_PATH_KEY: Record<string, string> = {
  "/profile": "profile",
};

/**
 * หน้า config ของ interface — `/system-admin/interface/:category/:brand`
 *
 * สอง segment ท้ายเป็น key ของ registry (`accounting`, `carmen_gl`) ไม่ใช่ชื่อโมดูล:
 * `accounting` ไปชนโมดูล Accounting ใน `SEGMENT_TO_KEY` ส่วน `carmen_gl` ตก fallback กลายเป็น
 * "Carmen_gl" (`\b\w` ไม่ตัดที่ `_`) · ชั้น category ไม่มี route ของตัวเอง จึงกดไม่ได้
 * ชื่อดึงจาก `systemAdmin.interface` ชุดเดียวกับที่หน้า list ใช้ — import registry ตรง ๆ ไม่ได้
 * เพราะ `components/` ห้าม import จาก `routes/`
 */
const INTERFACE_BASE = "/system-admin/interface";

export interface PathCrumb {
  readonly href: string;
  readonly label: string;
  /** ชั้นที่ไม่มี route ของตัวเอง — แสดงเป็นข้อความ ไม่ใช่ลิงก์ */
  readonly unroutable: boolean;
}

/**
 * ชื่อของแต่ละชั้นใน URL ปัจจุบัน — แหล่งเดียวของทั้ง breadcrumb และชื่อแท็บ
 * (`useDocumentTitle`) สองที่จึงเรียกหน้าเดียวกันด้วยชื่อเดียวกันเสมอ
 *
 * @returns `crumbs` เรียงจากชั้นนอกสุด · `onDetailPage` = URL ลงท้ายด้วย id ของเอกสาร
 */
export function usePathCrumbs(): {
  readonly crumbs: readonly PathCrumb[];
  readonly onDetailPage: boolean;
} {
  const pathname = useLocation().pathname;
  const t = useTranslations("modules");
  const tInterface = useTranslations("systemAdmin.interface");

  /** ชื่อของชั้น interface category/brand — `undefined` = ไม่ใช่ชั้นนั้น หรือ key ไม่รู้จัก */
  const interfaceLabel = (href: string): string | undefined => {
    if (!href.startsWith(INTERFACE_BASE + "/")) return undefined;
    const [category, brand, ...rest] = href
      .slice(INTERFACE_BASE.length + 1)
      .split("/");
    if (rest.length > 0) return undefined;
    const key = brand ? `${category}.brand.${brand}` : `${category}.title`;
    return tInterface.has(key) ? tInterface(key) : undefined;
  };

  const rawSegments = pathname.split("/").filter(Boolean);
  // href ประกอบจาก segment ดิบ ไม่ใช่ segment ที่กรอง id ออกแล้ว — ไม่งั้นชั้นที่
  // อยู่หลัง id (เช่น .../physical-count/<id>/entry) จะได้ลิงก์ที่ไม่มีอยู่จริง
  const crumbs: PathCrumb[] = [];
  for (let index = 0; index < rawSegments.length; index += 1) {
    const segment = rawSegments[index];
    if (isIdSegment(segment)) continue;

    const href = "/" + rawSegments.slice(0, index + 1).join("/");
    const labelOverride = interfaceLabel(href);
    const key =
      PATH_TO_KEY[href] ??
      EXTRA_PATH_KEY[href] ??
      SEGMENT_TO_KEY[segment] ??
      EXTRA_SEGMENT_KEY[segment];
    crumbs.push({
      href,
      label:
        labelOverride ??
        (key
          ? t(key)
          : segment
              .replaceAll("-", " ")
              .replaceAll(/\b\w/g, (c) => c.toUpperCase())),
      unroutable:
        labelOverride !== undefined &&
        href.split("/").length === INTERFACE_BASE.split("/").length + 1 &&
        index < rawSegments.length - 1,
    });
  }

  // กำลังเปิดใบใดใบหนึ่งอยู่ = segment ท้าย URL เป็น id ซึ่งโดนกรองทิ้งไปแล้ว
  // ชั้นสุดท้ายที่เหลือจึงไม่ใช่หน้าที่ยืนอยู่ ต้องกดกลับไปหน้ารายการได้
  const onDetailPage =
    rawSegments.length > 0 && isIdSegment(rawSegments[rawSegments.length - 1]);

  return { crumbs, onDetailPage };
}
