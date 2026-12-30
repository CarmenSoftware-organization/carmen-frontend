import { useState, type ReactNode } from "react";
import { useListReturn } from "@/hooks/use-list-return";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import { Copy, FileText, History, Lock } from "lucide-react";
import { useNavigate } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { WarningDialog } from "@/components/ui/warning-dialog";
import { FormToolbar, ToolbarLabel } from "@/components/share/form-toolbar";
import { DOC_HEADER_CARD } from "@/components/loader/doc-page-skeleton";
import { openActivity } from "@/components/share/activity-sheet-host";
import { dispatchPermissionDenied } from "@/components/permission-denied-dialog";
import { useCan } from "@/hooks/use-can";
import { buildPermissionKey, isKnownPermission } from "@/constant/permissions";
import {
  WORKFLOW_PERMISSION_PREFIX,
  workflowDetailPath,
  workflowListPath,
} from "./wf-list-path";
import { useDeleteWorkflow } from "./use-wf-mutations";
import { useWorkflowEditAvailability } from "./use-wf-availability";
import { useWfRowMutations } from "./use-wf-row-mutations";
import type { Workflow } from "@/types/workflows";
import { getWorkflowTypeLabels } from "@/constant/workflow";

interface WfHeaderProps {
  readonly workflow: Workflow;
  readonly isEditing: boolean;
  readonly isPending: boolean;
  readonly onEdit: () => void;
  readonly onCancel: () => void;
  readonly formId: string;
  /** ช่องข้อมูลหลักตอนแก้ (`WfGeneral`) — อยู่ใต้ชื่อในการ์ดหัวเดียวกัน */
  readonly ribbon?: ReactNode;
}

export function WfHeader({
  workflow,
  isEditing,
  isPending,
  onEdit,
  onCancel,
  formId,
  ribbon,
}: WfHeaderProps) {
  const { toList, returnState } = useListReturn(
    workflowListPath(workflow.workflow_type),
  );
  const navigate = useNavigate();
  const deleteWorkflow = useDeleteWorkflow();
  const { pendingId, duplicate } = useWfRowMutations();
  const isDuplicating = pendingId === workflow.id;
  const { can, isAdmin, canWrite } = useCan();
  const [showDelete, setShowDelete] = useState(false);
  const [showBlocked, setShowBlocked] = useState(false);
  const t = useTranslations("systemAdmin.workflow");
  const tc = useTranslations("common");
  const tw = useTranslations("systemAdmin.workflow.documents");
  const tt = useTranslations("toast");
  const tl = useTranslations("license");
  const tActivity = useTranslations("activity");

  const typeLabels = getWorkflowTypeLabels(t);
  const { data: availability } = useWorkflowEditAvailability(workflow.id);

  // จำนวนเอกสารแยกตามสถานะ — in_progress คือตัวที่ทำให้แก้โครงสร้าง workflow ไม่ได้ จึงเป็นชิปเตือน
  // พร้อมกุญแจ ผู้ใช้จะได้รู้ตั้งแต่ก่อนกด Edit ว่าติดอะไรและติดอยู่เท่าไร ส่วนถังที่เป็น 0 ไม่ต้องโชว์
  // (workflow ใหม่ที่ยังไม่มีเอกสารเลย บรรทัดนี้หายไปทั้งบรรทัด)
  const docCounts = availability?.documents;
  const quietCounts = docCounts
    ? [
        { key: "draft", label: tw("draft"), count: docCounts.draft },
        { key: "done", label: tw("done"), count: docCounts.done },
      ].filter((c) => c.count > 0)
    : [];
  const hasInProgress = (docCounts?.in_progress ?? 0) > 0;
  const docBadges =
    docCounts && (hasInProgress || quietCounts.length > 0) ? (
      // กลุ่มเดียว ไม่ใช่ลูกแยกชิ้นของแถว badge: หัวแคบกว่า 576px (มือถือ) ทั้งกลุ่มลงบรรทัดของตัวเอง
      // (basis-full) และต้องจบในบรรทัดเดียว — เดิมแต่ละชิ้นห่อเอง "Done: 18" จึงตกไปอยู่บรรทัดที่สาม
      // คนเดียว ที่ว่างไม่พอสำหรับคำว่า DOCUMENTS (หัว 272px ที่จอ 360) จึงเหลือเป็นไอคอนเอกสาร
      // คำยังอยู่ให้ screen reader และตัวเลขรองลดเป็น text-xs · ตัดสินจากความกว้างของหัวเอง
      // (@container/doc-header ใน DocFormHeader) เหมือนป้ายปุ่มใน FormToolbar
      // flex-wrap เป็นทางหนีทุกขนาด: กลุ่มที่ห่อไม่ได้กว้าง ~340px ล้นกล่องชื่อไปทับปุ่มที่ tablet
      // (หัว 632px เหลือที่ข้างปุ่ม ~290px) และจำนวนหลักพันทุกถังยาวเกินหัวที่จอ 360 — ให้ถังท้ายลง
      // บรรทัดใหม่แทนการล้น
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 @max-xl/doc-header:basis-full @max-xl/doc-header:gap-x-1.5">
        <Separator
          orientation="vertical"
          className="mx-0.5 h-3.5 @max-xl/doc-header:hidden"
        />
        <FileText
          className="text-muted-foreground hidden size-3.5 shrink-0 @max-xl/doc-header:block"
          aria-hidden="true"
        />
        {/* ป้ายกลุ่ม — ไม่มีมันตัวเลขชุดนี้ดูเหมือนสถิติของ workflow เอง ไม่ใช่จำนวนเอกสารที่ใช้มันอยู่ */}
        <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase @max-xl/doc-header:sr-only">
          {tw("label")}
        </span>
        {hasInProgress && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge
                variant="warning-light"
                size="sm"
                className="gap-1 whitespace-nowrap tabular-nums"
              >
                <Lock className="size-3" aria-hidden="true" />
                {/* หัวแคบ (มือถือ) ใช้ป้ายสั้น: "กำลังดำเนินการ" ภาษาไทยยาวกว่า "In progress" ~25px พอจำนวน
                    เอกสารขึ้นหลักร้อย ถังท้ายก็ตกไปอยู่บรรทัดที่สามคนเดียวที่จอ 360
                    ห่อป้าย + ตัวเลขเป็นชิ้นเดียว — badge เป็น flex มี gap ถ้าปล่อยเป็นลูกแยกจะได้ "ป้าย : 2" */}
                <span>
                  <span className="@max-xl/doc-header:hidden">
                    {tw("inProgress")}
                  </span>
                  <span className="hidden @max-xl/doc-header:inline">
                    {tw("inProgressShort")}
                  </span>
                  : {docCounts.in_progress}
                </span>
              </Badge>
            </TooltipTrigger>
            <TooltipContent className="max-w-64">
              {tw("inProgressBlocksEdit")}
            </TooltipContent>
          </Tooltip>
        )}
        {quietCounts.map((c) => (
          <span
            key={c.key}
            className="text-muted-foreground text-xs whitespace-nowrap tabular-nums @max-xl/doc-header:text-xs"
          >
            {c.label}: {c.count}
          </span>
        ))}
      </div>
    ) : null;

  // status + type-label (คั่นด้วย separator) แสดงข้าง title
  // โหมดแก้: สถานะเป็นสวิตช์ใน ribbon และจำนวนเอกสารอยู่ในแถบเตือนล็อกแล้ว เหลือแค่ชนิด
  const typeLabel = (
    <span className="text-muted-foreground text-xs whitespace-nowrap">
      {typeLabels[workflow.workflow_type] ?? workflow.workflow_type}
    </span>
  );
  const badges = isEditing ? (
    typeLabel
  ) : (
    <>
      <StatusBadge active={workflow.is_active} />
      {/* หัวแคบ (มือถือ): ตัดเส้นคั่นและลดชนิดเป็น text-xs — ชื่อ + สถานะ + ชนิดต้องอยู่บรรทัดเดียวกัน
          ที่จอ 360 (หัว 272px) ไม่งั้นชนิดตกไปอยู่บรรทัดของตัวเองแล้วหัวสูงขึ้นอีกหนึ่งบรรทัด */}
      <Separator
        orientation="vertical"
        className="mx-0.5 h-3.5 @max-xl/doc-header:hidden"
      />
      {typeLabel}
      {docBadges}
    </>
  );

  const subtitle =
    workflow.description && !isEditing ? (
      <span className="line-clamp-2">{workflow.description}</span>
    ) : undefined;

  // เข้าโหมดแก้ได้เสมอแล้ว: เอกสารที่เดินอยู่ล็อกแค่รายการ stage กับเส้นทางระหว่าง stage ส่วนชื่อ
  // ผู้อนุมัติ และรายการสินค้าบันทึกได้ตลอด การปิดทั้งปุ่มจึงกันคนออกจากงานที่ทำได้จริง — ตัวที่ยังปิด
  // อยู่คือส่วน stage ข้างในฟอร์ม ซึ่งปิดตรงจุดที่มันถูกล็อกจริง
  // ส่วนการลบยังทำไม่ได้ เพราะทำให้รายการ stage หายไปทั้งอัน เอกสารที่ค้างจะไม่มีอะไรให้เดินต่อ
  // ถ้ายังไม่รู้คำตอบ (query ยังโหลด หรือโหลดไม่สำเร็จ) ให้ผ่านไปก่อน แล้วไปตกที่การ์ดฝั่ง backend
  // แทนที่จะล็อกปุ่มเพราะอ่านสถานะไม่ได้
  const blockedFromDelete = availability?.can_delete === false;
  const handleDelete = () => {
    if (blockedFromDelete) {
      setShowBlocked(true);
      return;
    }
    setShowDelete(true);
  };

  // ทำสำเนา = สร้างรายการใหม่ จึงผูกสิทธิ์ create ทางเดียวกับปุ่มใน FormToolbar:
  // license หมดปิดปุ่มจริง ส่วนไม่มีสิทธิ์ยังกดได้แล้วเด้ง dialog ขอสิทธิ์
  const createKey = buildPermissionKey(WORKFLOW_PERMISSION_PREFIX, "create");
  const createPermission = isKnownPermission(createKey) ? createKey : undefined;
  const createDenied = !!createPermission && !isAdmin && !can(createPermission);
  const handleDuplicate = () => {
    if (createDenied) {
      dispatchPermissionDenied(createPermission);
      return;
    }
    void duplicate(workflow, (id) =>
      navigate(workflowDetailPath(workflow.workflow_type, id), returnState),
    );
  };

  return (
    <div className={DOC_HEADER_CARD}>
      <FormToolbar
        inlineBack
        permissionPrefix={WORKFLOW_PERMISSION_PREFIX}
        mode={isEditing ? "edit" : "view"}
        formId={formId}
        isPending={isPending}
        title={workflow.name}
        ribbon={ribbon}
        subtitle={subtitle}
        badges={badges}
        // หัวแคบกว่า 768px + มีป้ายจำนวนเอกสาร: กล่องชื่อกินทั้งบรรทัด ปุ่มลงบรรทัดถัดไป — ไม่งั้นที่หัว
        // 400–690px (มือถือแนวนอน, tablet) ป้ายถูกบีบอยู่ข้างปุ่มแล้วห่อเป็นสี่บรรทัด · ต้องการจริง ~690px
        // (กลุ่มป้าย ~340 + ปุ่มมีป้าย ~340) เผื่อป้ายภาษาไทยที่ยาวกว่าจึงตัดที่ 768
        titleClassName={
          docBadges && !isEditing ? "@max-3xl/doc-header:basis-full" : undefined
        }
        onBack={() => toList()}
        onCancel={onCancel}
        onEdit={onEdit}
        onDelete={handleDelete}
        deleteIsPending={deleteWorkflow.isPending}
      >
        {!isEditing && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={canWrite ? handleDuplicate : undefined}
            disabled={!canWrite || (!createDenied && isDuplicating)}
            title={!canWrite ? tl("writeDisabledTitle") : undefined}
            aria-disabled={canWrite && createDenied ? true : undefined}
            className={canWrite && createDenied ? "opacity-50" : undefined}
          >
            <Copy />
            <ToolbarLabel>{t("duplicate")}</ToolbarLabel>
          </Button>
        )}
        {/* วาด Activity เองแทน prop activity ของ FormToolbar (ซึ่งต่อ children ไว้หลัง Activity)
            เพื่อให้ปุ่มประวัติอยู่ท้ายสุด ถัดจากทำสำเนา */}
        <Button
          title={tActivity("title")}
          type="button"
          variant="outline"
          size="sm"
          onClick={() => openActivity(workflow.id, workflow.name)}
        >
          <History />
          <ToolbarLabel>{tActivity("title")}</ToolbarLabel>
        </Button>
      </FormToolbar>

      <WarningDialog
        open={showBlocked}
        title={tw("blockedTitle")}
        description={tw("blockedDescription", {
          count: docCounts?.in_progress ?? 0,
        })}
        confirmLabel={tc("close")}
        onConfirm={() => setShowBlocked(false)}
      />

      <DeleteDialog
        open={showDelete}
        onOpenChange={(open) =>
          !open && !deleteWorkflow.isPending && setShowDelete(false)
        }
        title={t("deleteTitle")}
        description={t("deleteConfirm", { name: workflow.name })}
        isPending={deleteWorkflow.isPending}
        onConfirm={() => {
          deleteWorkflow.mutate(workflow.id, {
            onSuccess: () => {
              setShowDelete(false);
              toast.success(tt("deleteSuccess", { entity: t("entity") }));
              toList();
            },
          });
        }}
      />
    </div>
  );
}
