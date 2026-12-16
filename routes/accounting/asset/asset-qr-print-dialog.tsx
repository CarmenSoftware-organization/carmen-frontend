import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { Printer } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AssetRegisterUnit } from "./use-asset-register";

interface QrLabel {
  readonly id: string;
  readonly assetNo: string;
  readonly name: string;
  readonly location: string;
}

/**
 * สร้าง QR ฝั่ง client (data URL) — ไม่เรียกเครือข่าย · แคชต่อ asset_no (เลือกเพิ่มจึงสร้างเฉพาะใบใหม่)
 * `failed` = ชุดที่เลือกอยู่ตอนนี้สร้างไม่สำเร็จ · ผลที่มาช้าหลังเลือกใหม่/ปิด dialog จะถูกทิ้ง
 */
function useQrImages(values: readonly string[]) {
  const [images, setImages] = useState<Record<string, string>>({});
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const key = values.join("\n");
  useEffect(() => {
    let live = true;
    const todo = key.split("\n").filter(Boolean);
    void Promise.all(
      todo.map(
        async (value) =>
          [
            value,
            await QRCode.toDataURL(value, { margin: 1, width: 256 }),
          ] as const,
      ),
    ).then(
      (pairs) => {
        if (!live) return;
        setImages((prev) => ({ ...prev, ...Object.fromEntries(pairs) }));
        setFailedKey(null);
      },
      () => {
        if (live) setFailedKey(key);
      },
    );
    return () => {
      live = false;
    };
  }, [key]);
  return { images, failed: failedKey === key };
}

/** ป้ายหนึ่งใบ — พื้นขาว/ตัวหนังสือดำเสมอ ทั้งบนจอ dark mode และบนกระดาษ */
function QrLabelCard({
  label,
  src,
}: {
  readonly label: QrLabel;
  readonly src: string | undefined;
}) {
  return (
    <div
      data-slot="qr-label"
      className="flex w-44 [break-inside:avoid] flex-col items-center gap-1 rounded-md border border-neutral-300 bg-white p-2 text-center text-neutral-900"
    >
      {src ? (
        <img src={src} alt={label.assetNo} className="size-32" />
      ) : (
        <div className="size-32" />
      )}
      <span className="text-xs font-semibold break-all">{label.assetNo}</span>
      <span className="text-xs break-words">{label.name}</span>
      {label.location && (
        <span className="text-xs break-words text-neutral-600">
          {label.location}
        </span>
      )}
    </div>
  );
}

/**
 * เลือกชิ้นสินทรัพย์หลายชิ้นแล้วพิมพ์ป้าย QR (encode `asset_no`) — ตัวอย่างบนจอ + แผ่นป้ายที่ portal ไป body
 * สำหรับ `window.print()` (CSS พิมพ์อยู่ใน globals.css: ซ่อนทุกอย่างยกเว้น `qr-label-sheet`)
 */
interface QrPrintProps {
  readonly units: readonly AssetRegisterUnit[];
  readonly registerName: string;
  /** ที่ตั้งระดับใบ — ชิ้นไม่มีที่ตั้งของตัวเอง */
  readonly locationLabel: string;
}

export function AssetQrPrintDialog({
  open,
  onOpenChange,
  ...rest
}: QrPrintProps & {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* เนื้อหาเมานต์เฉพาะตอนเปิด — state การเลือกจึงเริ่มใหม่ (เลือกทั้งหมด) ทุกครั้ง */}
      {open && <QrPrintBody onClose={() => onOpenChange(false)} {...rest} />}
    </Dialog>
  );
}

function QrPrintBody({
  onClose,
  units,
  registerName,
  locationLabel,
}: QrPrintProps & { readonly onClose: () => void }) {
  const t = useTranslations("accounting.assetRegister");
  const [picked, setPicked] = useState<ReadonlySet<string>>(
    () => new Set(units.map((u) => u.id)),
  );

  const labels: QrLabel[] = useMemo(
    () =>
      units
        .filter((u) => picked.has(u.id))
        .map((u) => ({
          id: u.id,
          assetNo: u.asset_no,
          name: registerName,
          location: locationLabel,
        })),
    [units, picked, registerName, locationLabel],
  );
  const { images, failed } = useQrImages(labels.map((l) => l.assetNo));
  const ready =
    labels.length > 0 && !failed && labels.every((l) => !!images[l.assetNo]);
  const allPicked = picked.size === units.length;
  const toggle = (id: string, on: boolean) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("qr.title")}</DialogTitle>
          <DialogDescription>{t("qr.description")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-xs font-medium">
            <Checkbox
              checked={allPicked}
              onCheckedChange={(v) =>
                setPicked(
                  v === true ? new Set(units.map((u) => u.id)) : new Set(),
                )
              }
            />
            {t("qr.selectAll", { count: units.length })}
          </label>
          <ul className="grid gap-1 sm:grid-cols-2">
            {units.map((u) => (
              <li key={u.id}>
                <label className="flex items-center gap-2 text-xs">
                  <Checkbox
                    checked={picked.has(u.id)}
                    onCheckedChange={(v) => toggle(u.id, v === true)}
                  />
                  <span className="break-all">{u.asset_no}</span>
                </label>
              </li>
            ))}
          </ul>
          {failed && (
            <p role="alert" className="text-destructive text-xs">
              {t("qr.error")}
            </p>
          )}
          <div className="bg-muted/40 flex flex-wrap gap-3 rounded-md border p-3">
            {labels.map((l) => (
              <QrLabelCard key={l.id} label={l} src={images[l.assetNo]} />
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("qr.close")}
          </Button>
          <Button disabled={!ready} onClick={() => window.print()}>
            <Printer />
            {t("qr.print", { count: labels.length })}
          </Button>
        </DialogFooter>
        {createPortal(
          <div
            data-slot="qr-label-sheet"
            className="hidden flex-wrap gap-3 bg-white print:flex"
          >
            {labels.map((l) => (
              <QrLabelCard key={l.id} label={l} src={images[l.assetNo]} />
            ))}
          </div>,
          document.body,
        )}
      </DialogContent>
    </>
  );
}
