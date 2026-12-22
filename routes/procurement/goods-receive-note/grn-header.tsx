import type { ReactNode } from "react";
import { DOC_HEADER_CARD } from "@/components/loader/doc-page-skeleton";
import { useTranslations } from "use-intl";
import { Building2, FileText, Save } from "lucide-react";
import { PersonAvatar } from "@/components/share/person-avatar";
import { Button } from "@/components/ui/button";
import { DocActions } from "@/components/share/doc-actions";
import { useGoodsReceiveNoteComments } from "@/hooks/use-goods-receive-note";
import { useCan } from "@/hooks/use-can";
import { PERMISSIONS } from "@/constant/permissions";
import { dispatchPermissionDenied } from "@/components/permission-denied-dialog";
import type { FormMode } from "@/types/form";
import type { GoodsReceiveNote } from "@/types/goods-receive-note";
import { StatusChip } from "@/components/ui/status-chip";
import { StatusIconLabel } from "@/components/ui/status-icon-label";
import { GRN_FORM_STATUS_CONFIG } from "@/constant/goods-receive-note";
import { getGrnDocTypeLabel } from "@/constant/grn-doc-type";
import { FormToolbar, ToolbarLabel } from "@/components/share/form-toolbar";
import {
  DocAuditButton,
  DocAuditLine,
} from "@/components/share/doc-audit-line";

interface GrnHeaderProps {
  readonly goodsReceiveNote?: GoodsReceiveNote;
  readonly mode: FormMode;
  readonly isPending: boolean;
  readonly isCommitted: boolean;
  readonly isVoid: boolean;
  readonly deleteIsPending: boolean;
  readonly receivedByName: string;
  readonly receivedByAvatar?: string | null;
  readonly departmentName: string;
  readonly onBack: () => void;
  readonly onEnterEdit: () => void;
  readonly onCancel: () => void;
  readonly onShowComment: () => void;
  readonly onShowDelete: () => void;
  readonly onSaveDraft: () => void;
  readonly onSave: () => void;
  /** ช่องข้อมูลหัวใบ — อยู่ในการ์ดเดียวกับหัวเอกสาร (ส่งต่อ FormToolbar.ribbon) */
  readonly ribbon?: ReactNode;
}

export function GrnHeader({
  goodsReceiveNote,
  mode,
  isPending,
  isCommitted,
  isVoid,
  deleteIsPending,
  receivedByName,
  receivedByAvatar,
  departmentName,
  onBack,
  onEnterEdit,
  onCancel,
  onShowComment,
  onShowDelete,
  onSaveDraft,
  onSave,
  ribbon,
}: GrnHeaderProps) {
  const t = useTranslations("procurement.goodsReceiveNote");
  const tc = useTranslations("common");
  const { total: commentCount } = useGoodsReceiveNoteComments(
    goodsReceiveNote?.id,
  );
  const { can } = useCan();

  const isView = mode === "view";
  const isEdit = mode === "edit";
  // ใบ saved/committed ยังแก้ได้ — saved แก้ได้เกือบทุกช่อง (หลังบ้านลงสต๊อกใหม่ให้),
  // committed แก้ได้เฉพาะข้อมูลใบแจ้งหนี้จนกว่า AP จะดึงไป · ช่องที่ล็อกอยู่ที่
  // GrnFormHeader ส่วนด่านจริงอยู่ที่ update() ของหลังบ้าน
  const isSaved = goodsReceiveNote?.doc_status === "saved";
  const apInvoiceNos = (goodsReceiveNote?.ap_invoices ?? []).map(
    (a) => a.doc_no,
  );
  const apLocked = isCommitted && apInvoiceNos.length > 0;
  const canEdit = !isVoid && !apLocked;
  // ใบที่ถอยกลับเป็นร่างไม่ได้ ไม่มีปุ่มเก็บร่าง
  const isPastDraft = isSaved || isCommitted;

  const statusCfg = goodsReceiveNote
    ? GRN_FORM_STATUS_CONFIG[goodsReceiveNote.doc_status]
    : null;

  // แยกเป็นคนละกลุ่มกับเลขที่ใบด้วยเส้นคั่น + ระยะห่าง — เลขที่ใบคือตัวตนของ
  // เอกสาร ส่วนสถานะ/ชนิดใบ/รุ่นคือ "ตอนนี้มันอยู่ตรงไหน" คนละคำถามกัน
  const badges = (
    // หัวแคบ (มือถือ) กลุ่มนี้มักตกไปบรรทัดใต้เลขที่ใบ เส้นคั่นจะค้างหัวบรรทัด จึงเอาออก
    <div className="border-border/60 ms-1 flex items-center gap-2 border-s ps-3 @max-md/doc-header:ms-0 @max-md/doc-header:border-s-0 @max-md/doc-header:ps-0">
      {statusCfg && goodsReceiveNote && (
        <StatusChip
          status={goodsReceiveNote.doc_status}
          label={statusCfg.label ?? goodsReceiveNote.doc_status}
          // เบากว่าในตาราง: ตัวเอกของแถบนี้คือเลขที่ใบ สถานะเป็นข้อมูลประกอบ
          // เหลือสีไว้ที่ไอคอนจุดเดียวซึ่งเป็นสัญญาณที่ต้องเห็นจริง ๆ
        />
      )}
      {goodsReceiveNote && (
        <StatusIconLabel
          status={goodsReceiveNote.doc_type}
          label={getGrnDocTypeLabel(t, goodsReceiveNote.doc_type)}
          className="text-muted-foreground text-micro [&>svg]:size-3"
        />
      )}
      {/* รุ่นเอกสาร (doc_version) อยู่ในตาราง audit ของ ribbon ไม่ใช่แถวนี้ */}
    </div>
  );

  /**
   * ผู้รับ + แผนก อยู่ใต้เลขที่ใบเป็นข้อความ ไม่ใช่ช่องกรอกที่จางทั้งแถว (ทรง
   * เดียวกับใบลดหนี้) — สองค่านี้อ่านอย่างเดียว ไม่เข้า payload การทำเป็นช่อง
   * disabled กินพื้นที่เท่าช่องที่กรอกได้จริงและชวนให้เข้าใจผิดว่าแก้ได้
   *
   * วันที่ย้ายไปเป็นช่องกรอกในฟอร์มแล้ว (ต่อจากวันที่รับของ) จึงไม่โชว์ซ้ำที่นี่
   */
  const subtitle = (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
      {receivedByName && (
        <span className="flex items-center gap-1">
          <PersonAvatar
            fallback="icon"
            avatarUrl={receivedByAvatar}
            className="size-3 shrink-0"
            fallbackClassName="bg-transparent text-inherit"
            iconClassName="size-full"
          />
          {receivedByName}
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
          audit={goodsReceiveNote?.audit}
          docVersion={goodsReceiveNote?.doc_version}
          className="-my-1 sm:hidden"
        />
      )}
    </span>
  );

  // ใบ saved/committed ถอยกลับเป็นร่างไม่ได้ จึงไม่มีปุ่มเก็บร่าง · ปุ่มบันทึกของ
  // ใบพวกนี้ยิงแค่ PATCH ไม่ยิง /save ซ้ำ (willCallSave ใน use-grn-form-actions
  // เป็นจริงเฉพาะใบร่าง) เลยไม่ชน "Only draft GRN can be saved"
  //
  // Save ของ GRN เป็น handler (ส่งสถานะเอง) ไม่ใช่ submit ของ <form> และมี Save draft
  // นำหน้าสำหรับใบร่าง — จึงเป็น submitSlot (ไม่ผ่าน gate license เหมือนเดิม)
  //
  // submitSlot ข้ามด่านสิทธิ์ของ FormToolbar ไปด้วย จึงต้องเช็คเองตรงนี้ — หน้าตา
  // เดียวกับปุ่ม Save ของ FormToolbar: จาง + กดแล้วเด้ง dialog ไม่มีสิทธิ์
  // (ใบใหม่ใช้ create · ใบที่มีอยู่ใช้ update)
  const savePermission = isEdit
    ? PERMISSIONS.procurement.goods_received_note.update
    : PERMISSIONS.procurement.goods_received_note.create;
  const saveDenied = !can(savePermission);
  const denySave = () => dispatchPermissionDenied(savePermission);
  const submitSlot = (
    <>
      {!isPastDraft && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!saveDenied && isPending}
          onClick={saveDenied ? denySave : onSaveDraft}
          aria-disabled={saveDenied ? true : undefined}
          className={saveDenied ? "opacity-50" : undefined}
          title={tc("saveDraft")}
        >
          <FileText aria-hidden="true" />
          {/* ปุ่มรอง — หัวแคบเหลือไอคอน ให้ปุ่มทั้งแถวอยู่บรรทัดเดียว (กฎข้อ 13) */}
          <ToolbarLabel>{tc("saveDraft")}</ToolbarLabel>
        </Button>
      )}
      <Button
        type="button"
        size="sm"
        disabled={!saveDenied && isPending}
        onClick={saveDenied ? denySave : onSave}
        aria-disabled={saveDenied ? true : undefined}
        className={saveDenied ? "opacity-50" : undefined}
      >
        <Save aria-hidden="true" />
        {isEdit ? tc("save") : tc("create")}
      </Button>
    </>
  );

  return (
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
                  audit={goodsReceiveNote?.audit}
                  docVersion={goodsReceiveNote?.doc_version}
                  className="ms-auto hidden sm:table"
                />
              )}
            </div>
          ) : undefined
        }
        mode={mode}
        formId="grn-form"
        isPending={isPending}
        title={goodsReceiveNote?.grn_no ?? t("entity")}
        subtitle={subtitle}
        badges={badges}
        submitSlot={submitSlot}
        onBack={onBack}
        onCancel={onCancel}
        // AP ดึงใบ committed ไปแล้ว = ปุ่ม Edit ยังโชว์แต่กดไม่ได้พร้อมเหตุผล คนที่เคยแก้
        // ใบ committed ได้จะได้ไม่งงว่าทำไมใบนี้แก้ไม่ได้ (commit/void อยู่ที่ footer)
        onEdit={
          goodsReceiveNote && (canEdit || apLocked) ? onEnterEdit : undefined
        }
        writeDisabledReason={
          isView && apLocked
            ? t("editLockedByAp", { docNos: apInvoiceNos.join(", ") })
            : undefined
        }
        // หลังบ้านลบได้เฉพาะใบร่าง และลบจากโหมดแก้เท่านั้น
        onDelete={
          isEdit && goodsReceiveNote && !isPastDraft ? onShowDelete : undefined
        }
        deleteIsPending={deleteIsPending}
      >
        {/* comment / activity / print อยู่ใน DocActions — ไม่ส่ง activity ให้ toolbar ซ้ำ */}
        {goodsReceiveNote && (
          <DocActions
            onComment={onShowComment}
            commentCount={commentCount}
            activity={{
              id: goodsReceiveNote.id,
              label: goodsReceiveNote.grn_no,
            }}
            print={
              isView && goodsReceiveNote.id
                ? {
                    documentType: "GRN",
                    documentId: goodsReceiveNote.id,
                    filters: goodsReceiveNote.grn_no
                      ? { DocumentNo: goodsReceiveNote.grn_no }
                      : undefined,
                  }
                : undefined
            }
          />
        )}
      </FormToolbar>
    </div>
  );
}
