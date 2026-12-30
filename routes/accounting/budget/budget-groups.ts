import type { DimensionRef } from "@/types/gl-dimension";
import type {
  BudgetLine,
  BudgetLineInput,
  BudgetLinesDelta,
} from "@/types/gl-budget";

const PERIODS = 12;

export interface BudgetGroup {
  key: string;
  cost_center_id: string | null;
  chart_of_accounts_id: string;
  dimension_key: string;
  dimensions: DimensionRef[];
  /** length 12, index = period_no - 1 */
  amounts: number[];
  /** length 12, id ของแถวเดิมต่องวด */
  lineIds: (string | null)[];
  total: number;
}

export interface BudgetGroupNext {
  cost_center_id: string | null;
  chart_of_accounts_id: string;
  dimensions: DimensionRef[];
  amounts: number[];
}

export function groupKey(
  costCenterId: string | null,
  accountId: string,
  dimensionKey: string,
): string {
  return `${costCenterId ?? ""}|${accountId}|${dimensionKey}`;
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const sameAmount = (a: number, b: number) => round2(a) === round2(b);

export function groupBudgetLines(lines: BudgetLine[]): BudgetGroup[] {
  const map = new Map<string, BudgetGroup>();
  for (const line of lines) {
    const key = groupKey(
      line.cost_center_id,
      line.chart_of_accounts_id,
      line.dimension_key,
    );
    let g = map.get(key);
    if (!g) {
      g = {
        key,
        cost_center_id: line.cost_center_id,
        chart_of_accounts_id: line.chart_of_accounts_id,
        dimension_key: line.dimension_key,
        dimensions: line.dimensions,
        amounts: Array<number>(PERIODS).fill(0),
        lineIds: Array<string | null>(PERIODS).fill(null),
        total: 0,
      };
      map.set(key, g);
    }
    const idx = line.period_no - 1;
    if (idx < 0 || idx >= PERIODS) continue;
    g.amounts[idx] = line.amount;
    g.lineIds[idx] = line.id;
  }
  const groups = [...map.values()];
  for (const g of groups) {
    g.total = round2(g.amounts.reduce((s, a) => s + a, 0));
  }
  return groups.sort(
    (a, b) =>
      (a.cost_center_id ?? "").localeCompare(b.cost_center_id ?? "") ||
      a.chart_of_accounts_id.localeCompare(b.chart_of_accounts_id) ||
      a.dimension_key.localeCompare(b.dimension_key),
  );
}

/** dimension_id → ค่า (dimension_value_id ถ้ามี ไม่งั้นค่าชนิดอื่น) */
function dimensionValueMap(dims: DimensionRef[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const d of dims) {
    const raw =
      d.dimension_value_id ??
      d.value_text ??
      d.value_number ??
      d.value_date ??
      d.value_boolean ??
      d.value ??
      "";
    m.set(d.dimension_id, String(raw));
  }
  return m;
}

export function identityChanged(
  original: BudgetGroup,
  next: BudgetGroupNext,
): boolean {
  if (original.cost_center_id !== next.cost_center_id) return true;
  if (original.chart_of_accounts_id !== next.chart_of_accounts_id) return true;
  const a = dimensionValueMap(original.dimensions);
  const b = dimensionValueMap(next.dimensions);
  if (a.size !== b.size) return true;
  for (const [k, v] of a) if (b.get(k) !== v) return true;
  return false;
}

/** หากลุ่มที่ cost center + บัญชี + dimension ตรงกัน (ว่าง accountId = null) */
export function findGroupByIdentity<G extends BudgetGroup>(
  groups: readonly G[],
  cc: string | null,
  accountId: string,
  dims: DimensionRef[],
): G | null {
  if (!accountId) return null;
  return (
    groups.find(
      (g) =>
        !identityChanged(g, {
          cost_center_id: cc,
          chart_of_accounts_id: accountId,
          dimensions: dims,
          amounts: [],
        }),
    ) ?? null
  );
}

export function groupDelta(
  original: BudgetGroup | null,
  next: BudgetGroupNext,
  identityChangedFlag: boolean,
): BudgetLinesDelta {
  const delta: BudgetLinesDelta = { add: [], update: [], remove: [] };
  const input = (i: number): BudgetLineInput => ({
    cost_center_id: next.cost_center_id,
    chart_of_accounts_id: next.chart_of_accounts_id,
    period_no: i + 1,
    amount: round2(next.amounts[i] ?? 0),
    dimensions: next.dimensions,
  });

  if (!original || identityChangedFlag) {
    for (const id of original?.lineIds ?? []) {
      if (id) delta.remove.push({ id });
    }
    for (let i = 0; i < PERIODS; i++) {
      if (round2(next.amounts[i] ?? 0) !== 0) delta.add.push(input(i));
    }
    return delta;
  }

  for (let i = 0; i < PERIODS; i++) {
    const id = original.lineIds[i];
    const amount = round2(next.amounts[i] ?? 0);
    if (id) {
      if (amount === 0) delta.remove.push({ id });
      else if (!sameAmount(original.amounts[i], amount))
        // ไม่ส่ง dimensions = BE คงชุดเดิม ไม่เขียนแถว dimension ซ้ำ
        delta.update.push({ ...input(i), dimensions: undefined, id });
    } else if (amount !== 0) {
      delta.add.push(input(i));
    }
  }
  return delta;
}
