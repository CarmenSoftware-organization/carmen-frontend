import { useLocation, useSearchParams } from "react-router";
import { useTranslations } from "use-intl";
import { StoreRequisitionForm } from "./sr-form";
import { useStoreRequisitionById } from "./use-sr";
import { useSrTemplateById } from "../shared/use-sr-template";
import { CreateWorkflowGate } from "@/components/share/create-workflow-gate";
import { DocPageSkeleton } from "@/components/loader/doc-page-skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { WORKFLOW_TYPE } from "@/types/workflows";
import type { StoreRequisitionTemplate } from "@/types/store-requisition";

export function Component() {
  const t = useTranslations("storeOperation.storeRequisition");
  const [searchParams] = useSearchParams();
  // ?duplicate_id= — สร้างสำเนาจากใบเดิม (ปุ่ม Duplicate ในหน้า detail)
  const duplicateId = searchParams.get("duplicate_id");
  // ?template_id= — เปิดใบจากแม่แบบ (หน้าเลือกแม่แบบ / widget "แม่แบบใบเบิกของฉัน" บน
  // dashboard) ลิงก์ตรงต้องใช้ได้ จึงพา id มาทาง URL ไม่ใช่ state อย่างเดียวแบบ PR
  const templateId = searchParams.get("template_id");
  // หน้าเลือกแม่แบบส่งแม่แบบที่กรองจำนวนแล้วมาทาง state — ใช้เฉพาะเมื่อ id ตรงกับ URL
  // ไม่มี state (ลิงก์ตรง) = ดึงแม่แบบเต็มเอง ได้จำนวนตามที่แม่แบบเก็บไว้
  const stateTemplate = useLocation().state?.template as
    StoreRequisitionTemplate | undefined;
  const pickedTemplate =
    templateId && stateTemplate?.id === templateId ? stateTemplate : undefined;

  const { data: duplicateFrom, isError: duplicateError } =
    useStoreRequisitionById(duplicateId ?? undefined);
  const {
    data: fetchedTemplate,
    error: templateError,
    refetch: refetchTemplate,
  } = useSrTemplateById(templateId && !pickedTemplate ? templateId : undefined);
  const fromTemplate = pickedTemplate ?? fetchedTemplate;

  // แม่แบบหาไม่เจอ (ถูกลบ / ลิงก์เก่าจาก dashboard) — บอกตรง ๆ ไม่ใช่ตกไปฟอร์มเปล่า
  // ที่ผู้ใช้จะนึกว่าแม่แบบว่าง
  if (templateId && !fromTemplate && templateError) {
    return (
      <ErrorState
        error={templateError}
        notFoundMessage={t("templateNotFound")}
        onRetry={() => refetchTemplate()}
        backTo="/store-operation/store-requisition"
      />
    );
  }

  // ต้องรอ "ข้อมูลมาแล้ว" ไม่ใช่ isLoading — ช่วง query ยัง disabled (รอ buCode)
  // isLoading เป็น false ฟอร์มจะ mount เปล่าแล้ว defaultValues โดนแช่ (บทเรียนจาก PR)
  const waitingDuplicate = !!duplicateId && !duplicateFrom && !duplicateError;
  const waitingTemplate = !!templateId && !fromTemplate;

  return (
    <CreateWorkflowGate
      workflowType={WORKFLOW_TYPE.SR}
      description={t("noCreatableWorkflow")}
    >
      {waitingDuplicate || waitingTemplate ? (
        <DocPageSkeleton fields={[1, 1, 1, 1, 2]} />
      ) : (
        <StoreRequisitionForm
          // แม่แบบ/ต้นฉบับคนละตัว = ฟอร์มคนละใบ (useForm อ่าน defaultValues ครั้งเดียว)
          key={fromTemplate?.id ?? duplicateId ?? "new"}
          duplicateFrom={duplicateFrom}
          fromTemplate={duplicateFrom ? undefined : fromTemplate}
        />
      )}
    </CreateWorkflowGate>
  );
}
