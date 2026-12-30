import { useTranslations } from "use-intl";
import { Ban, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useClaimFormPrimary } from "@/components/share/form-primary-action";
import { useCan } from "@/hooks/use-can";
import { PERMISSIONS } from "@/constant/permissions";

interface GrnFooterActionProps {
  readonly isActionPending: boolean;
  readonly hasRecord: boolean;
  readonly isView: boolean;
  readonly isCommitted: boolean;
  readonly isVoid: boolean;
  readonly onCommit?: () => void;
  readonly onVoid?: () => void;
}

export function GrnFooterAction({
  isActionPending,
  hasRecord,
  isView,
  isCommitted,
  isVoid,
  onCommit,
  onVoid,
}: GrnFooterActionProps) {
  const tc = useTranslations("common");
  const t = useTranslations("procurement.goodsReceiveNote");

  const { can } = useCan();
  const perms = PERMISSIONS.procurement.goods_received_note;

  // ปุ่ม workflow ของใบ: ไม่มีสิทธิ์ = ไม่แสดง (แนวเดียวกับ ปิด/ส่ง ของ PO)
  // commit ใช้สิทธิ์ commit · void เป็นการยกเลิกใบ (API = DELETE …/void) ใช้สิทธิ์ delete
  const inScope = hasRecord && isView && !isCommitted && !isVoid;
  const showCommit = inScope && can(perms.commit);
  const showVoid = inScope && can(perms.delete);
  // ปุ่มหลักของหน้าคือ Commit — ไม่มี Commit แล้ว Edit บนหัวใบกลับเป็นปุ่มหลัก
  useClaimFormPrimary(showCommit);

  if (!showCommit && !showVoid) return null;

  // ปุ่ม inline — วางเป็น children ของ SummaryFooterBar เพื่ออยู่ line เดียวกับ
  // สรุปยอด (เหมือน PR footer) แทนการเป็นแถบแยกด้านล่าง
  return (
    <div className="flex shrink-0 items-center gap-2">
      {/* น้ำเงินตัวเดียวกับ Submit และกับปุ่ม commit ของใบปรับสต๊อก — เดิมเป็น
          เขียว (success) ซึ่งทั้งแอปใช้กับ Approve การอ่านเลยปนกัน */}
      {showCommit && (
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
      {showVoid && (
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
