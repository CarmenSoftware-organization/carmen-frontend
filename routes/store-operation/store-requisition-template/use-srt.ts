import { useBuCode } from "@/hooks/use-bu-code";
import { useApiMutation } from "@/hooks/use-api-mutation";
import { useXlsxExport, type XlsxColumn } from "@/hooks/use-xlsx-export";
import { httpClient } from "@/lib/http-client";
import { buildUrl } from "@/lib/build-query-string";
import { QUERY_KEYS } from "@/constant/query-keys";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import type {
  StoreRequisitionTemplate,
  CreateSrtDto,
} from "@/types/store-requisition";
import type { ParamsDto } from "@/types/params";
import { normalizeSrTemplate } from "../shared/use-sr-template";

/**
 * สร้าง/แก้/ลบแม่แบบใบเบิก — ทรงเดียวกับ `use-prt.ts` ของแม่แบบ PR
 * (query อ่านอยู่ที่ `../shared/use-sr-template.ts` เพราะหน้าเปิดใบเบิกจากแม่แบบใช้ด้วย)
 */
export function useCreateSrt() {
  return useApiMutation<CreateSrtDto, { data: { id: string } }>({
    mutationFn: (data, buCode) =>
      httpClient.post(API_ENDPOINTS.STORE_REQUISITION_TEMPLATES(buCode), data),
    invalidateKeys: [QUERY_KEYS.STORE_REQUISITION_TEMPLATES],
    errorMessage: "Failed to create store requisition template",
  });
}

export function useUpdateSrt() {
  return useApiMutation<CreateSrtDto & { id: string; doc_version?: number }>({
    mutationFn: ({ id, ...data }, buCode) =>
      httpClient.put(
        `${API_ENDPOINTS.STORE_REQUISITION_TEMPLATES(buCode)}/${id}`,
        data,
      ),
    invalidateKeys: [QUERY_KEYS.STORE_REQUISITION_TEMPLATES],
    errorMessage: "Failed to update store requisition template",
  });
}

export function useDeleteSrt() {
  return useApiMutation<string>({
    mutationFn: (id, buCode) =>
      httpClient.delete(
        `${API_ENDPOINTS.STORE_REQUISITION_TEMPLATES(buCode)}/${id}`,
      ),
    invalidateKeys: [QUERY_KEYS.STORE_REQUISITION_TEMPLATES],
    errorMessage: "Failed to delete store requisition template",
  });
}

// --- Export ---

interface ExportSrtArgs {
  params?: ParamsDto;
  columns: XlsxColumn<StoreRequisitionTemplate>[];
}

export function useExportSrt() {
  const buCode = useBuCode();
  const { exportToXlsx, isExporting } = useXlsxExport();

  const exportSrt = async ({ params, columns }: ExportSrtArgs) => {
    if (!buCode) throw new Error("Missing buCode");
    return exportToXlsx<StoreRequisitionTemplate>({
      fetch: async () => {
        const url = buildUrl(
          API_ENDPOINTS.STORE_REQUISITION_TEMPLATES(buCode),
          params,
        );
        const res = await httpClient.get(url);
        if (!res.ok)
          throw new Error("Failed to fetch store requisition templates");
        const json = await res.json();
        return Array.isArray(json?.data)
          ? json.data.map(normalizeSrTemplate)
          : [];
      },
      columns,
      sheetName: "SR Templates",
      fileNamePrefix: "store-requisition-template",
    });
  };

  return { exportSrt, isExporting };
}
