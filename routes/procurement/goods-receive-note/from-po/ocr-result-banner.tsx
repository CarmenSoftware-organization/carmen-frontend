import { useTranslations } from "use-intl";
import { TriangleAlert } from "lucide-react";
import type { OcrMatchResponse } from "./grn-ocr.types";

interface OcrResultBannerProps {
  readonly ocr: OcrMatchResponse;
  readonly vendorName?: string;
}

/**
 * กล่องเตือนบนสุดของขั้นเลือก PO — ผู้ขายในใบไม่ตรง + บรรทัดในใบที่จับคู่กับ PO ไม่ได้
 * ไม่มีอะไรให้เตือนก็ไม่ render
 */
export function OcrResultBanner({ ocr, vendorName }: OcrResultBannerProps) {
  const t = useTranslations("procurement.goodsReceiveNote");
  const vendorMismatch = ocr.document.vendor_match === false;
  const unmatched = ocr.unmatched_doc_lines;
  if (!vendorMismatch && unmatched.length === 0) return null;

  return (
    <div
      role="status"
      className="bg-muted flex items-start gap-2 rounded-lg border px-3 py-2.5"
    >
      <TriangleAlert
        className="text-warning-ink mt-0.5 size-4 shrink-0"
        aria-hidden="true"
      />
      <div className="min-w-0 space-y-1.5 text-xs">
        {vendorMismatch && (
          <p className="text-warning-ink font-medium">
            {t("ocrBannerVendorMismatch", { name: vendorName ?? "" })}
          </p>
        )}
        {unmatched.length > 0 && (
          <div className="space-y-1">
            <p className="text-warning-ink font-medium">
              {t("ocrBannerUnmatchedTitle", { count: unmatched.length })}
            </p>
            <ul className="text-muted-foreground text-micro list-disc space-y-0.5 ps-4">
              {unmatched.map((u, i) => (
                <li key={i} className="break-words">
                  {t("ocrUnmatchedLine", {
                    text: u.raw?.text ?? "-",
                    qty: u.raw?.qty ?? "-",
                    unit: u.raw?.unit ?? "",
                  })}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
