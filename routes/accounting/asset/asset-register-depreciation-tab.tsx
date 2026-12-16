"use no memo";

import type { ColumnDef } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { ApDetailGrid } from "../accounts-payable/shared/ap-detail-grid";
import {
  useAssetRegisterDepreciationLines,
  type AssetRegisterDepreciationLine,
} from "./use-asset-register";

const PER_PAGE = 20;
const RIGHT = {
  cellClassName: "text-right tabular-nums",
  headerClassName: "text-right",
};

/** ประวัติค่าเสื่อมของใบ (สกุลฐาน) — โหลดเฉพาะตอนแท็บ active, แบ่งหน้าที่ server */
export function AssetRegisterDepreciationTab({
  id,
  active,
}: {
  readonly id: string;
  readonly active: boolean;
}) {
  const t = useTranslations("accounting.assetRegister");
  const money = useAmountFormatter();
  const [page, setPage] = useState(1);
  const query = useAssetRegisterDepreciationLines(id, page, PER_PAGE, active);
  const rows = useMemo(() => query.data?.data ?? [], [query.data]);
  const pages = query.data?.paginate.pages ?? 1;

  const columns = useMemo<ColumnDef<AssetRegisterDepreciationLine>[]>(
    () => [
      { accessorKey: "period_code", header: t("depreciation.period") },
      { accessorKey: "asset_no", header: t("assetNo") },
      {
        id: "amount",
        header: t("depreciation.amount"),
        meta: RIGHT,
        cell: ({ row }) => money(row.original.amount),
      },
      {
        id: "before",
        header: t("depreciation.accumBefore"),
        meta: RIGHT,
        cell: ({ row }) => money(row.original.accum_dep_before),
      },
      {
        id: "after",
        header: t("depreciation.accumAfter"),
        meta: RIGHT,
        cell: ({ row }) => money(row.original.accum_dep_after),
      },
      {
        id: "run",
        header: t("depreciation.run"),
        cell: ({ row }) => (
          <Link
            to={`/asset/depreciation/${row.original.run_id}`}
            className="text-primary hover:underline"
          >
            {t("depreciation.openRun")}
          </Link>
        ),
      },
      {
        id: "status",
        header: t("unitStatus"),
        cell: ({ row }) => (
          <StatusChip
            status={row.original.run_status}
            label={t(`depreciation.runStatuses.${row.original.run_status}`)}
          />
        ),
      },
    ],
    [t, money],
  );

  if (query.isError)
    return (
      <p role="alert" className="text-destructive text-xs">
        {t("history.loadFailed")}
      </p>
    );
  return (
    <div className="space-y-2">
      <ApDetailGrid
        rows={rows}
        columns={columns}
        empty={query.isLoading ? t("loading") : t("depreciation.empty")}
      />
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <span className="text-muted-foreground">
            {t("pageOf", { page, pages })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1 || query.isFetching}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            {t("previous")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= pages || query.isFetching}
            onClick={() => setPage((p) => p + 1)}
          >
            {t("next")}
          </Button>
        </div>
      )}
    </div>
  );
}
