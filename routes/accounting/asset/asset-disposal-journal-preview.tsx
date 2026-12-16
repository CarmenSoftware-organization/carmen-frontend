import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useTranslations } from "use-intl";
import { useChartOfAccountById } from "@/hooks/use-chart-of-account";
import { useCostCenterById } from "@/hooks/use-cost-center";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { ApDetailGrid } from "../accounts-payable/shared/ap-detail-grid";
import type { AssetDisposalPreviewLine } from "./use-asset-disposal";

function AccountCell({ id }: { readonly id: string }) {
  const account = useChartOfAccountById(id);
  return account.data
    ? `${account.data.code} · ${account.data.description_1}`
    : "—";
}

function CostCenterCell({ id }: { readonly id: string | null }) {
  const costCenter = useCostCenterById(id ?? undefined);
  if (!id) return "—";
  return costCenter.data
    ? `${costCenter.data.code} · ${costCenter.data.name}`
    : "—";
}

/**
 * ตัวอย่างบรรทัด JV ที่จะลงเมื่อ post ใบจำหน่าย (คำนวณฝั่ง backend ไม่เขียนข้อมูล)
 * `lines` เป็น null เมื่อบัญชียังไม่ครบ — `linesError` บอกเหตุผล (ข้อความจาก backend)
 */
export function AssetDisposalJournalPreview({
  lines,
  linesError,
  hasPreview,
}: {
  readonly lines: readonly AssetDisposalPreviewLine[] | null;
  readonly linesError: string | null;
  /** มีผล preview แล้ว — ยังไม่มี = ฟอร์มยังไม่พอจะคำนวณ */
  readonly hasPreview: boolean;
}) {
  const t = useTranslations("accounting.assetDisposal");
  const money = useAmountFormatter();
  const rows = useMemo(() => [...(lines ?? [])], [lines]);
  const columns = useMemo<ColumnDef<AssetDisposalPreviewLine>[]>(
    () => [
      { accessorKey: "sequence_no", header: "#", size: 50 },
      {
        id: "account",
        header: t("lineAccount"),
        cell: ({ row }) => (
          <AccountCell id={row.original.chart_of_accounts_id} />
        ),
      },
      {
        id: "cost_center",
        header: t("lineCostCenter"),
        cell: ({ row }) => <CostCenterCell id={row.original.cost_center_id} />,
      },
      {
        id: "debit",
        header: t("lineDebit"),
        meta: {
          cellClassName: "text-right tabular-nums",
          headerClassName: "text-right",
        },
        cell: ({ row }) =>
          Number(row.original.debit) ? money(Number(row.original.debit)) : "",
      },
      {
        id: "credit",
        header: t("lineCredit"),
        meta: {
          cellClassName: "text-right tabular-nums",
          headerClassName: "text-right",
        },
        cell: ({ row }) =>
          Number(row.original.credit) ? money(Number(row.original.credit)) : "",
      },
      {
        id: "description",
        header: t("lineDescription"),
        cell: ({ row }) => row.original.description ?? "",
      },
    ],
    [t, money],
  );
  if (!hasPreview)
    return <p className="text-muted-foreground text-xs">{t("journalEmpty")}</p>;
  if (!lines)
    return (
      <div className="text-muted-foreground space-y-1 text-xs">
        <p>{t("linesUnavailable")}</p>
        {linesError && <p>{linesError}</p>}
      </div>
    );
  return (
    <ApDetailGrid rows={rows} columns={columns} empty={t("journalEmpty")} />
  );
}
