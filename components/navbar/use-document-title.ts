import { useEffect } from "react";
import { usePathCrumbs } from "./use-path-crumbs";

/** ตรงกับ `<title>` ใน `index.html` */
const APP_TITLE = "Carmen Blue Platform";

/**
 * ตั้งชื่อแท็บตามหน้าปัจจุบัน (WCAG 2.4.2) — ชื่อหน้าก่อนชื่อโมดูล เพราะแท็บแคบตัดท้ายทิ้ง
 *
 * เรียกที่ `RootLayout` เท่านั้น ไม่ใช่ `AppRoot`: URL ของหน้า public บางหน้ามี token
 * (`/invitations/:token`, `/pl/:url_token`) ถ้าแปลง segment เป็นชื่อแท็บ token จะไปโผล่บนแท็บ
 */
export function useDocumentTitle() {
  const { crumbs } = usePathCrumbs();
  const page = crumbs.at(-1)?.label;
  const parent = crumbs[0]?.label;
  const title = [page, parent !== page && parent, APP_TITLE]
    .filter(Boolean)
    .join(" · ");

  useEffect(() => {
    document.title = title;
    return () => {
      document.title = APP_TITLE;
    };
  }, [title]);
}
