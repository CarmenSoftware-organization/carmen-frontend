import { ArrowRight, Lock } from "lucide-react";
import { useId } from "react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { dispatchPermissionDenied } from "@/components/permission-denied-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { ModuleWithAccess } from "@/hooks/use-visible-modules";
import {
  WORKFLOW_DOC_TYPES,
  useWorkflowsByDocType,
  type WorkflowDocType,
} from "@/hooks/use-workflow";
import { cn } from "@/lib/utils";
import WfLandingChain from "./wf-landing-chain";

const WORKFLOW_PATH = "/system-admin/workflow";

/** จำนวน workflow ที่โชว์ต่อการ์ด — เกินนี้บอกเป็นจำนวนที่เหลือ การ์ดจะได้สูงพอ ๆ กัน */
const PREVIEW = 3;

/** ตัวกดอยู่ในชื่อการ์ดแล้วขยายเต็มใบด้วย `after:` (แบบเดียวกับ `LandingCard`) */
const STRETCHED =
  "cursor-pointer text-left outline-none after:absolute after:inset-0";

const docTypeOf = (path: string): WorkflowDocType | undefined =>
  WORKFLOW_DOC_TYPES.find((type) => path === `${WORKFLOW_PATH}/${type}`);

/**
 * การ์ดของเอกสารหนึ่งชนิด — เนื้อหาคือลำดับขั้นอนุมัติจริงของแต่ละ workflow จาก API
 * ไม่ใช่แค่จำนวน เพราะคำถามของหน้านี้คือ "ใครอนุมัติ เรียงยังไง"
 * กดชื่อ workflow = เปิดตัวนั้น กดที่อื่นบนการ์ด = ไปหน้ารายการ
 */
export default function WfLandingCard({
  item,
}: {
  readonly item: ModuleWithAccess;
}) {
  const t = useTranslations("systemAdmin.workflow.landing");
  const tm = useTranslations("modules");
  const tDenied = useTranslations("permissionDenied");
  const descId = useId();
  const Icon = item.icon;
  const docType = docTypeOf(item.path);
  const blocked = item.locked || item.denied;

  const { data, isLoading, isError } = useWorkflowsByDocType(
    docType,
    { page: 1, perpage: PREVIEW },
    { enabled: !blocked },
  );
  const total = data?.paginate?.total ?? 0;
  const workflows = (data?.data ?? []).slice(0, PREVIEW);
  const rest = total - workflows.length;

  return (
    <article
      className={cn(
        "bg-card border-border group has-[h3_:focus-visible]:ring-ring relative flex flex-col rounded-xl border p-3 shadow-sm transition-colors has-[h3_:focus-visible]:ring-2",
        !blocked && "hover:border-primary",
      )}
    >
      <div className="flex items-center gap-2">
        {Icon && (
          <Icon aria-hidden className="text-muted-foreground size-4 shrink-0" />
        )}
        <h3
          className={cn(
            "min-w-0 flex-1 text-sm font-semibold tracking-tight",
            blocked && "text-muted-foreground",
          )}
        >
          {blocked ? (
            <button
              type="button"
              aria-haspopup="dialog"
              aria-describedby={descId}
              className={STRETCHED}
              onClick={() =>
                dispatchPermissionDenied(
                  item.permission,
                  undefined,
                  item.locked ? "license" : "permission",
                )
              }
            >
              {tm(item.name)}
            </button>
          ) : (
            <Link
              to={item.path}
              aria-describedby={descId}
              className={STRETCHED}
            >
              {tm(item.name)}
            </Link>
          )}
        </h3>
        {data && total > 0 && (
          <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
            {t("count", { count: total })}
          </span>
        )}
        {item.locked ? (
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
      <p id={descId} className="text-muted-foreground mt-0.5 text-xs">
        {blocked && (
          <span className="sr-only">
            {tDenied(item.locked ? "licenseTitle" : "title")}
            {" — "}
          </span>
        )}
        {t(`cards.${item.name}`)}
      </p>

      {docType && !blocked && (
        <div className="border-border-subtle mt-2 border-t pt-2">
          {isLoading ? (
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-full" />
            </div>
          ) : isError || !data ? (
            <p className="text-muted-foreground text-xs">{t("loadError")}</p>
          ) : workflows.length === 0 ? (
            <p className="text-muted-foreground text-xs">
              {t("count", { count: 0 })}
            </p>
          ) : (
            <ul className="space-y-2">
              {workflows.map((workflow) => (
                <li key={workflow.id} className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <Link
                      to={`${WORKFLOW_PATH}/${docType}/${workflow.id}`}
                      className="focus-visible:ring-ring relative z-10 min-w-0 rounded-sm text-xs font-medium break-words underline-offset-2 outline-none hover:underline focus-visible:ring-2"
                    >
                      {workflow.name}
                    </Link>
                    {!workflow.is_active && (
                      <span className="text-muted-foreground shrink-0 text-xs">
                        {t("inactive")}
                      </span>
                    )}
                  </div>
                  <WfLandingChain stages={workflow.data?.stages} />
                </li>
              ))}
              {rest > 0 && (
                <li className="text-muted-foreground text-xs tabular-nums">
                  {t("more", { count: rest })}
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}
