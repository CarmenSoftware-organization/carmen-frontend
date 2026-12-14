import type { ReactNode } from "react";
import { DOC_HEADER_CARD } from "@/components/loader/doc-page-skeleton";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { Building2, Lock, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PersonAvatar } from "@/components/share/person-avatar";
import { Button } from "@/components/ui/button";
import { DocActions } from "@/components/share/doc-actions";
import { WorkflowTrack } from "@/components/share/workflow-track";
import { WorkflowStepButton } from "@/components/share/workflow-step-button";
import { usePurchaseOrderComments } from "../shared/use-purchase-order";
import { PO_STATUS, type PurchaseOrder } from "@/types/purchase-order";
import { StatusChip } from "@/components/ui/status-chip";
import { StatusIconLabel } from "@/components/ui/status-icon-label";
import { PO_STATUS_CONFIG, PO_TYPE_CONFIG } from "@/constant/purchase-order";
import type { FormMode } from "@/types/form";
import { FormToolbar, ToolbarLabel } from "@/components/share/form-toolbar";
import { PoSendEmailDialog } from "./po-send-email-dialog";
import { usePoMarkSent } from "./use-po-mark-sent";
import { useCan } from "@/hooks/use-can";
import { PERMISSIONS } from "@/constant/permissions";
import {
  DocAuditButton,
  DocAuditLine,
} from "@/components/share/doc-audit-line";

const SEND_EMAIL_STATUSES: readonly PO_STATUS[] = [
  PO_STATUS.APPROVED,
  PO_STATUS.SENT_OR_PRINT,
  PO_STATUS.PARTIAL,
  PO_STATUS.CLOSED,
  PO_STATUS.COMPLETED,
];

interface PoHeaderProps {
  readonly purchaseOrder?: PurchaseOrder;
  readonly mode: FormMode;
  readonly canEdit: boolean;
  readonly canClose: boolean;
  readonly terminalStatus: boolean;
  readonly isPending: boolean;
  readonly deletePoIsPending: boolean;
  readonly departmentName: string;
  readonly buyerName: string;
  readonly buyerAvatar?: string | null;
  readonly onBack: () => void;
  readonly onCancel: () => void;
  readonly onEnterEdit: () => void;
  readonly onShowClose: () => void;
  readonly onShowComment: () => void;
  readonly onShowDelete: () => void;
  readonly hasHistory?: boolean;
  readonly onShowHistory?: () => void;
  /** ช่องข้อมูลหัวใบ — อยู่ในการ์ดเดียวกับหัวเอกสาร (ส่งต่อ FormToolbar.ribbon) */
  readonly ribbon?: ReactNode;
}

export function PoHeader({
  purchaseOrder,
  mode,
  canEdit,
  canClose,
  terminalStatus,
  isPending,
  deletePoIsPending,
  departmentName,
  buyerName,
  buyerAvatar,
  onBack,
  onCancel,
  onEnterEdit,
  onShowClose,
  onShowComment,
  onShowDelete,
  hasHistory,
  onShowHistory,
  ribbon,
}: PoHeaderProps) {
  const t = useTranslations("procurement.purchaseOrder");
  const tc = useTranslations("common");
  const tf = useTranslations("form");
  const { total: commentCount } = usePurchaseOrderComments(purchaseOrder?.id);
  const [showSendEmail, setShowSendEmail] = useState(false);
  const [showMarkSent, setShowMarkSent] = useState(false);
  const markSent = usePoMarkSent(purchaseOrder?.id ?? "");

  const isView = mode === "view";
  // ไม่ผูกกับโหมด view/edit — สถานะ partial ยังแก้ไขได้ (ไม่ใช่ terminalStatus) แต่
  // ต้องส่งอีเมลได้เหมือนกัน เอกสารที่ส่งจริงมาจาก DB ที่ persist แล้วเสมอ ไม่ใช่
  // ฟอร์มที่ยังไม่ได้บันทึก · ผูกสิทธิ์ procurement.purchase_order.send ด้วย เพราะการส่ง
  // อีเมลใบ approved เปลี่ยนสถานะเป็น sent_or_print (ด่านจริงคือ @Permission ฝั่ง gateway)
  const { can } = useCan();
  const canSend = can(PERMISSIONS.procurement.purchase_order.send);
  const canSendEmail =
    canSend &&
    !!purchaseOrder &&
    SEND_EMAIL_STATUSES.includes(purchaseOrder.po_status);
  // ใบที่ถึงผู้ขายโดยไม่ผ่านอีเมล (พิมพ์ยื่น · แฟกซ์ · โทรศัพท์) — backend รับเฉพาะ approved
  const canMarkSent =
    canSend && purchaseOrder?.po_status === PO_STATUS.APPROVED;
  const poStatusConfig = purchaseOrder
    ? PO_STATUS_CONFIG[purchaseOrder.po_status]
    : null;
  const poTypeConfig = purchaseOrder
    ? PO_TYPE_CONFIG[purchaseOrder.po_type]
    : null;

  // แยกเป็นคนละกลุ่มกับเลขที่ใบด้วยเส้นคั่น + ระยะห่าง — เลขที่ใบคือตัวตนของ
  // เอกสาร ส่วนสถานะ/ประเภท/รุ่นคือ "ตอนนี้มันอยู่ตรงไหน" คนละคำถามกัน
  const badges = (
    // หัวแคบ (มือถือ) กลุ่มนี้มักตกไปบรรทัดใต้เลขที่ใบ เส้นคั่นจะค้างหัวบรรทัด จึงเอาออก
    <div className="border-border/60 ms-1 flex items-center gap-2 border-s ps-3 @max-md/doc-header:ms-0 @max-md/doc-header:border-s-0 @max-md/doc-header:ps-0">
      {poStatusConfig && purchaseOrder && (
        <StatusChip
          status={purchaseOrder.po_status}
          label={poStatusConfig.label}
          // เบากว่าในตาราง: ตัวเอกของแถบนี้คือเลขที่ใบ สถานะเป็นข้อมูลประกอบ
          // เหลือสีไว้ที่ไอคอนจุดเดียวซึ่งเป็นสัญญาณที่ต้องเห็นจริง ๆ
        />
      )}
      {poTypeConfig && purchaseOrder && (
        <StatusIconLabel
          status={purchaseOrder.po_type}
          label={poTypeConfig.label}
          className="text-muted-foreground text-micro [&>svg]:size-3"
        />
      )}
      {/* รุ่นเอกสาร (doc_version) อยู่ในตาราง audit ของ ribbon ไม่ใช่แถวนี้ */}
    </div>
  );

  /**
   * ผู้ซื้อ + แผนก อยู่ใต้เลขที่ใบเป็นข้อความ ไม่ใช่ช่องกรอกที่จางทั้งแถว (ทรง
   * เดียวกับใบลดหนี้และใบรับสินค้า) — สองค่านี้อ่านอย่างเดียว ไม่เข้า payload
   * การทำเป็นช่อง disabled กินพื้นที่เท่าช่องที่กรอกได้จริงและชวนให้เข้าใจผิด
   *
   * วันที่ย้ายไปเป็นช่องกรอกในฟอร์มแล้ว (ก่อนวันที่ส่งของ) จึงไม่โชว์ซ้ำที่นี่
   */
  const docMeta =
    buyerName || departmentName ? (
      <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
        {buyerName && (
          <span className="flex items-center gap-1">
            <PersonAvatar
              fallback="icon"
              avatarUrl={buyerAvatar}
              className="size-3 shrink-0"
              fallbackClassName="bg-transparent text-inherit"
              iconClassName="size-full"
            />
            {buyerName}
          </span>
        )}
        {departmentName && (
          <span className="flex items-center gap-1">
            <Building2 className="size-3 shrink-0" aria-hidden="true" />
            {departmentName}
          </span>
        )}
        {isView && (
          <DocAuditButton
            audit={purchaseOrder?.audit}
            docVersion={purchaseOrder?.doc_version}
            className="-my-1 sm:hidden"
          />
        )}
      </span>
    ) : null;

  const workflowStepEl = purchaseOrder?.workflow_current_stage ? (
    <WorkflowTrack
      previousStage={purchaseOrder.workflow_previous_stage ?? undefined}
      currentStage={purchaseOrder.workflow_current_stage}
      nextStage={
        purchaseOrder.po_status === "completed"
          ? undefined
          : (purchaseOrder.workflow_next_stage ?? undefined)
      }
    />
  ) : undefined;

  const workflowStep = workflowStepEl ? (
    <WorkflowStepButton onShowHistory={hasHistory ? onShowHistory : undefined}>
      {workflowStepEl}
    </WorkflowStepButton>
  ) : undefined;

  return (
    <>
      <div className={DOC_HEADER_CARD}>
        <FormToolbar
          inlineBack
          ribbon={
            ribbon ? (
              <div className="ml-4 flex min-w-0 flex-1 flex-wrap items-end gap-x-5 gap-y-3">
                <div className="min-w-0 flex-1 basis-[min(100%,64rem)]">
                  {ribbon}
                </div>
                {/* ผู้สร้าง/ผู้แก้ล่าสุด ชิดขวาล่างของแถบ เฉพาะโหมดดู · basis 64rem กัน grid ฟิลด์ไว้ 4 คอลัมน์ ที่ไม่พอตารางตกบรรทัดใหม่แทนบีบ grid · มือถือเหลือไอคอนในบรรทัดเมตา */}
                {isView && (
                  <DocAuditLine
                    audit={purchaseOrder?.audit}
                    docVersion={purchaseOrder?.doc_version}
                    className="ms-auto hidden sm:table"
                  />
                )}
              </div>
            ) : undefined
          }
          mode={mode}
          formId="po-form"
          isPending={isPending}
          title={purchaseOrder?.po_no ?? t("entity")}
          subtitle={
            docMeta || workflowStep ? (
              <span className="flex flex-col gap-1">
                {docMeta}
                {workflowStep}
              </span>
            ) : undefined
          }
          badges={badges}
          onBack={onBack}
          onCancel={onCancel}
          onEdit={purchaseOrder && canEdit ? onEnterEdit : undefined}
          // view + edit เหมือนเดิม — PO ลบได้ทั้งสองโหมดตราบที่ยังไม่ถึงสถานะปลายทาง
          onDelete={
            purchaseOrder && canEdit && !terminalStatus
              ? onShowDelete
              : undefined
          }
          deleteIsPending={deletePoIsPending}
          // เดิมป้าย Save ทุกโหมด — ไม่ให้โหมด add กลายเป็น "Create"
          submitLabel={tc("save")}
          pendingLabel={tf("saving")}
        >
          {/* Close/Send email ต่อท้าย Delete (เดิม Close อยู่หน้าสุด — spec §3 ยอมรับ)
            comment / activity / print อยู่ใน DocActions — ไม่ส่ง activity ให้ toolbar ซ้ำ */}
          {purchaseOrder && (
            <>
              {canClose &&
                (purchaseOrder.po_status === PO_STATUS.APPROVED ||
                  purchaseOrder.po_status === PO_STATUS.SENT_OR_PRINT) && (
                  <Button
                    title={tc("close")}
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={onShowClose}
                  >
                    <Lock aria-hidden="true" />
                    <ToolbarLabel>{tc("close")}</ToolbarLabel>
                  </Button>
                )}
              {canSendEmail && (
                <Button
                  title={t("sendEmail.button")}
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setShowSendEmail(true)}
                >
                  <Mail aria-hidden="true" />
                  <ToolbarLabel>{t("sendEmail.button")}</ToolbarLabel>
                </Button>
              )}
              {canMarkSent && (
                <Button
                  title={t("markSent.button")}
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending || markSent.isPending}
                  onClick={() => setShowMarkSent(true)}
                >
                  <Send aria-hidden="true" />
                  <ToolbarLabel>{t("markSent.button")}</ToolbarLabel>
                </Button>
              )}
              <DocActions
                onComment={onShowComment}
                commentCount={commentCount}
                activity={{ id: purchaseOrder.id, label: purchaseOrder.po_no }}
                print={
                  isView
                    ? {
                        documentType: "PO",
                        documentId: purchaseOrder.id,
                        filters: purchaseOrder.po_no
                          ? { DocumentNo: purchaseOrder.po_no }
                          : undefined,
                      }
                    : undefined
                }
              />
            </>
          )}
        </FormToolbar>
      </div>
      {/* mount เฉพาะตอน dialog เปิดจริง (ไม่ใช่แค่เช็คสถานะ PO) — ใบที่ส่งได้แล้ว
          (sent/partial/closed/completed) คือใบส่วนใหญ่ที่คนเปิดดู เช็คแค่ canSendEmail
          จะทำให้ useEmailProfiles/useVendorById ยิงทุกครั้งที่เปิดหน้า PO เหล่านี้
          ทั้งที่ยังไม่ได้กดปุ่ม — unmount/remount ทุกรอบตั้งใจ: EmailChipField กับ
          state ในตัว dialog reset เองผ่าน lifecycle ของ component (initializedRef
          ออกแบบมารองรับ mount ใหม่ทุกครั้งที่เปิดอยู่แล้ว) */}
      {canSendEmail && showSendEmail && purchaseOrder && (
        <PoSendEmailDialog
          open={showSendEmail}
          onOpenChange={setShowSendEmail}
          purchaseOrder={purchaseOrder}
        />
      )}
      {canMarkSent && purchaseOrder && (
        <ConfirmDialog
          open={showMarkSent}
          onOpenChange={setShowMarkSent}
          title={t("markSent.title")}
          description={t("markSent.desc", { poNo: purchaseOrder.po_no })}
          confirmText={t("markSent.button")}
          confirmIcon={<Send aria-hidden="true" />}
          isPending={markSent.isPending}
          onConfirm={() =>
            markSent.mutate(undefined, {
              onSuccess: () => toast.success(t("markSent.success")),
              onSettled: () => setShowMarkSent(false),
            })
          }
        />
      )}
    </>
  );
}
