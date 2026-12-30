import {
  useId,
  type ComponentType,
  type ReactNode,
  type SVGProps,
} from "react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { ArrowRight, Lock } from "lucide-react";
import { dispatchPermissionDenied } from "@/components/permission-denied-dialog";
import type { ModuleWithAccess } from "@/hooks/use-visible-modules";
import { cn } from "@/lib/utils";

export type LucideIcon = ComponentType<
  SVGProps<SVGSVGElement> & { size?: number | string }
>;

const CARD =
  "bg-card border-border group has-focus-visible:ring-ring relative flex flex-col overflow-hidden rounded-xl border text-left shadow-sm transition-colors has-focus-visible:ring-2";

/**
 * ตัวกดอยู่ในชื่อการ์ด แล้วขยายพื้นที่กดเต็มใบด้วย `after:` — ชื่อที่ screen reader อ่านจึงเป็น
 * ชื่อหน้าอย่างเดียว และ h3 ยังเป็นหัวข้อจริงแม้การ์ดถูกบล็อก (h3 ใน <button> จะไม่ถูกนับเป็นหัวข้อ)
 */
const STRETCHED =
  "cursor-pointer text-left outline-none after:absolute after:inset-0";

/**
 * การ์ดของหน้าหนึ่งหน้าบน landing ของโมดูล — กดได้ทั้งใบ (skill `carmen-blue-ui-design`
 * §Landing pages): ชื่อ = ชื่อเมนูซ้าย · คำอธิบาย = คำอธิบายบนหัวของหน้านั้นเอง ·
 * `stat` ต้องมาจาก API เท่านั้น (ส่ง `null` ระหว่างโหลด/error ไม่ใช่ 0)
 *
 * @param access - สถานะสิทธิ์จาก `useVisibleModules` (ตัวเดียวกับเมนูซ้าย) · `locked`/`denied`
 *   → การ์ดจางเป็นปุ่มที่เด้ง dialog บอกเหตุผล locked ชนะ denied เหมือนเมนู · undefined =
 *   หน้านี้ไม่อยู่ในเมนู ถือว่าเข้าได้
 */
export function LandingCard({
  href,
  title,
  description,
  icon: Icon,
  visual,
  stat,
  access,
}: {
  readonly href: string;
  readonly title: string;
  readonly description: string;
  readonly icon: LucideIcon;
  readonly visual: ReactNode;
  readonly stat?: ReactNode;
  readonly access?: ModuleWithAccess;
}) {
  const tDenied = useTranslations("permissionDenied");
  const descId = useId();
  const blocked = Boolean(access && (access.locked || access.denied));

  return (
    <div className={cn(CARD, !blocked && "hover:border-primary")}>
      {/* chrome ของการ์ดเป็นกลาง — การ์ดแยกกันด้วยไอคอน ชื่อ และตัวภาพ ไม่ใช่สี */}
      {/* aria-hidden: คำในภาพ ("Buyer", "PDF") เป็นของประดับ ไม่ใช่เนื้อหาของการ์ด */}
      {/* การ์ดที่ถูกบล็อกจางเฉพาะภาพ — จางทั้งใบทำให้ข้อความเหลือ contrast 2.3:1 ทั้งที่ยังกดได้ */}
      <div
        aria-hidden
        className={cn(
          "bg-muted/40 border-border-subtle relative h-28 overflow-hidden border-b",
          blocked && "opacity-50",
        )}
      >
        {visual}
        <div className="bg-card border-border absolute top-2 left-2 flex size-7 items-center justify-center rounded-md border">
          <Icon aria-hidden className="text-muted-foreground size-3.5" />
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-0.5 p-3">
        <div className="flex items-center justify-between gap-2">
          <h3
            className={cn(
              "min-w-0 text-sm leading-tight font-semibold tracking-tight",
              blocked ? "text-muted-foreground" : "text-foreground",
            )}
          >
            {blocked && access ? (
              <button
                type="button"
                aria-haspopup="dialog"
                aria-describedby={descId}
                className={STRETCHED}
                onClick={() =>
                  dispatchPermissionDenied(
                    access.permission,
                    undefined,
                    access.locked ? "license" : "permission",
                  )
                }
              >
                {title}
              </button>
            ) : (
              <Link to={href} aria-describedby={descId} className={STRETCHED}>
                {title}
              </Link>
            )}
          </h3>
          {access?.locked ? (
            <Lock
              aria-hidden
              className="text-muted-foreground size-3.5 shrink-0"
            />
          ) : (
            <ArrowRight
              aria-hidden
              className={cn(
                "text-muted-foreground size-3.5 shrink-0 transition-colors",
                !blocked && "group-hover:text-primary",
              )}
            />
          )}
        </div>
        <p id={descId} className="text-muted-foreground text-xs leading-snug">
          {blocked && (
            <span className="sr-only">
              {tDenied(access?.locked ? "licenseTitle" : "title")}
              {" — "}
            </span>
          )}
          {description}
        </p>
        {/* min-h กันการ์ดกระโดดตอนตัวเลขมาถึง — ระหว่างโหลดบรรทัดนี้ว่างแต่สูงเท่าเดิม */}
        {stat !== undefined && (
          <p className="text-foreground mt-1 min-h-4 text-xs font-medium tabular-nums">
            {stat}
          </p>
        )}
      </div>
    </div>
  );
}
