import { useTranslations } from "use-intl";
import DisplayTemplate from "@/components/display-template";
import EmptyComponent from "@/components/empty-component";
import { moduleList, type ModuleDto } from "@/constant/module-list";
import {
  useVisibleModules,
  type ModuleWithAccess,
} from "@/hooks/use-visible-modules";
import WfLandingCard from "./wf-landing-card";

const WORKFLOW_PATH = "/system-admin/workflow";

/** หมวดของการ์ด อ้างด้วยชื่อเมนูย่อย — เมนูที่ไม่อยู่ในหมวดไหนตกไปหมวด `other` ไม่หายเงียบ */
const GROUPS = [
  {
    key: "purchasing",
    names: [
      "workflowPurchaseRequest",
      "workflowPurchaseOrder",
      "workflowStoreRequisition",
    ],
  },
  {
    key: "payables",
    names: [
      "workflowApInvoice",
      "workflowApPayment",
      "workflowArInvoice",
      "workflowArReceipt",
    ],
  },
  {
    key: "ledger",
    names: [
      "workflowJournalVoucher",
      "workflowAssetRegister",
      "workflowAssetDisposal",
    ],
  },
] as const;

const GROUPED = new Set<string>(GROUPS.flatMap((g) => [...g.names]));

/** เมนูย่อยของ workflow ใน `module-list` — แหล่งเดียวกับเมนูซ้าย */
function workflowChildren(): ModuleDto[] {
  for (const mod of moduleList)
    for (const sub of mod.subModules ?? [])
      if (sub.path === WORKFLOW_PATH) return sub.subModules ?? [];
  return [];
}

const WORKFLOW_SUBS = workflowChildren();

/**
 * หน้า landing ของ Workflow — แผนที่ว่าเอกสารแต่ละชนิดผ่านใครบ้าง
 * สิทธิ์มาจาก `useVisibleModules` ตัวเดียวกับเมนูซ้าย: ถูกซ่อน = ไม่มีการ์ด ·
 * ล็อก/ไม่มีสิทธิ์ = การ์ดจาง กดแล้วบอกเหตุผล
 */
export default function WorkflowLanding() {
  const t = useTranslations("systemAdmin.workflow");
  const visible = useVisibleModules(WORKFLOW_SUBS);

  const groups: { key: string; items: ModuleWithAccess[] }[] = [
    ...GROUPS.map((g) => ({
      key: g.key,
      items: visible.filter((v) =>
        (g.names as readonly string[]).includes(v.name),
      ),
    })),
    { key: "other", items: visible.filter((v) => !GROUPED.has(v.name)) },
  ].filter((g) => g.items.length > 0);

  return (
    <DisplayTemplate title={t("title")} description={t("desc")}>
      {groups.length === 0 ? (
        <EmptyComponent />
      ) : (
        // multi-column เพราะหมวดสูงไม่เท่ากัน — ดู skill `carmen-blue-ui-design` landing.md
        // เพดาน = จำนวนหมวดเอกสาร: หมวดแจ้งเตือนเตี้ยจนต่อท้ายคอลัมน์อื่นได้ นับด้วยแล้วเหลือคอลัมน์ว่าง
        <div
          className="gap-x-5"
          style={{ columns: `20rem ${Math.min(groups.length, GROUPS.length)}` }}
        >
          {groups.map((g) => (
            <section
              key={g.key}
              aria-labelledby={`wf-group-${g.key}`}
              className="@container mb-5 break-inside-avoid"
            >
              <h2
                id={`wf-group-${g.key}`}
                className="mb-2 text-sm font-semibold tracking-tight"
              >
                {t(`landing.groups.${g.key}`)}
              </h2>
              <div className="grid gap-3 @xl:grid-cols-2">
                {g.items.map((item) => (
                  <WfLandingCard key={item.path} item={item} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </DisplayTemplate>
  );
}
