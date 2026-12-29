import type { ReactNode } from "react";
import {
  ArrowRight,
  CircleAlert,
  CircleCheck,
  TriangleAlert,
} from "lucide-react";
import { useTranslations } from "use-intl";
import type { Stage, User } from "@/types/workflows";
import { getWorkflowCaps, getWorkflowTypeLabels } from "@/constant/workflow";
import { WORKFLOW_TYPE } from "@/types/workflows";
import { cn } from "@/lib/utils";
import type { WorkflowCreateModel } from "./wf-form-schema";
import { WfStageMatrix } from "./wf-stage-matrix";
import { validateWorkflow } from "./wf-validate";
import { ROUTING_ISSUE_KEY, routingRuleIssue } from "./wf-routing-utils";
import { computeWorkflowInsights } from "./wf-insights-utils";

type RoutingRule = WorkflowCreateModel["data"]["routing_rules"][number];

/** ปลายทางเมื่อกดรายการใน Checks — แท็บ หรือ stage ที่มีปัญหา */
export type InsightsTarget =
  | { readonly tab: "stages"; readonly stageIndex?: number }
  | { readonly tab: "routing" | "products" };

interface WfInsightsProps {
  readonly stages: Stage[];
  /** รายชื่อผู้ใช้ปัจจุบัน — เติมชื่อกับรูปให้คนที่ถูก assign ไว้ในขั้น */
  readonly users: readonly User[];
  readonly routingRules?: RoutingRule[];
  readonly productCount?: number;
  readonly workflowType?: string;
  /** ค่าของ PO เท่านั้น — ชนิดอื่นไม่มีเอกสารต้นทางให้รับลายเซ็น */
  readonly inheritSignatureFromPr?: boolean;
  /**
   * โหมดดู — รางด้านซ้ายขึ้น "พร้อมใช้งาน" ให้อยู่แล้ว ส่วนตรวจความพร้อมจึงโผล่เฉพาะตอนมีปัญหา
   * (ข้อความ "พร้อมบันทึก" มีความหมายแค่ตอนแก้)
   */
  readonly readOnly?: boolean;
  readonly onNavigate?: (target: InsightsTarget) => void;
}

interface Check {
  readonly key: string;
  readonly severity: "error" | "warning";
  readonly message: string;
  readonly target: InsightsTarget;
}

const TARGET_LABEL: Record<InsightsTarget["tab"], string> = {
  stages: "stages",
  routing: "routing",
  products: "statProducts",
};

export default function WfInsights({
  stages,
  users,
  routingRules = [],
  productCount = 0,
  workflowType,
  inheritSignatureFromPr,
  readOnly = false,
  onNavigate,
}: WfInsightsProps) {
  const t = useTranslations("systemAdmin.workflow");
  const tc = useTranslations("common");

  if (!stages || stages.length === 0) {
    return (
      <p className="text-muted-foreground py-6 text-center text-xs">
        {t("noStages")}
      </p>
    );
  }

  const insights = computeWorkflowInsights(stages, workflowType);
  const validation = validateWorkflow(stages, workflowType);
  const stageNames = stages.map((s) => s.name);

  // จุดตรวจเดียวก่อนกด Save — รางด้านซ้ายบอกได้แค่ปัญหาของแต่ละ stage ส่วนกฎ routing ที่ไม่มีวันตรง
  // กับ workflow ที่ยังไม่เลือกสินค้า (backend ตอบรายการสินค้าว่าง) ไม่มีที่ไหนรวมให้เห็น
  const checks: Check[] = [
    ...validation.issues
      .filter((i) => i.severity !== "info")
      .map((issue, n) => ({
        key: `stage-${n}-${issue.code}`,
        severity: issue.severity as Check["severity"],
        message: t(issue.translationKey, issue.translationValues),
        target: { tab: "stages", stageIndex: issue.stageIndex } as const,
      })),
    ...routingRules.flatMap((rule, n) => {
      const issue = routingRuleIssue(rule, stageNames);
      if (!issue) return [];
      return [
        {
          key: `rule-${n}`,
          severity: "warning" as const,
          message: t("insightsRuleIssue", {
            rule: rule.name || t("newRule", { n: n + 1 }),
            issue: t(ROUTING_ISSUE_KEY[issue]),
          }),
          target: { tab: "routing" } as const,
        },
      ];
    }),
    ...(productCount === 0 && getWorkflowCaps(workflowType).hasProducts
      ? [
          {
            key: "products",
            severity: "warning" as const,
            message: t("productsNoneSelectedWarning"),
            target: { tab: "products" } as const,
          },
        ]
      : []),
  ].sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === "error" ? -1 : 1,
  );

  const noUsersStages = new Set(
    validation.issues
      .filter((i) => i.code === "no_users_assigned")
      .map((i) => i.stageIndex),
  );

  const typeLabels = getWorkflowTypeLabels(t);
  // เฉพาะค่าที่ไม่มีที่ไหนในหน้าบอกอยู่แล้ว — เวลารวม จำนวนผู้อนุมัติ และจำนวนขั้นอยู่ที่หัวราง
  // จำนวนกฎกับสินค้าอยู่บนแท็บ · ชนิดอยู่บนหัวหน้าตอนดู โผล่ที่นี่ตอนแก้ (หัวหน้าซ่อน badge ทั้งแถว)
  // และแก้ไม่ได้เพราะล็อกหลังสร้าง (role ของทุก stage ผูกกับชนิด)
  const facts: [string, string][] = [];
  if (!readOnly)
    facts.push([
      t("workflowType"),
      workflowType ? (typeLabels[workflowType] ?? workflowType) : "—",
    ]);
  if (workflowType === WORKFLOW_TYPE.PO)
    facts.push([
      t("inheritSignatureFromPr"),
      inheritSignatureFromPr ? tc("yes") : tc("no"),
    ]);
  const showChecks = checks.length > 0 || !readOnly;

  return (
    <div className="@container space-y-6">
      {facts.length > 0 && (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 @md:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0 space-y-1">
              <dt className="text-muted-foreground text-xs">{label}</dt>
              <dd className="text-foreground text-xs font-medium tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {showChecks && (
        <Section
          title={t("insightsChecks")}
          aside={
            checks.length > 0 && (
              <span className="text-muted-foreground text-xs">
                {[
                  validation.errorCount > 0 &&
                    t("issueCountError", { count: validation.errorCount }),
                  checks.length - validation.errorCount > 0 &&
                    t("issueCountWarning", {
                      count: checks.length - validation.errorCount,
                    }),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            )
          }
        >
          {checks.length === 0 ? (
            <p className="text-success-ink flex items-center gap-2 text-xs">
              <CircleCheck className="size-4 shrink-0" />
              {t("insightsNoProblems")}
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {checks.map((check) => (
                <CheckRow
                  key={check.key}
                  check={check}
                  targetLabel={t(TARGET_LABEL[check.target.tab])}
                  onNavigate={onNavigate}
                />
              ))}
            </ul>
          )}
        </Section>
      )}

      <Section title={t("insightsMatrix")} hint={t("insightsMatrixHint")}>
        <WfStageMatrix
          rows={insights.stageRows}
          users={users}
          noUsersStages={noUsersStages}
          onSelectStage={
            onNavigate
              ? (index) => onNavigate({ tab: "stages", stageIndex: index })
              : undefined
          }
        />
      </Section>
    </div>
  );
}

function Section({
  title,
  hint,
  aside,
  children,
}: {
  readonly title: string;
  readonly hint?: string;
  readonly aside?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-foreground text-sm font-semibold">{title}</h3>
          {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function CheckRow({
  check,
  targetLabel,
  onNavigate,
}: {
  readonly check: Check;
  readonly targetLabel: string;
  readonly onNavigate?: (target: InsightsTarget) => void;
}) {
  const Icon = check.severity === "error" ? CircleAlert : TriangleAlert;
  const content = (
    <>
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          check.severity === "error" ? "text-destructive" : "text-warning-ink",
        )}
      />
      <span className="text-foreground min-w-0 flex-1 text-xs">
        {check.message}
      </span>
      {onNavigate && (
        <span className="text-muted-foreground group-hover:text-foreground flex shrink-0 items-center gap-1 text-xs">
          {targetLabel}
          <ArrowRight className="size-3" />
        </span>
      )}
    </>
  );
  return (
    <li>
      {onNavigate ? (
        <button
          type="button"
          className="group hover:bg-muted/50 flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors"
          onClick={() => onNavigate(check.target)}
        >
          {content}
        </button>
      ) : (
        <div className="flex items-start gap-2.5 px-3 py-2.5">{content}</div>
      )}
    </li>
  );
}
