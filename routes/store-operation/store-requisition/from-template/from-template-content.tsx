import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";
import { Loader2 } from "lucide-react";
import { DocFormHeader } from "@/components/share/doc-form-header";
import { FormPageShell } from "@/components/share/form-page-shell";
import EmptyComponent from "@/components/empty-component";
import SearchInput from "@/components/search-input";
import { ErrorState } from "@/components/ui/error-state";
import { ACTIVE_ONLY_FILTER } from "@/hooks/use-lookup-pagination";
import {
  useSrTemplateById,
  useSrTemplates,
} from "../../shared/use-sr-template";
import TemplateCard from "./template-card";
import { QtyStep } from "./qty-step";
import { srNewFromTemplatePath } from "../sr-form-helpers";
import type { StoreRequisitionTemplate } from "@/types/store-requisition";

const SR_LIST_PATH = "/store-operation/store-requisition";

/** แม่แบบที่เลือกได้ในหน้านี้ — แม่แบบที่ปิดใช้งานไม่ควรถูกหยิบไปเปิดใบ */
const PICKER_PARAMS = { page: 1, perpage: 100, filter: ACTIVE_ONLY_FILTER };

/**
 * เริ่มใบเบิกจากแม่แบบ — สองขั้นในหน้าเดียว: เลือกแม่แบบ → กรอกจำนวน (ทรงเดียวกับ PR)
 *
 * ขั้นกรอกจำนวนอยู่ก่อนฟอร์ม: ตั้ง 0 = ไม่เอารอบนี้ ใบที่ได้มีเฉพาะของที่เบิกจริง แล้วส่งต่อไป
 * `/new?template_id=` พร้อมแม่แบบที่กรองแล้วทาง state ของ router — URL ยังพาแม่แบบไปด้วย
 * ลิงก์ตรง (dashboard) ที่ไม่มี state จึงดึงแม่แบบเต็มเองได้
 */
export function FromTemplateContent() {
  const t = useTranslations("storeOperation.storeRequisition");
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data, isLoading } = useSrTemplates(PICKER_PARAMS);
  // list อาจไม่แนบบรรทัดมา — ขั้นกรอกจำนวนอ่านแม่แบบเต็มจากเส้นรายตัวเสมอ
  const selected = useSrTemplateById(selectedId ?? undefined);

  const templates = (data?.data ?? []).filter((tpl) => tpl.is_active);
  const term = searchTerm.trim().toLowerCase();
  const filteredTemplates = !term
    ? templates
    : templates.filter((tpl) =>
        [
          tpl.name,
          tpl.workflow_name,
          tpl.from_location_name,
          tpl.to_location_name,
        ].some((v) => v?.toLowerCase().includes(term)),
      );

  const hasTemplates = !isLoading && templates.length > 0;

  if (selectedId) {
    if (selected.error) {
      return (
        <ErrorState
          error={selected.error}
          notFoundMessage={t("templateNotFound")}
          onRetry={() => selected.refetch()}
        />
      );
    }
    if (!selected.data) {
      return (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="text-muted-foreground size-6 animate-spin" />
        </div>
      );
    }
    const template: StoreRequisitionTemplate = selected.data;
    return (
      <QtyStep
        key={template.id}
        template={template}
        onBack={() => setSelectedId(null)}
        // ไม่ยิง API ที่นี่ — ใบจริงเกิดตอนกด Save ในฟอร์ม ผู้ใช้ยังได้ตรวจก่อน
        onContinue={(items) =>
          navigate(srNewFromTemplatePath(template.id), {
            state: {
              template: {
                ...template,
                store_requisition_template_detail: items,
              },
            },
          })
        }
      />
    );
  }

  return (
    <FormPageShell
      width="wide"
      header={
        <DocFormHeader
          flush
          title={t("selectTemplate")}
          subtitle={t("selectTemplateDesc")}
          onBack={() => navigate(SR_LIST_PATH)}
        />
      }
    >
      <div className="space-y-4">
        {hasTemplates && (
          <SearchInput
            defaultValue={searchTerm}
            onSearch={setSearchTerm}
            onInputChange={setSearchTerm}
            containerClassName="w-full sm:w-96"
          />
        )}
        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="text-muted-foreground size-6 animate-spin" />
          </div>
        )}

        {hasTemplates && filteredTemplates.length > 0 && (
          // คอลัมน์ตามความกว้างกล่อง (ไม่ใช่จอ) — sidebar พับ/กางได้
          <div className="@container">
            <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @6xl:grid-cols-3 @min-[96rem]:grid-cols-4">
              {filteredTemplates.map((template) => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  onSelect={(tpl) => setSelectedId(tpl.id)}
                />
              ))}
            </div>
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
    </FormPageShell>
  );
}
