import { useMutation } from "@tanstack/react-query";
import { useBuCode } from "@/hooks/use-bu-code";
import { httpClient } from "@/lib/http-client";
import { ApiError } from "@/lib/api-error";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import type { OcrMatchResponse } from "./grn-ocr.types";

// OCR ใช้เวลานานกว่า request ทั่วไป (default 30s) — เพดาน 2 นาที
const OCR_TIMEOUT_MS = 120_000;

/** `AbortSignal.any` ใช้ไม่ได้ก่อน Safari 17.4 / Chrome 116 — ต่อเองเมื่อไม่มี */
function anySignal(a: AbortSignal, b: AbortSignal): AbortSignal {
  if (typeof AbortSignal.any === "function") return AbortSignal.any([a, b]);
  const controller = new AbortController();
  for (const s of [a, b]) {
    if (s.aborted) {
      controller.abort(s.reason);
      break;
    }
    s.addEventListener("abort", () => controller.abort(s.reason), {
      once: true,
    });
  }
  return controller.signal;
}

interface ScanVars {
  file: File;
  vendorId: string;
  poIds: readonly string[];
  signal?: AbortSignal;
}

/**
 * สแกนใบส่งของด้วย AI OCR แล้วจับคู่กับบรรทัด PO ที่ค้างรับของผู้ขาย
 * error ที่โยนเป็น `ApiError` — แยกสาเหตุด้วย `appCode` (ดู `GRN_OCR_ERROR_CODES`)
 */
export function useGrnOcrMatch() {
  const buCode = useBuCode();

  return useMutation<OcrMatchResponse, ApiError, ScanVars>({
    mutationFn: async ({ file, vendorId, poIds, signal }) => {
      const formData = new FormData();
      formData.append("vendor_id", vendorId);
      poIds.forEach((id) => formData.append("po_ids", id));
      formData.append("file", file, file.name);
      const timeout = AbortSignal.timeout(OCR_TIMEOUT_MS);
      const res = await httpClient.post(
        API_ENDPOINTS.GOODS_RECEIVE_NOTE_OCR_MATCH(buCode!),
        formData,
        { signal: signal ? anySignal(timeout, signal) : timeout },
      );
      if (!res.ok)
        throw await ApiError.from(res, "Failed to scan delivery note");
      const json = await res.json();
      return json.data;
    },
  });
}
