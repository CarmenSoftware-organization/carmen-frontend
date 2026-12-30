import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { useBuCode } from "@/hooks/use-bu-code";
import { useXlsxExport, type XlsxColumn } from "@/hooks/use-xlsx-export";
import { httpClient } from "@/lib/http-client";
import { ApiError } from "@/lib/api-error";
import { MAX_PERPAGE } from "@/lib/fetch-all-pages";
import { buildUrl } from "@/lib/build-query-string";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { QUERY_KEYS } from "@/constant/query-keys";
import { CACHE_DYNAMIC } from "@/lib/cache-config";
import type { ActivityLog } from "@/types/activity-log";
import type { PaginatedResponse, ParamsDto } from "@/types/params";

/**
 * Hook ดึงประวัติกิจกรรม (activity log) ของผู้ใช้ใน BU ปัจจุบัน
 * ใช้ CACHE_DYNAMIC (staleTime 1 นาที) เพราะข้อมูลกิจกรรมอัปเดตบ่อย
 * จะไม่ fetch จนกว่า buCode จะพร้อม
 * @param params - พารามิเตอร์ค้นหา/กรอง/แบ่งหน้า
 * @param options - ตัวเลือก UseQueryOptions เพิ่มเติม
 * @returns ผลลัพธ์ useQuery ของ PaginatedResponse<ActivityLog>
 * @example
 * const { data } = useUserActivity({ page: 1, search: "login" });
 */
export function useUserActivity(
  params?: ParamsDto,
  options?: Omit<
    UseQueryOptions<PaginatedResponse<ActivityLog>>,
    "queryKey" | "queryFn"
  >,
) {
  const buCode = useBuCode();

  return useQuery<PaginatedResponse<ActivityLog>>({
    queryKey: [QUERY_KEYS.USER_ACTIVITY, buCode, params],
    queryFn: async () => {
      if (!buCode) throw new Error("Missing buCode");
      const url = buildUrl(API_ENDPOINTS.ACTIVITY_LOGS(buCode), params);
      const res = await httpClient.get(url);
      if (!res.ok) throw new Error("Failed to fetch user activity");
      return res.json();
    },
    ...CACHE_DYNAMIC,
    ...options,
    enabled: !!buCode && (options?.enabled ?? true),
  });
}

// --- Export ---

const EXPORT_BATCH = 4;
/**
 * ไฟล์หนึ่งมีไม่เกินเท่านี้ — backend คืนได้หน้าละ 100 และจำกัดความถี่ของคำขอ
 * ดึงทั้งบันทึก (หลายพันแถว) จึงโดน 429 กลางทางแล้วไม่ได้ไฟล์เลย
 */
export const EXPORT_MAX_ROWS = 2000;

interface ExportUserActivityArgs {
  params?: ParamsDto;
  columns: XlsxColumn<ActivityLog>[];
}

export function useExportUserActivity() {
  const buCode = useBuCode();
  const { exportToXlsx, isExporting } = useXlsxExport();

  const exportUserActivity = async ({
    params,
    columns,
  }: ExportUserActivityArgs) => {
    if (!buCode) throw new Error("Missing buCode");
    return exportToXlsx<ActivityLog>({
      // แถวที่ตรงตัวกรองจากทุกหน้า ไม่ใช่แค่หน้าที่เปิดอยู่ — ทีละชุด (fetchAllPages ยิงพร้อมกันหมด)
      fetch: async () => {
        const fetchPage = async (page: number) => {
          const url = buildUrl(API_ENDPOINTS.ACTIVITY_LOGS(buCode), {
            ...params,
            page,
            perpage: MAX_PERPAGE,
          });
          const res = await httpClient.get(url);
          if (!res.ok)
            throw await ApiError.from(res, "Failed to fetch user activity");
          return (await res.json()) as PaginatedResponse<ActivityLog>;
        };

        const first = await fetchPage(1);
        const pages = Math.min(
          Number(first.paginate?.pages) || 1,
          EXPORT_MAX_ROWS / MAX_PERPAGE,
        );
        const rows = [...(first.data ?? [])];
        for (let page = 2; page <= pages; page += EXPORT_BATCH) {
          const batch = await Promise.all(
            Array.from(
              { length: Math.min(EXPORT_BATCH, pages - page + 1) },
              (_, i) => fetchPage(page + i),
            ),
          );
          rows.push(...batch.flatMap((r) => r.data ?? []));
        }
        // มีคนเข้าระบบระหว่างที่ดึง แถวจะเลื่อนหน้าแล้วซ้ำ
        return [...new Map(rows.map((r) => [r.id, r])).values()];
      },
      columns,
      sheetName: "User Activity",
      fileNamePrefix: "user-activity",
    });
  };

  return { exportUserActivity, isExporting };
}
