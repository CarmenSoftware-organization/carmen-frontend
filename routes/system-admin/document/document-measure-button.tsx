import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useMeasureStorage } from "@/hooks/use-storage-usage";
import { ApiError } from "@/lib/api-error";

/**
 * ปุ่มสั่งวัดพื้นที่เก็บข้อมูลของ BU ใหม่ — ปิดหลัง 429 (วัดไปแล้วภายใน 10 นาที) พร้อม
 * tooltip บอกเหตุผล ไม่เช็คสิทธิ์เอง: ผู้เรียกต้องแสดงเฉพาะผู้มี `system_admin.view`
 */
export function DocumentMeasureButton() {
  const t = useTranslations("storageQuota");
  const measure = useMeasureStorage();
  const rateLimited =
    measure.error instanceof ApiError && measure.error.statusCode === 429;

  const blocked = measure.isPending || rateLimited;

  // aria-disabled แทน disabled: ปุ่มที่ถูกปิดระหว่างวัดทำให้โฟกัสหลุด และคนใช้คีย์บอร์ด
  // เข้าไปอ่านเหตุผลใน tooltip ไม่ได้ · โครงเดียวทุกสถานะ ปุ่มจึงไม่ถูกใส่ใหม่
  return (
    <Tooltip open={rateLimited ? undefined : false}>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="aria-disabled:opacity-50"
          aria-disabled={blocked || undefined}
          onClick={() => {
            if (blocked) return;
            measure.mutate(undefined, {
              onError: (error) => {
                if (!(error instanceof ApiError && error.statusCode === 429)) {
                  toast.error(t("measureFailed"));
                }
              },
            });
          }}
        >
          <RefreshCw
            className={measure.isPending ? "animate-spin" : undefined}
            aria-hidden
          />
          {t("measureNow")}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{t("measureTooSoon")}</TooltipContent>
    </Tooltip>
  );
}
