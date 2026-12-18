import { useRef, useState } from "react";
import { ScanLine } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import { FieldInput } from "@/components/ui/field";
import { useScanAssetCount } from "./use-asset-count";

/**
 * ช่องสแกน — Enter แล้วยิง scan ทันที ล้างช่องและคง focus ไว้ให้สแกนชิ้นต่อไป
 * ข้อความผิดพลาด (404 / 422 จาก error catalog) แสดงโดย `useApiMutation` เอง
 */
export function AssetCountScanBox({ countId }: { readonly countId: string }) {
  const t = useTranslations("accounting.assetCount.scan");
  const scan = useScanAssetCount();
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function submit() {
    const assetNo = value.trim();
    if (!assetNo) return;
    // ล้างช่องทันที — เครื่องสแกนยิงรหัสถัดไปได้ระหว่างรอคำตอบ (scan ไม่มี doc_version จึงยิงซ้อนได้)
    setValue("");
    // mutateAsync ต่อรหัส — callback ของ mutate() ทิ้งทุกครั้งที่มีการยิงใหม่ทับ จึงเสีย toast ของรหัสก่อนหน้า
    // ข้อความผิดพลาดแสดงโดย useApiMutation ระดับ hook ต่อ mutation อยู่แล้ว
    scan
      .mutateAsync({ id: countId, asset_no: assetNo })
      .then((response) => {
        const { outcome } = response.data;
        if (outcome === "matched") toast.success(t("matched", { assetNo }));
        else if (outcome === "wrong_location")
          toast.warning(t("markedWrongLocation", { assetNo }));
        else if (outcome === "already_counted")
          toast.info(t("alreadyCounted", { assetNo }));
        else if (outcome === "added_matched")
          toast.success(t("addedMatched", { assetNo }));
        else toast.warning(t("addedWrongLocation", { assetNo }));
      })
      .catch(() => undefined)
      .finally(() => inputRef.current?.focus());
  }

  return (
    <div className="flex items-center gap-2">
      <ScanLine className="text-muted-foreground size-4 shrink-0" />
      <FieldInput
        ref={inputRef}
        autoFocus
        aria-label={t("label")}
        placeholder={t("placeholder")}
        value={value}
        maxLength={100}
        autoComplete="off"
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          submit();
        }}
      />
    </div>
  );
}
