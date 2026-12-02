import { useTranslations } from "use-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import { useQuantityFormatter } from "@/hooks/use-number-formatter";
import type { ProductGroup, ReviewLine } from "./review-model";

interface AddPoLineDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly group: ProductGroup | null;
  readonly candidates: readonly ReviewLine[];
  readonly onPick: (line: ReviewLine) => void;
}

/** เลือกบรรทัดจาก PO อื่นของสินค้า/หน่วยเดียวกัน มาเพิ่มในกลุ่ม */
export function AddPoLineDialog({
  open,
  onOpenChange,
  group,
  candidates,
  onPick,
}: AddPoLineDialogProps) {
  const t = useTranslations("procurement.goodsReceiveNote");
  const tfl = useTranslations("field");
  const { dateFormat } = useProfile();
  const formatQty = useQuantityFormatter(5);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("addPoLineTitle")}</DialogTitle>
          <DialogDescription>{group?.productName ?? ""}</DialogDescription>
        </DialogHeader>
        <ul className="max-h-80 divide-y overflow-y-auto rounded-md border">
          {candidates.map((line) => (
            <li key={line.detail.id}>
              <button
                type="button"
                className="hover:bg-muted/40 focus-visible:ring-ring flex w-full items-center gap-3 px-3 py-2 text-start text-xs focus-visible:ring-2 focus-visible:outline-none"
                onClick={() => {
                  onPick(line);
                  onOpenChange(false);
                }}
              >
                <span className="min-w-0 flex-1 font-medium">
                  {line.po.po_no}
                </span>
                <span className="text-muted-foreground shrink-0">
                  {tfl("deliveryDate")}{" "}
                  {line.po.delivery_date
                    ? formatDate(line.po.delivery_date, dateFormat)
                    : "-"}
                </span>
                <span className="shrink-0 tabular-nums">
                  {t("colRemainTotal")}{" "}
                  {formatQty(line.detail.order_qty - line.detail.received_qty)}{" "}
                  {line.detail.order_unit_name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
