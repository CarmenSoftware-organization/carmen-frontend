import type { PaginatedResponse, ParamsDto } from "@/types/params";
import type { DimensionRef } from "@/types/gl-dimension";
import { toDimensionPayload } from "@/lib/dimension-payload";
import { httpClient } from "@/lib/http-client";
import { buildUrl } from "@/lib/build-query-string";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { ApiError } from "@/lib/api-error";
import type {
  Budget,
  BudgetCopyTarget,
  BudgetDetail,
  BudgetLine,
  BudgetLineInput,
  BudgetLinesDelta,
} from "./budget-types";

type Raw = Record<string, unknown>;

const num = (v: unknown): number => Number(v ?? 0) || 0;
const strOrNull = (v: unknown): string | null =>
  v === null || v === undefined || v === "" ? null : String(v);

function mapBudget(raw: Raw): Budget {
  return {
    id: String(raw.id),
    doc_version: Number(raw.doc_version ?? 0),
    fiscal_year: num(raw.fiscal_year),
    revision: num(raw.revision),
    name: String(raw.name ?? ""),
    note: strOrNull(raw.note),
    status: raw.status as Budget["status"],
    total_amount: num(raw.total_amount),
    created_at: String(raw.created_at ?? ""),
    updated_at: String(raw.updated_at ?? ""),
  };
}

function mapLine(raw: Raw): BudgetLine {
  return {
    id: String(raw.id),
    cost_center_id: strOrNull(raw.cost_center_id),
    chart_of_accounts_id: String(raw.chart_of_accounts_id ?? ""),
    period_no: num(raw.period_no),
    amount: num(raw.amount),
    dimension_key: String(raw.dimension_key ?? ""),
    // response ของ line dimension มีรูปเดียวกับ DimensionRef (เหมือน JV/PO — ไม่ต้องแปลง)
    dimensions: Array.isArray(raw.dimensions)
      ? (raw.dimensions as DimensionRef[])
      : [],
  };
}

function mapDetail(raw: Raw): BudgetDetail {
  const rawLines = Array.isArray(raw.tb_gl_budget_detail)
    ? (raw.tb_gl_budget_detail as Raw[])
    : [];
  return { ...mapBudget(raw), lines: rawLines.map(mapLine) };
}

async function unwrap(res: Response): Promise<unknown> {
  const json = await res.json();
  return json?.data ?? json;
}

/** แปลง dimension เป็นรูปคำขอ — ไม่มี dimensions = ไม่ส่งคีย์ (backend คงค่าเดิม) */
function toLinePayload<T extends BudgetLineInput>(line: T) {
  const { dimensions, ...rest } = line;
  return dimensions
    ? { ...rest, dimensions: toDimensionPayload(dimensions) }
    : rest;
}

function toDetailsPayload(details: Partial<BudgetLinesDelta>) {
  return {
    ...(details.add ? { add: details.add.map(toLinePayload) } : {}),
    ...(details.update ? { update: details.update.map(toLinePayload) } : {}),
    ...(details.remove ? { remove: details.remove } : {}),
  };
}

export interface BudgetUpdateInput {
  name?: string;
  note?: string | null;
  // ส่งเฉพาะส่วนที่เปลี่ยน — add/update/remove ว่างได้ทีละส่วน
  details?: Partial<BudgetLinesDelta>;
}

export const budgetRepository = {
  async list(
    buCode: string,
    params?: ParamsDto,
  ): Promise<PaginatedResponse<Budget>> {
    const res = await httpClient.get(
      buildUrl(API_ENDPOINTS.GL_BUDGETS(buCode), params),
    );
    if (!res.ok) throw await ApiError.from(res, "Failed to fetch budgets");
    const json = await res.json();
    const items: Raw[] = Array.isArray(json)
      ? json
      : Array.isArray(json?.data)
        ? json.data
        : [];
    const total = Number(json?.paginate?.total ?? items.length);
    const page = Number(params?.page) || 1;
    const perpage = Number(params?.perpage) || 20;
    return {
      data: items.map(mapBudget),
      paginate: {
        total,
        page,
        perpage,
        pages: Math.ceil(total / perpage) || 1,
      },
    };
  },

  async get(buCode: string, id: string): Promise<BudgetDetail> {
    const res = await httpClient.get(
      `${API_ENDPOINTS.GL_BUDGETS(buCode)}/${encodeURIComponent(id)}`,
    );
    if (!res.ok) throw await ApiError.from(res, `Failed to fetch budget ${id}`);
    return mapDetail((await unwrap(res)) as Raw);
  },

  async create(
    buCode: string,
    input: {
      fiscal_year: number;
      name: string;
      note?: string | null;
      details?: Pick<BudgetLinesDelta, "add">;
    },
  ): Promise<{ id: string; revision: number | null }> {
    const { details, ...header } = input;
    const res = await httpClient.post(API_ENDPOINTS.GL_BUDGETS(buCode), {
      ...header,
      ...(details ? { details: toDetailsPayload(details) } : {}),
    });
    if (!res.ok) throw await ApiError.from(res, "Failed to create budget");
    const data = (await unwrap(res)) as Raw | null;
    if (!data?.id)
      throw new Error("Backend did not return an ID for the budget");
    return {
      id: String(data.id),
      revision: data.revision == null ? null : num(data.revision),
    };
  },

  async update(
    buCode: string,
    id: string,
    docVersion: number,
    input: BudgetUpdateInput,
  ): Promise<void> {
    const res = await httpClient.patch(
      `${API_ENDPOINTS.GL_BUDGETS(buCode)}/${encodeURIComponent(id)}`,
      {
        name: input.name,
        note: input.note,
        ...(input.details ? { details: toDetailsPayload(input.details) } : {}),
        doc_version: docVersion,
      },
    );
    if (!res.ok)
      throw await ApiError.from(res, `Failed to update budget ${id}`);
  },

  async remove(buCode: string, id: string): Promise<void> {
    const res = await httpClient.delete(
      `${API_ENDPOINTS.GL_BUDGETS(buCode)}/${encodeURIComponent(id)}`,
    );
    if (!res.ok) throw await ApiError.from(res, "Failed to delete budget");
  },

  async activate(buCode: string, id: string): Promise<void> {
    const res = await httpClient.post(
      `${API_ENDPOINTS.GL_BUDGETS(buCode)}/${encodeURIComponent(id)}/activate`,
      {},
    );
    if (!res.ok) throw await ApiError.from(res, "Failed to activate budget");
  },

  async copy(
    buCode: string,
    id: string,
    input: { target: BudgetCopyTarget; name?: string },
  ): Promise<{ id: string; fiscal_year: number; revision: number }> {
    const res = await httpClient.post(
      `${API_ENDPOINTS.GL_BUDGETS(buCode)}/${encodeURIComponent(id)}/copy`,
      input,
    );
    if (!res.ok) throw await ApiError.from(res, "Failed to copy budget");
    const data = (await unwrap(res)) as Raw | null;
    if (!data?.id) throw new Error("Backend did not return an ID for the copy");
    return {
      id: String(data.id),
      fiscal_year: num(data.fiscal_year),
      revision: num(data.revision),
    };
  },
};
