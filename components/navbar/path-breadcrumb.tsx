import { Fragment } from "react";
import { Link } from "react-router";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { usePathCrumbs } from "./use-path-crumbs";

/**
 * Breadcrumb ของหน้าปัจจุบัน
 *
 * ชื่อของแต่ละชั้นมาจาก `usePathCrumbs` (ใช้ร่วมกับชื่อแท็บ)
 *
 * ชั้นที่เป็นหน้าปัจจุบันเท่านั้นที่กดไม่ได้ — เปิดใบใดใบหนึ่งอยู่ (URL ลงท้าย
 * ด้วย id) ทุกชั้นเป็นลิงก์หมด เพราะไม่มีชั้นไหนแทนหน้าที่ยืนอยู่จริง จอแคบ
 * แสดงสองชั้นท้าย เพื่อให้ยังมีทางกดกลับหน้ารายการ
 *
 * @returns JSX element ของ breadcrumb
 * @example
 * ```tsx
 * <PathBreadcrumb />
 * ```
 */
export default function PathBreadcrumb() {
  const { crumbs, onDetailPage } = usePathCrumbs();

  return (
    <Breadcrumb>
      <BreadcrumbList className="flex-nowrap">
        {crumbs.map(({ href, label, unroutable }, index) => {
          const isCurrentPage = index === crumbs.length - 1 && !onDetailPage;
          // ตัดสินจากความกว้างของ navbar (`@container/navbar`) — แถบแคบเหลือ
          // ชั้นสุดท้ายชั้นเดียวให้อยู่บรรทัดเดียว (หน้าเอกสาร ชั้นสุดท้ายคือลิงก์
          // กลับหน้ารายการ จึงยังกดกลับได้) · @lg ได้ชั้นแม่ · @4xl ได้ครบทุกชั้น
          const isLast = index === crumbs.length - 1;
          const itemClass = isLast
            ? "min-w-0"
            : index === crumbs.length - 2
              ? "hidden shrink-0 @lg/navbar:inline-flex"
              : "hidden shrink-0 @4xl/navbar:inline-flex";

          return (
            <Fragment key={href}>
              {index > 0 && (
                <BreadcrumbSeparator
                  className={
                    index < crumbs.length - 1
                      ? "hidden @4xl/navbar:block"
                      : "hidden @lg/navbar:block"
                  }
                />
              )}
              <BreadcrumbItem className={itemClass}>
                {isCurrentPage ? (
                  <BreadcrumbPage className="truncate">{label}</BreadcrumbPage>
                ) : unroutable ? (
                  <span className="text-muted-foreground truncate">
                    {label}
                  </span>
                ) : (
                  <BreadcrumbLink asChild className="truncate">
                    <Link to={href}>{label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
