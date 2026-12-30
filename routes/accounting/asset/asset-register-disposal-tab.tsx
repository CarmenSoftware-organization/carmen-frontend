"use no memo";

import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { StatusChip } from "@/components/ui/status-chip";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import { ApDetailGrid } from "../accounts-payable/shared/ap-detail-grid";
import {
  useAssetRegisterDisposals,
  type AssetRegisterDisposal,
} from "./use-asset-register";

const RIGHT = {
  cellClassName: "text-right tabular-nums",
  headerClassName: "text-right",
};

/** ใบจำหน่ายที่เกี่ยวกับใบนี้ (ทุกสถานะ) — โหลดเฉพาะตอนแท็บ active */
export function AssetRegisterDisposalTab({
  id,
  active,
}: {
  readonly id: string;
  readonly active: boolean;
}) {
  const t = useTranslations("accounting.assetRegister");
  const td = useTranslations("accounting.assetDisposal");
  const money = useAmountFormatter();
  const { dateFormat } = useProfile();
  const query = useAssetRegisterDisposals(id, active);
  const rows = useMemo(() => query.data ?? [], [query.data]);

  const columns = useMemo<ColumnDef<AssetRegisterDisposal>[]>(
    () => [
      {
        id: "doc_no",
        header: t("disposal.docNo"),
        cell: ({ row }) => (
          <Link
            to={`/asset/disposal/${row.original.id}`}
            className="text-primary hover:underline"
          >
            {row.original.doc_no}
          </Link>
        ),
      },
      {
        id: "date",
        header: t("disposal.date"),
        cell: ({ row }) => formatDate(row.original.disposal_date, dateFormat),
      },
      {
        id: "type",
        header: t("disposal.type"),
        cell: ({ row }) => td(`types.${row.original.disposal_type}`),
      },
      { accessorKey: "asset_no", header: t("assetNo") },
      {
        id: "quantity",
        header: t("disposal.quantity"),
        meta: RIGHT,
        cell: ({ row }) => money(row.original.quantity),
      },
      {
        id: "sale_price",
        header: t("disposal.salePrice"),
        meta: RIGHT,
        cell: ({ row }) => money(row.original.sale_price),
      },
      {
        id: "gain_loss",
        header: t("disposal.gainLoss"),
        meta: RIGHT,
        cell: ({ row }) => (
          <span
            className={
              row.original.gain_loss < 0 ? "text-destructive" : undefined
            }
          >
            {money(row.original.gain_loss)}
          </span>
        ),
      },
      {
        id: "status",
        header: t("unitStatus"),
        cell: ({ row }) => (
          <StatusChip
            status={row.original.doc_status}
            label={td(`statuses.${row.original.doc_status}`)}
          />
        ),
      },
    ],
    [t, td, money, dateFormat],
  );

  if (query.isError)
    return (
      <p role="alert" className="text-destructive text-xs">
        {t("history.loadFailed")}
      </p>
    );
  return (
    <ApDetailGrid
      rows={rows}
      columns={columns}
      empty={query.isLoading ? t("loading") : t("disposal.empty")}
    />
  );
}
