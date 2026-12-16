import { useTranslations } from "use-intl";
import { StatusChip } from "@/components/ui/status-chip";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { ApDetailGrid } from "../accounts-payable/shared/ap-detail-grid";
import { formatCostCenter } from "./asset-depreciation-model";
import type { DepreciationLine } from "./use-asset-depreciation";

/**
 * ค่าเสื่อมรายชิ้นของรอบ (หรือของ preview) — ตารางเมื่อกล่องกว้างตั้งแต่ 900px แคบกว่านั้นเป็นการ์ด
 * ยอดทั้งหมดเป็นสกุลเงินฐาน
 */
export function AssetDepreciationLines({
  lines,
  currency,
}: {
  readonly lines: readonly DepreciationLine[];
  readonly currency: string;
}) {
  const t = useTranslations("accounting.assetDepreciation");
  const tu = useTranslations("accounting.assetRegister");
  const money = useAmountFormatter();
  const rows = [...lines];
  const amountColumn = (
    id: "cost" | "accum_dep_before" | "amount" | "accum_dep_after",
    header: string,
  ) => ({
    id,
    header,
    meta: {
      cellClassName: "text-right tabular-nums",
      headerClassName: "text-right",
    },
    cell: ({ row }: { row: { original: DepreciationLine } }) =>
      money(row.original[id]),
  });
  if (rows.length === 0)
    return <p className="text-muted-foreground text-xs">{t("noLines")}</p>;
  return (
    <div className="@container/deplines">
      <div className="hidden @min-[900px]/deplines:block">
        <ApDetailGrid
          rows={rows}
          empty={t("noLines")}
          columns={[
            { accessorKey: "asset_no", header: t("assetNo") },
            { accessorKey: "name", header: t("name") },
            {
              id: "category",
              header: t("category"),
              cell: ({ row }) => row.original.category_code,
            },
            {
              id: "cost_center",
              header: t("costCenter"),
              cell: ({ row }) => (
                <span className="block max-w-48 truncate">
                  {formatCostCenter(row.original.expense_cost_center)}
                </span>
              ),
            },
            amountColumn("cost", t("cost", { currency })),
            amountColumn("accum_dep_before", t("accumBefore")),
            {
              ...amountColumn("amount", t("amount")),
              cell: ({ row }) => (
                <span className="font-medium">
                  {money(row.original.amount)}
                  {(row.original.months ?? 1) > 1 && (
                    <span className="text-warning-ink ml-1">
                      {t("catchUp", { months: row.original.months ?? 1 })}
                    </span>
                  )}
                </span>
              ),
            },
            amountColumn("accum_dep_after", t("accumAfter")),
            {
              id: "status",
              header: t("statusAfter"),
              cell: ({ row }) => (
                <StatusChip
                  status={row.original.status_after}
                  label={tu(`unitStatuses.${row.original.status_after}`)}
                />
              ),
            },
          ]}
        />
      </div>
      <ul className="grid gap-3 @min-[900px]/deplines:hidden @md/deplines:grid-cols-2">
        {rows.map((line) => (
          <li
            key={line.asset_id}
            className="bg-card space-y-2 rounded-lg border p-3 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold break-all">{line.asset_no}</span>
              <StatusChip
                status={line.status_after}
                label={tu(`unitStatuses.${line.status_after}`)}
              />
            </div>
            <p className="text-muted-foreground truncate">
              {line.category_code} · {line.name}
            </p>
            <p className="text-muted-foreground truncate">
              {t("costCenter")}: {formatCostCenter(line.expense_cost_center)}
            </p>
            <dl className="grid grid-cols-3 gap-2">
              {(
                [
                  ["accumBefore", line.accum_dep_before],
                  ["amount", line.amount],
                  ["accumAfter", line.accum_dep_after],
                ] as const
              ).map(([key, value]) => (
                <div key={key} className="min-w-0">
                  <dt className="text-muted-foreground">{t(key)}</dt>
                  <dd className="font-medium tabular-nums">{money(value)}</dd>
                </div>
              ))}
            </dl>
            {(line.months ?? 1) > 1 && (
              <p className="text-warning-ink">
                {t("catchUp", { months: line.months ?? 1 })}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
