import { useState } from "react";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { LookupAssetDepartment } from "@/components/lookup/lookup-asset-department";
import { LookupAssetLocation } from "@/components/lookup/lookup-asset-location";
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
  Field,
  FieldDatePicker,
  FieldInput,
  FieldLabel,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { isoToDateInput } from "@/lib/date-utils";
import { useTransferAssetRegister } from "./use-asset-register";

/** ค่าปัจจุบันของใบที่โอน — ใช้เป็นค่าตั้งต้นของฟอร์ม */
export interface AssetRegisterTransferSource {
  readonly id: string;
  readonly code: string;
  readonly docVersion?: number;
  readonly locationId: string | null;
  readonly departmentId: string | null;
  readonly holderName: string;
}

/**
 * Dialog โอนย้ายใบ Register ที่ post แล้ว — ย้ายทั้งใบ (ทุกชิ้น) ไป Asset Location / Department ใหม่
 * ต้องระบุวันที่โอนและเหตุผล · CC และ dimension ไม่เปลี่ยน
 * ผู้เรียก mount เฉพาะตอนเปิด เพื่อให้ฟอร์มล้างค่าทุกครั้งที่เปิดใหม่
 */
export function AssetRegisterTransferDialog({
  open,
  onOpenChange,
  source,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly source: AssetRegisterTransferSource;
}) {
  const t = useTranslations("accounting.assetRegister");
  const tc = useTranslations("common");
  const transfer = useTransferAssetRegister();
  const [date, setDate] = useState(() =>
    isoToDateInput(new Date().toISOString()),
  );
  const [locationId, setLocationId] = useState(source.locationId);
  const [departmentId, setDepartmentId] = useState(source.departmentId);
  const [holderName, setHolderName] = useState(source.holderName);
  const [reason, setReason] = useState("");

  const complete = !!date && !!locationId && !!departmentId && !!reason.trim();

  function handleOpenChange(next: boolean) {
    if (transfer.isPending) return;
    onOpenChange(next);
  }

  function submit() {
    transfer.mutate(
      {
        id: source.id,
        transfer_date: date,
        asset_location_id: locationId!,
        asset_department_id: departmentId!,
        holder_name: holderName.trim() || null,
        reason: reason.trim(),
        ...(source.docVersion != null
          ? { doc_version: source.docVersion }
          : {}),
      },
      {
        onSuccess: () => {
          toast.success(t("transferred"));
          onOpenChange(false);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("transferTitle", { number: source.code })}
          </DialogTitle>
          <DialogDescription>{t("transferHint")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Field>
            <FieldLabel required>{t("transferDate")}</FieldLabel>
            <FieldDatePicker
              className="w-full"
              value={date}
              onValueChange={(value) => setDate(isoToDateInput(value))}
              hideClear
            />
          </Field>
          <Field>
            <FieldLabel required>{t("assetLocation")}</FieldLabel>
            <LookupAssetLocation
              modal
              value={locationId}
              onValueChange={setLocationId}
            />
          </Field>
          <Field>
            <FieldLabel required>{t("assetDepartment")}</FieldLabel>
            <LookupAssetDepartment
              modal
              value={departmentId}
              onValueChange={setDepartmentId}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="asset-transfer-holder">
              {t("holder")}
            </FieldLabel>
            <FieldInput
              id="asset-transfer-holder"
              value={holderName}
              maxLength={200}
              onChange={(event) => setHolderName(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="asset-transfer-reason" required>
              {t("transferReason")}
            </FieldLabel>
            <Textarea
              id="asset-transfer-reason"
              value={reason}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={transfer.isPending}
            onClick={() => handleOpenChange(false)}
          >
            {tc("cancel")}
          </Button>
          <Button
            type="button"
            disabled={transfer.isPending || !complete}
            onClick={submit}
          >
            {t("transferConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
