import { useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ReceiverSignatureList,
  type ReceiverSignature,
  type ReceiverSignatureListHandle,
} from "@/components/share/receiver-signature-list";
import { useQuantityFormatter } from "@/hooks/use-number-formatter";
import type { SrFormValues } from "./sr-form-schema";

const isRejected = (status?: string) => !!status?.startsWith("reject");

/**
 * แผ่นรับของ — ผู้จ่ายยื่นเครื่องให้ผู้รับตรวจรายการ ใส่ชื่อ และเซ็น แล้วใบจึงถูกจ่าย
 *
 * ไม่ปิดตัวเองตอนกดยืนยัน: ลายเซ็นอยู่ใน canvas ปิดแล้วหาย ถ้าจ่ายไม่ผ่าน (สต๊อกไม่พอ
 * เน็ตหลุด ต้องเลือกวันที่) ผู้รับต้องไม่ต้องเซ็นใหม่ — จ่ายสำเร็จแล้วหน้าจะกลับไป list เอง
 */
export function SrReceiveDialog({
  open,
  onOpenChange,
  srNo,
  items,
  isPending,
  onConfirm,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly srNo?: string;
  readonly items: SrFormValues["items"];
  readonly isPending: boolean;
  readonly onConfirm: (receivers: ReceiverSignature[]) => Promise<void>;
}) {
  const t = useTranslations("storeOperation.storeRequisition");
  const tc = useTranslations("common");
  const formatQty = useQuantityFormatter();
  const listRef = useRef<ReceiverSignatureListHandle>(null);
  const [valid, setValid] = useState(false);
  // ช่วงก่อน mutation เริ่ม (ย่อภาพ + ดึงใบล่าสุด) isPending ยังเป็น false — กันกดซ้ำ
  const [isPreparing, setIsPreparing] = useState(false);
  const busy = isPending || isPreparing;

  const issuedItems = items.filter(
    (item) =>
      !isRejected(item.stage_status) &&
      !isRejected(item.current_stage_status) &&
      Number(item.issued_qty) > 0,
  );

  const handleConfirm = async () => {
    setIsPreparing(true);
    try {
      const receivers = await listRef.current?.getReceivers();
      if (receivers) await onConfirm(receivers);
    } finally {
      setIsPreparing(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && !busy && onOpenChange(false)}
    >
      <DialogContent
        className="max-sm:h-dvh max-sm:max-h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:border-0"
        // แตะพลาดนอกแผ่นต้องไม่ทำลายเซ็นหาย
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t("receiveTitle")}</DialogTitle>
          <DialogDescription>{srNo}</DialogDescription>
        </DialogHeader>

        <ul className="divide-y rounded-lg border text-xs">
          {issuedItems.map((item, index) => (
            <li
              key={item.id ?? index}
              className="flex items-baseline justify-between gap-3 px-3 py-2"
            >
              <span className="min-w-0 break-words">{item.product_name}</span>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatQty(Number(item.issued_qty))} {item.unit_name}
              </span>
            </li>
          ))}
          {issuedItems.length === 0 && (
            <li className="text-muted-foreground px-3 py-2">
              {t("receiveNoItems")}
            </li>
          )}
        </ul>

        <ReceiverSignatureList
          ref={listRef}
          disabled={busy}
          onValidChange={setValid}
        />

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            {tc("cancel")}
          </Button>
          <Button
            type="button"
            variant="success"
            size="sm"
            disabled={!valid || busy}
            onClick={handleConfirm}
          >
            {t("receiveConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
