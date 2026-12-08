import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";
import { DocFormHeader } from "@/components/share/doc-form-header";
import { Loader2 } from "lucide-react";
import EmptyComponent from "@/components/empty-component";
import SearchInput from "@/components/search-input";
import { usePurchaseRequestTemplates } from "../use-purchase-request";
import { useCreatableWorkflows } from "@/hooks/use-workflow";
import { WORKFLOW_TYPE } from "@/types/workflows";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import TemplateCard from "./template-card";
import { QtyStep } from "./qty-step";
import { TemplateStepNav } from "./template-step-nav";
import type { PurchaseRequestTemplate } from "@/types/purchase-request";

const PR_LIST_PATH = "/procurement/purchase-request";
/** เพดานต่อครั้ง — ไม่ใช้ perpage=-1 (ดึงทั้งตารางพร้อมรายการทุกใบ) */
const TEMPLATE_PAGE_SIZE = 100;
const ALL_WORKFLOWS = "_all";

/**
 * เริ่มใบขอซื้อจากเทมเพลต — สองขั้นในหน้าเดียว: เลือกเทมเพลต → กรอกจำนวน
 *
 * เคยเป็น view ที่สองของ dialog สร้าง PR ซึ่งกดเลือกแล้วเด้งเข้าฟอร์มเต็มทันที
 * คนสั่งของประจำสัปดาห์ต้องมาไล่ลบแถวที่รอบนี้ไม่เอาทีละแถวในฟอร์ม ขั้นกรอก
 * จำนวนเลยมาอยู่ก่อน: ตั้ง 0 = ไม่เอารอบนี้ ใบที่ได้มีเฉพาะของที่สั่งจริง
 */
export function FromTemplateContent() {
  const t = useTranslations("procurement.purchaseRequest");
  const tc = useTranslations("common");
  const tfl = useTranslations("field");
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [workflowId, setWorkflowId] = useState(ALL_WORKFLOWS);
  const [selected, setSelected] = useState<PurchaseRequestTemplate | null>(
    null,
  );
  const { workflows: creatableWorkflows, isLoading: isLoadingWorkflows } =
    useCreatableWorkflows(WORKFLOW_TYPE.PR);
  // ใบที่มาจากเทมเพลตถูกล็อก workflow ตามเทมเพลต (pr-form) — เทมเพลตที่ผู้ใช้
  // เริ่ม workflow นั้นไม่ได้ กรอกไปก็ส่งไม่ได้ จึงโชว์เฉพาะของที่สร้างได้จริง
  // กรองที่ backend (ตาราง template มี workflow_id) ไม่ใช่กรองหน้าแรก 10 ใบฝั่ง FE —
  // ของเดิมไม่ส่ง perpage เทมเพลตเกิน 10 ใบจึงหายไปก่อนจะได้กรอง
  const creatableIds = creatableWorkflows.map((wf) => wf.id);
  const { data: templates, isLoading: isLoadingTemplates } =
    usePurchaseRequestTemplates(
      {
        perpage: TEMPLATE_PAGE_SIZE,
        // ใช้บ่อย = เพิ่งแก้ เรียงตรงกับหน้ารายการแม่แบบ
        sort: "updated_at:desc",
        filter: `workflow_id|string:${creatableIds.join(",")}`,
      },
      !isLoadingWorkflows && creatableIds.length > 0,
    );
  const isLoading = isLoadingWorkflows || isLoadingTemplates;

  const term = searchTerm.trim().toLowerCase();
  // กรองฝั่ง client จากชุดที่โหลดมาแล้ว (ได้ครบถึง 100 ใบ) — สลับ workflow ไม่ต้องยิงซ้ำ
  const filteredTemplates = (templates ?? []).filter(
    (template) =>
      (workflowId === ALL_WORKFLOWS || template.workflow?.id === workflowId) &&
      (!term ||
        template.name?.toLowerCase().includes(term) ||
        template.workflow?.name?.toLowerCase().includes(term)),
  );
  // สร้างได้ workflow เดียว = ทุกใบเป็น workflow นั้นอยู่แล้ว ตัวกรองไม่มีอะไรให้เลือก
  const showWorkflowFilter = creatableWorkflows.length > 1;

  const hasTemplates = !isLoading && !!templates && templates.length > 0;

  if (selected) {
    return (
      <QtyStep
        // เปลี่ยนเทมเพลตแล้วจำนวนที่กรอกค้างต้องไม่ตามมาด้วย
        key={selected.id}
        template={selected}
        onBack={() => setSelected(null)}
        // ไม่ยิง API ที่นี่ — ส่งเทมเพลตที่กรองแล้ว (เหลือเฉพาะแถวที่ขอจริง พร้อม
        // จำนวนที่กรอก) ไปเป็น state ของหน้า /new ฟอร์มเต็มรับไปเติมเองด้วยทางเดิม
        // ทุกประการ ใบจริงเกิดตอนกด Save ในฟอร์ม ผู้ใช้ยังได้ตรวจราคา/วันส่งก่อน
        onContinue={(items) =>
          navigate(`${PR_LIST_PATH}/new`, {
            state: {
              template: {
                ...selected,
                purchase_request_template_detail: items,
              },
            },
          })
        }
      />
    );
  }

  return (
    <div className="flex w-full flex-col gap-4 p-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <DocFormHeader
        flush
        title={t("selectTemplate")}
        subtitle={t("selectTemplateDesc")}
        onBack={() => navigate(PR_LIST_PATH)}
      />

      <TemplateStepNav step={1} onBack={() => navigate(PR_LIST_PATH)} />

      <div className="space-y-4">
        {hasTemplates && (
          <div className="flex flex-wrap items-center gap-2">
            {/* ห่อเอง — ในแถว flex ตัว container ของ SearchInput หดตามเนื้อหา ไม่ยืดถึง max-w */}
            <div className="w-full max-w-96">
              <SearchInput
                defaultValue={searchTerm}
                onSearch={setSearchTerm}
                onInputChange={setSearchTerm}
                containerClassName="w-full"
              />
            </div>
            {showWorkflowFilter && (
              <Select value={workflowId} onValueChange={setWorkflowId}>
                <SelectTrigger
                  aria-label={tfl("workflow")}
                  className="w-full sm:w-56"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_WORKFLOWS}>
                    {tfl("workflow")}: {tc("all")}
                  </SelectItem>
                  {creatableWorkflows.map((wf) => (
                    <SelectItem key={wf.id} value={wf.id}>
                      {wf.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        )}
        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="text-muted-foreground size-6 animate-spin" />
          </div>
        )}

        {hasTemplates && filteredTemplates.length > 0 && (
          // จำนวนคอลัมน์ตามความกว้างกล่องจริง (sidebar พับ/กางได้) ไม่ใช่ breakpoint ของจอ —
          // การ์ดกว้างอย่างน้อย 24rem — 20rem ตัดชื่อสินค้าในตัวอย่างกลางคำ
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(24rem,100%),1fr))] gap-3">
            {filteredTemplates.map((template) => (
              <TemplateCard
                key={template.id}
                template={template}
                onSelect={() => setSelected(template)}
              />
            ))}
          </div>
        )}

        {hasTemplates && filteredTemplates.length === 0 && (
          <div className="py-12">
            <EmptyComponent
              title={t("noTemplateResults")}
              description={t("tryDifferentSearch")}
            />
          </div>
        )}

        {!isLoading && !hasTemplates && (
          <div className="py-12">
            <EmptyComponent
              title={t("noTemplates")}
              description={t("noTemplatesDesc")}
            />
          </div>
        )}
      </div>
    </div>
  );
}
