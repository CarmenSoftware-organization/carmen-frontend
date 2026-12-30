import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { FileText, Loader2, ScanLine, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { GRN_OCR_ERROR_CODES, type OcrMatchResponse } from "./grn-ocr.types";
import { useGrnOcrMatch } from "./use-grn-ocr-match";

const ACCEPTED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "application/pdf",
]);
/** HEIC มักมาโดยไม่มี mimetype (`file.type === ""`) จึงต้องรับด้วยนามสกุล — backend แปลงเป็น JPG */
const HEIC_NAME = /\.(heic|heif)$/i;
const ACCEPT = [...ACCEPTED_TYPES, ".heic", ".heif"].join(",");
const MAX_BYTES = 10 * 1024 * 1024;

type ScanError =
  | "invalidType"
  | "tooLarge"
  | "notConfigured"
  | "unreadable"
  | "tooManyLines"
  | "generic";

const ERROR_KEY = {
  invalidType: "scanFileInvalidType",
  tooLarge: "scanFileTooLarge",
  notConfigured: "scanErrorNotConfigured",
  unreadable: "scanErrorUnreadable",
  tooManyLines: "scanErrorTooManyLines",
  generic: "scanErrorGeneric",
} as const satisfies Record<ScanError, string>;

function toScanError(err: unknown): ScanError {
  const code = (err as { appCode?: string } | null)?.appCode;
  switch (code) {
    case GRN_OCR_ERROR_CODES.NOT_CONFIGURED:
      return "notConfigured";
    case GRN_OCR_ERROR_CODES.UNREADABLE_DOCUMENT:
      return "unreadable";
    case GRN_OCR_ERROR_CODES.TOO_MANY_PO_LINES:
      return "tooManyLines";
    case GRN_OCR_ERROR_CODES.UNSUPPORTED_FILE:
      return "invalidType";
    case GRN_OCR_ERROR_CODES.FILE_TOO_LARGE:
      return "tooLarge";
    default:
      return "generic";
  }
}

interface ScanDeliveryNoteDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly vendorId: string;
  readonly poIds: readonly string[];
  /** dialog ปิดตัวเองหลังเรียก */
  readonly onResult: (ocr: OcrMatchResponse) => void;
}

/**
 * สแกนใบส่งของ — เลือก/ลากไฟล์ → ส่งให้ AI อ่านและจับคู่กับบรรทัดของ PO ที่เลือก
 * ปิด dialog = ข้าม (ระหว่างสแกนจะยกเลิกคำขอด้วย)
 */
export function ScanDeliveryNoteDialog({
  open,
  onOpenChange,
  vendorId,
  poIds,
  onResult,
}: ScanDeliveryNoteDialogProps) {
  const t = useTranslations("procurement.goodsReceiveNote");
  const scan = useGrnOcrMatch();
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<ScanError | null>(null);
  const [dragging, setDragging] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const scanning = scan.isPending;

  const poKey = poIds.join();

  // ผู้ขายหรือชุด PO เปลี่ยน = ผลที่ยังค้างอยู่เป็นของชุดเดิม ทิ้งทันที
  useEffect(() => () => abortRef.current?.abort(), [vendorId, poKey]);

  useEffect(() => {
    if (!scanning) return;
    const startedAt = Date.now();
    const id = setInterval(
      () => setSeconds(Math.floor((Date.now() - startedAt) / 1000)),
      1000,
    );
    return () => clearInterval(id);
  }, [scanning]);

  const pick = (next: File | undefined) => {
    if (!next || scanning) return;
    if (!ACCEPTED_TYPES.has(next.type) && !HEIC_NAME.test(next.name)) {
      setFile(null);
      setError("invalidType");
      return;
    }
    if (next.size > MAX_BYTES) {
      setFile(null);
      setError("tooLarge");
      return;
    }
    setError(null);
    setFile(next);
  };

  const handleScan = () => {
    if (!file || !vendorId || scanning) return;
    setError(null);
    setSeconds(0);
    const controller = new AbortController();
    abortRef.current = controller;
    scan.mutate(
      { file, vendorId, poIds, signal: controller.signal },
      {
        onSuccess: (ocr) => {
          if (controller.signal.aborted) return;
          if (ocr.lines.length === 0) toast.warning(t("scanNoOpenLines"));
          onResult(ocr);
          onOpenChange(false);
        },
        onError: (err) => {
          // ผู้ใช้กดยกเลิกเอง = ไม่ใช่ความผิดพลาด
          if (controller.signal.aborted) return;
          setError(toScanError(err));
        },
      },
    );
  };

  const handleCancel = () => abortRef.current?.abort();

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      abortRef.current?.abort();
      setFile(null);
      setError(null);
    }
    onOpenChange(next);
  };

  const hideScan = error === "notConfigured";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("wizardScanTitle")}</DialogTitle>
          <DialogDescription>{t("wizardScanDesc")}</DialogDescription>
        </DialogHeader>

        <div
          role="button"
          tabIndex={scanning ? -1 : 0}
          aria-disabled={scanning || hideScan}
          onClick={() => !scanning && !hideScan && inputRef.current?.click()}
          onKeyDown={(e) => {
            if (
              (e.key === "Enter" || e.key === " ") &&
              !scanning &&
              !hideScan
            ) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!scanning) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (!hideScan) pick(e.dataTransfer.files[0]);
          }}
          className={cn(
            "flex min-h-40 flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-6 text-center transition-colors",
            "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
            scanning || hideScan
              ? "cursor-not-allowed opacity-60"
              : "hover:bg-muted/40 cursor-pointer",
            dragging && "border-primary bg-primary/5",
          )}
        >
          {scanning ? (
            <>
              <Loader2
                className="text-muted-foreground size-6 animate-spin"
                aria-hidden="true"
              />
              <p className="text-xs font-medium" role="status">
                {t("scanReading", { seconds })}
              </p>
            </>
          ) : file ? (
            <>
              <FileText className="text-primary size-6" aria-hidden="true" />
              <p className="max-w-full truncate text-xs font-medium break-all">
                {file.name}
              </p>
              <p className="text-muted-foreground text-micro">
                {t("scanChangeFile")}
              </p>
            </>
          ) : (
            <>
              <UploadCloud
                className="text-muted-foreground size-6"
                aria-hidden="true"
              />
              <p className="text-xs font-medium">{t("scanDropTitle")}</p>
              <p className="text-muted-foreground text-micro">
                {t("scanDropHint")}
              </p>
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            tabIndex={-1}
            aria-label={t("wizardScanTitle")}
            disabled={scanning || hideScan}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              pick(e.target.files?.[0]);
              // เลือกไฟล์เดิมซ้ำต้องยิง onChange ได้อีก
              e.target.value = "";
            }}
          />
        </div>

        {error && (
          <p className="text-destructive text-xs" role="alert">
            {t(ERROR_KEY[error])}
          </p>
        )}

        <DialogFooter>
          {scanning ? (
            <Button variant="outline" size="sm" onClick={handleCancel}>
              {t("scanCancel")}
            </Button>
          ) : (
            !hideScan && (
              <Button size="sm" onClick={handleScan} disabled={!file}>
                <ScanLine aria-hidden="true" />
                {t("scanButton")}
              </Button>
            )
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
