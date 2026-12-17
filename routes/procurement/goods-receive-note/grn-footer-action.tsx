import { useTranslations } from "use-intl";
import { Ban, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useClaimFormPrimary } from "@/components/share/form-primary-action";

interface GrnFooterActionProps {
  readonly isActionPending: boolean;
  readonly hasRecord: boolean;
  readonly isView: boolean;
  readonly isCommitted: boolean;
  readonly isVoid: boolean;
  /** มีสิทธิ์ goods_received_note.commit — ไม่มี = ไม่เห็นปุ่ม Commit */
  readonly canCommit: boolean;
  /** มีสิทธิ์ goods_received_note.void — ไม่มี = ไม่เห็นปุ่ม Void */
  readonly canVoid: boolean;
  readonly onCommit?: () => void;
  readonly onVoid?: () => void;
}

export function GrnFooterAction({
  isActionPending,
  hasRecord,
  isView,
  isCommitted,
  isVoid,
  canCommit,
  canVoid,
  onCommit,
  onVoid,
}: GrnFooterActionProps) {
  const tc = useTranslations("common");
  const t = useTranslations("procurement.goodsReceiveNote");

  const inActionState = hasRecord && isView && !isCommitted && !isVoid;
  const showActions = inActionState && (canCommit || canVoid);
  // ปุ่มหลักของหน้าคือ Commit — เหลือแต่ Void (outline) ไม่ถือว่า footer มีปุ่มหลัก
  useClaimFormPrimary(inActionState && canCommit);

  if (!showActions) return null;

  // ปุ่ม inline — วางเป็น children ของ SummaryFooterBar เพื่ออยู่ line เดียวกับ
  // สรุปยอด (เหมือน PR footer) แทนการเป็นแถบแยกด้านล่าง
  return (
    <div className="flex shrink-0 items-center gap-2">
      {/* น้ำเงินตัวเดียวกับ Submit และกับปุ่ม commit ของใบปรับสต๊อก — เดิมเป็น
          เขียว (success) ซึ่งทั้งแอปใช้กับ Approve การอ่านเลยปนกัน */}
      {canCommit && (
        <Button
          type="button"
          size="sm"
          disabled={isActionPending}
          onClick={() => onCommit?.()}
        >
          <Check aria-hidden="true" />
          {t("commit")}
        </Button>
      )}
      {/* outline ไม่ย้อมแดง — กติกาเดียวกับปุ่มลบ · สีแดงไปอยู่ที่ปุ่มยืนยัน
          ใน dialog ซึ่งเป็นจุดที่ตัดสินใจจริง */}
      {/* แถบแคบ (มือถือ — แถบท้ายเป็น @container) ปุ่มรองเหลือไอคอน ให้ยอดรวมกับปุ่ม
          หลักอยู่บรรทัดเดียวโดยไม่ถูกตัด — แนวเดียวกับกฎปุ่มหัวเอกสาร */}
      {canVoid && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isActionPending}
          onClick={() => onVoid?.()}
          title={tc("void")}
          aria-label={tc("void")}
        >
          <Ban aria-hidden="true" />
          <span className="hidden @sm:inline">{tc("void")}</span>
        </Button>
      )}
    </div>
  );
}
