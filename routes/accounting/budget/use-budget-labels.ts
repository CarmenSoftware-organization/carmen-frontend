import { useCallback, useMemo } from "react";
import { useChartOfAccountAll } from "@/hooks/use-chart-of-account";
import { useCostCenterAll } from "@/hooks/use-cost-center";
import { useDimensionValueFormatter } from "@/hooks/use-dimension-value-formatter";
import type { DimensionRef } from "@/types/gl-dimension";
import type { BudgetGroup } from "./budget-groups";

export interface GroupLabeled {
  group: BudgetGroup;
  costCenter: string;
  account: string;
}

/** ป้ายรหัส · ชื่อ ของ cost center / บัญชี / dimension + การเรียงตามรหัสที่ผู้ใช้เห็น */
export function useBudgetLabels() {
  const formatDimension = useDimensionValueFormatter();
  const costCenters = useCostCenterAll();
  const accounts = useChartOfAccountAll();

  const costCenterById = useMemo(
    () =>
      new Map(
        (costCenters.data ?? []).map((c) => [
          c.id,
          { code: c.code, label: `${c.code} · ${c.name}` },
        ]),
      ),
    [costCenters.data],
  );
  const accountById = useMemo(
    () =>
      new Map(
        (accounts.data ?? []).map((a) => [
          a.id,
          { code: a.code, label: `${a.code} · ${a.description_1}` },
        ]),
      ),
    [accounts.data],
  );

  /** groupBudgetLines เรียงตาม id ดิบ — เรียงใหม่ตามรหัสที่ผู้ใช้เห็น */
  const labelGroups = useCallback(
    (groups: BudgetGroup[]): GroupLabeled[] => {
      const ccCode = (id: string | null, fallback: string) =>
        id ? (costCenterById.get(id)?.code ?? fallback) : "";
      const list = groups.map((group) => ({
        group,
        costCenter: group.cost_center_id
          ? (costCenterById.get(group.cost_center_id)?.label ??
            group.cost_center_id)
          : "",
        account:
          accountById.get(group.chart_of_accounts_id)?.label ??
          group.chart_of_accounts_id,
      }));
      return list.sort(
        (a, b) =>
          ccCode(a.group.cost_center_id, a.costCenter).localeCompare(
            ccCode(b.group.cost_center_id, b.costCenter),
          ) ||
          (
            accountById.get(a.group.chart_of_accounts_id)?.code ?? a.account
          ).localeCompare(
            accountById.get(b.group.chart_of_accounts_id)?.code ?? b.account,
          ) ||
          a.group.dimension_key.localeCompare(b.group.dimension_key),
      );
    },
    [costCenterById, accountById],
  );

  const dimensionLabel = useCallback(
    (d: DimensionRef) => {
      const name = d.dimension_name ?? d.dimension_code;
      const value = d.value_name ?? d.value_code ?? formatDimension(d);
      return name ? `${name}: ${value}` : value;
    },
    [formatDimension],
  );

  return { labelGroups, dimensionLabel };
}
