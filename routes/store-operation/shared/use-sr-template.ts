import { useQuery } from "@tanstack/react-query";
import { useBuCode } from "@/hooks/use-bu-code";
import { httpClient } from "@/lib/http-client";
import { buildUrl } from "@/lib/build-query-string";
import { ApiError } from "@/lib/api-error";
import { CACHE_STATIC } from "@/lib/cache-config";
import { QUERY_KEYS } from "@/constant/query-keys";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import type {
  StoreRequisitionTemplate,
  StoreRequisitionTemplateDetail,
} from "@/types/store-requisition";
import type { ParamsDto, PaginatedResponse } from "@/types/params";

/**
 * แม่แบบใบเบิก — ใช้สองฟีเจอร์ในโมดูลเดียวกัน (หน้าจัดการแม่แบบ + เปิดใบเบิกจากแม่แบบ)
 * จึงอยู่ที่ `store-operation/shared/` · mutation อยู่กับหน้าจัดการ (`use-srt.ts`)
 */

type Raw = Record<string, unknown>;

const str = (v: unknown): string | null =>
  typeof v === "string" ? v : v == null ? null : String(v);

/** อ่านคู่ `<base>_<key>` แบบแบน หรือ `<base>.<key>` แบบก้อน (`@CollapseRefs`) */
function ref(raw: Raw, base: string, key: string): string | null {
  const flat = raw[`${base}_${key}`];
  if (flat !== undefined && flat !== null) return str(flat);
  const obj = raw[base];
  if (obj && typeof obj === "object") return str((obj as Raw)[key]);
  return null;
}

function normalizeDetail(raw: Raw): StoreRequisitionTemplateDetail {
  return {
    ...(raw as unknown as StoreRequisitionTemplateDetail),
    id: String(raw.id ?? ""),
    product_id: ref(raw, "product", "id"),
    product_code: ref(raw, "product", "code"),
    product_name: ref(raw, "product", "name"),
    product_local_name: ref(raw, "product", "local_name"),
    inventory_unit_id: ref(raw, "inventory_unit", "id"),
    inventory_unit_name: ref(raw, "inventory_unit", "name"),
    // Decimal จาก Prisma มาเป็น string ได้ — ช่องจำนวนต้องเป็น number เสมอ
    requested_qty: Number(raw.requested_qty ?? 0) || 0,
  };
}

/**
 * แปลง payload ของแม่แบบใบเบิกให้เป็นทรงแบนตามสัญญา (`from_location_id/_code/_name` …)
 *
 * gateway ทยอยติด `@CollapseRefs` ต่อ route — แม่แบบ PR ได้ `workflow: { id, name }` /
 * `product: { … }` ไปแล้ว ถ้าเส้นของแม่แบบใบเบิกได้ตามไปด้วย หน้าเว็บที่อ่านแบบแบนจะว่าง
 * เงียบ ๆ ไม่มี error (เคยเจอกับ IA/transaction) อ่านได้ทั้งสองทรงที่จุดเดียวตรงนี้
 */
export function normalizeSrTemplate(raw: unknown): StoreRequisitionTemplate {
  const r = (raw ?? {}) as Raw;
  const details = Array.isArray(r.store_requisition_template_detail)
    ? (r.store_requisition_template_detail as Raw[]).map(normalizeDetail)
    : undefined;
  return {
    ...(r as unknown as StoreRequisitionTemplate),
    id: String(r.id ?? ""),
    name: str(r.name) ?? "",
    workflow_id: ref(r, "workflow", "id"),
    workflow_name: ref(r, "workflow", "name"),
    from_location_id: ref(r, "from_location", "id"),
    from_location_code: ref(r, "from_location", "code"),
    from_location_name: ref(r, "from_location", "name"),
    to_location_id: ref(r, "to_location", "id"),
    to_location_code: ref(r, "to_location", "code"),
    to_location_name: ref(r, "to_location", "name"),
    is_active: r.is_active !== false,
    store_requisition_template_detail: details,
  };
}

/**
 * รายการแม่แบบใบเบิก (paginate) — envelope เดียวกับแม่แบบ PR
 * @param params - filter/sort/pagination ของ list
 * @param options - `enabled` (เช่นปิดตอนใช้ infinite scroll)
 */
export function useSrTemplates(
  params?: ParamsDto,
  options?: { enabled?: boolean },
) {
  const buCode = useBuCode();

  return useQuery<PaginatedResponse<StoreRequisitionTemplate>>({
    queryKey: [QUERY_KEYS.STORE_REQUISITION_TEMPLATES, buCode, params],
    queryFn: async () => {
      const url = buildUrl(
        API_ENDPOINTS.STORE_REQUISITION_TEMPLATES(buCode!),
        params,
      );
      const res = await httpClient.get(url);
      if (!res.ok)
        throw await ApiError.from(
          res,
          "Failed to fetch store requisition templates",
        );
      const json = await res.json();
      return {
        ...json,
        data: Array.isArray(json?.data)
          ? json.data.map(normalizeSrTemplate)
          : [],
      };
    },
    ...CACHE_STATIC,
    enabled: !!buCode && (options?.enabled ?? true),
  });
}

/**
 * แม่แบบใบเบิกรายตัว (พร้อมบรรทัด) — 404 โยน `ApiError` ให้ `ErrorState` โชว์ "ไม่พบแม่แบบ"
 * @param id - id ของแม่แบบ · ว่าง = ไม่ยิง
 */
export function useSrTemplateById(id: string | undefined) {
  const buCode = useBuCode();

  return useQuery<StoreRequisitionTemplate>({
    queryKey: [QUERY_KEYS.STORE_REQUISITION_TEMPLATES, buCode, id],
    queryFn: async () => {
      const res = await httpClient.get(
        `${API_ENDPOINTS.STORE_REQUISITION_TEMPLATES(buCode!)}/${encodeURIComponent(id!)}`,
      );
      if (!res.ok)
        throw await ApiError.from(
          res,
          "Failed to fetch store requisition template",
        );
      const json = await res.json();
      return normalizeSrTemplate(json.data);
    },
    // ต้องเป็น ApiError — 4xx (แม่แบบถูกลบ / ยังไม่ deploy) จะไม่ถูก retry ตาม default
    // ของ QueryClient ลิงก์ตรงจาก dashboard จึงตกไปหน้า "ไม่พบ" เร็ว ไม่ค้าง skeleton
    enabled: !!buCode && !!id,
  });
}
