import { useState } from "react";
import { toast } from "sonner";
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
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { useVoidAssetCount } from "./use-asset-count";

/** ยกเลิกใบนับ (draft หรือ completed) — ต้องระบุเหตุผล */
export function AssetCountVoidDialog({
  open,
  onOpenChange,
  countId,
  getVersion,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly countId: string;
  /** อ่านเวอร์ชันล่าสุด ณ ตอนกด (ไม่ใช่ตอน render) */
  readonly getVersion: () => number;
}) {
  const t = useTranslations("accounting.assetCount");
  const tc = useTranslations("common");
  const voidCount = useVoidAssetCount();
  const [reason, setReason] = useState("");

  function close() {
    onOpenChange(false);
    setReason("");
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !voidCount.isPending) close();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("actions.voidConfirm")}</DialogTitle>
          <DialogDescription>{t("actions.voidHint")}</DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="asset-count-void-reason" required>
            {t("actions.voidReason")}
          </FieldLabel>
          <Textarea
            id="asset-count-void-reason"
            value={reason}
            maxLength={255}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={voidCount.isPending}
            onClick={close}
          >
            {tc("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={voidCount.isPending || !reason.trim()}
            onClick={() =>
              voidCount.mutate(
                {
                  id: countId,
                  doc_version: getVersion(),
                  reason: reason.trim(),
                },
                {
                  onSuccess: () => {
                    toast.success(t("actions.voided"));
                    close();
                  },
                },
              )
            }
          >
            {t("actions.void")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
