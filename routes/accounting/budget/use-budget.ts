import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBuCode } from "@/hooks/use-bu-code";
import type { ParamsDto } from "@/types/params";
import {
  budgetRepository as repository,
  type BudgetUpdateInput,
} from "./budget-repository";
import type { BudgetCopyTarget } from "./budget-types";

export const BUDGET_QUERY_KEYS = {
  root: (buCode: string) => ["gl-budgets", buCode] as const,
  list: (buCode: string, params?: ParamsDto) =>
    [...BUDGET_QUERY_KEYS.root(buCode), "list", params] as const,
  detail: (buCode: string, id?: string) =>
    [...BUDGET_QUERY_KEYS.root(buCode), "detail", id] as const,
};

export function useBudgets(
  params?: ParamsDto,
  options?: { enabled?: boolean },
) {
  const buCode = useBuCode() ?? "";
  return useQuery({
    queryKey: BUDGET_QUERY_KEYS.list(buCode, params),
    queryFn: () => repository.list(buCode, params),
    enabled: Boolean(buCode) && (options?.enabled ?? true),
  });
}

export function useBudget(id?: string) {
  const buCode = useBuCode() ?? "";
  return useQuery({
    queryKey: BUDGET_QUERY_KEYS.detail(buCode, id),
    queryFn: () => repository.get(buCode, id!),
    enabled: Boolean(buCode && id && id !== "new" && id !== "undefined"),
  });
}

/** ทุก revision ของปีเดียว — ชุดต่อปีมีน้อยจึงดึงทั้งหมดได้ (perpage -1) */
export function useBudgetsOfYear(year?: number) {
  const buCode = useBuCode() ?? "";
  const params: ParamsDto = {
    perpage: -1,
    filter: `fiscal_year|number:${year}`,
  };
  return useQuery({
    queryKey: BUDGET_QUERY_KEYS.list(buCode, params),
    queryFn: () => repository.list(buCode, params),
    enabled: Boolean(buCode) && year != null,
  });
}

function useMutationContext() {
  const buCode = useBuCode() ?? "";
  const queryClient = useQueryClient();
  return {
    buCode,
    invalidate: () =>
      queryClient.invalidateQueries({
        queryKey: BUDGET_QUERY_KEYS.root(buCode),
      }),
  };
}

export function useCreateBudget() {
  const ctx = useMutationContext();
  return useMutation({
    mutationFn: (input: {
      fiscal_year: number;
      name: string;
      note?: string | null;
    }) => repository.create(ctx.buCode, input),
    onSuccess: ctx.invalidate,
  });
}

export function useUpdateBudget() {
  const ctx = useMutationContext();
  return useMutation({
    mutationFn: ({
      id,
      doc_version,
      ...input
    }: BudgetUpdateInput & { id: string; doc_version: number }) =>
      repository.update(ctx.buCode, id, doc_version, input),
    onSuccess: ctx.invalidate,
  });
}

export function useDeleteBudget() {
  const ctx = useMutationContext();
  return useMutation({
    mutationFn: (id: string) => repository.remove(ctx.buCode, id),
    onSuccess: ctx.invalidate,
  });
}

export function useActivateBudget() {
  const ctx = useMutationContext();
  return useMutation({
    mutationFn: (id: string) => repository.activate(ctx.buCode, id),
    onSuccess: ctx.invalidate,
  });
}

export function useCopyBudget() {
  const ctx = useMutationContext();
  return useMutation({
    mutationFn: ({
      id,
      ...input
    }: {
      id: string;
      target: BudgetCopyTarget;
      name?: string;
    }) => repository.copy(ctx.buCode, id, input),
    onSuccess: ctx.invalidate,
  });
}
