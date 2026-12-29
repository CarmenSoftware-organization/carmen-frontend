import { ChevronRight, Circle } from "lucide-react";
import { useTranslations } from "use-intl";
import type { Stage } from "@/types/workflows";
import { ROLE_ICON } from "./wf-role-colors";

/**
 * ขั้นอนุมัติเรียงตามลำดับจริง ตัดขั้นแรก (Create Request) กับขั้นสุดท้าย (Completed)
 * ออกเหมือน `WfFlowStrip` เพราะเหมือนกันทุก workflow · ไม่ใช้ `WfFlowStrip` ตรง ๆ เพราะชิปมีกรอบ
 * + tooltip จะเป็นกล่องซ้อนกล่องและ tooltip ถูกพื้นที่กดของการ์ดบัง
 */
export default function WfLandingChain({
  stages,
}: {
  readonly stages: Stage[] | undefined;
}) {
  const t = useTranslations("systemAdmin.workflow.landing");
  const middle = stages?.slice(1, -1) ?? [];

  if (!stages) return null;
  if (middle.length === 0)
    return <p className="text-warning-ink mt-0.5 text-xs">{t("noApproval")}</p>;

  return (
    <ol className="mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-xs">
      {middle.map((stage, i) => {
        const Icon = stage.role ? ROLE_ICON[stage.role] : Circle;
        return (
          <li key={i} className="flex min-w-0 items-center gap-1">
            {i > 0 && (
              <ChevronRight
                aria-hidden
                className="text-muted-foreground size-3 shrink-0"
              />
            )}
            <Icon
              aria-hidden
              className="text-muted-foreground size-3 shrink-0"
            />
            <span className="min-w-0 break-words">{stage.name}</span>
          </li>
        );
      })}
    </ol>
  );
}
