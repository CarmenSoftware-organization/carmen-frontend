import { TriangleAlert } from "lucide-react";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useCan } from "@/hooks/use-can";
import { PERMISSIONS } from "@/constant/permissions";
import type { GoodsReceiveNote } from "@/types/goods-receive-note";
import { usePostGrnToAp } from "./use-post-grn-to-ap";
import { postToApAction } from "./grn-ap-post";

/**
 * แถบเตือนบนหน้า GRN เมื่อฝั่ง AP ยังตามหลังใบ (`ap_post_pending` จาก backend) พร้อมปุ่มลองอีกครั้ง
 *
 * post AP อัตโนมัติหลัง save / commit / แก้ไข รันแยก transaction ถ้าล้มใบรับสินค้ายังสำเร็จอยู่ แถบนี้จึงเป็น
 * ที่เดียวที่บอกผู้ใช้ว่าใบนี้ยังไม่มี AP Invoice · ปุ่มยิง POST .../post-to-ap ซึ่งยิงซ้ำได้ไม่เกิดเอกสารซ้ำ
 * ล้มอีกรอบ → toast กลางแสดงเหตุผลจาก backend · ปุ่มใช้สิทธิ์เดียวกับ commit
 */
export function GrnApPostBanner({
  goodsReceiveNote,
}: {
  readonly goodsReceiveNote: GoodsReceiveNote;
}) {
  const t = useTranslations("procurement.goodsReceiveNote");
  const { can, canWrite } = useCan();
  const postToAp = usePostGrnToAp(goodsReceiveNote.id);

  if (goodsReceiveNote.ap_post_pending !== true) return null;

  const canRetry = can(PERMISSIONS.procurement.goods_received_note.commit);
  const handleRetry = () =>
    postToAp.mutate(undefined, {
      onSuccess: (res) => {
        const action = postToApAction(res);
        if (action === "voided") toast.success(t("apPostVoided"));
        else if (action === "unchanged") toast.success(t("apPostUpToDate"));
        else toast.success(t("jvCreateSuccess"));
      },
    });

  return (
    <div
      role="alert"
      className="bg-muted flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border px-3 py-2 text-xs"
    >
      {/* สีเหลืองอยู่ที่ไอคอนจุดเดียว พื้นเป็น neutral ตาม docs/DESIGN.md */}
      <TriangleAlert className="text-warning-ink size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-foreground font-medium">{t("apPostPendingTitle")}</p>
        <p className="text-muted-foreground">{t("apPostPendingDescription")}</p>
      </div>
      {canRetry && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!canWrite || postToAp.isPending}
          onClick={handleRetry}
        >
          {postToAp.isPending && <Spinner className="size-4" />}
          {t("apPostRetry")}
        </Button>
      )}
    </div>
  );
}
