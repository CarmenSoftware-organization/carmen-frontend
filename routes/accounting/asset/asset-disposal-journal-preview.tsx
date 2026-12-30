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

const CATEGORY_ACCOUNTS = new Set(["dep_expense", "accum_dep", "asset_cost"]);

/**
 * ข้อความบอกว่าบัญชีไหนขาด แปลจาก `account_key` ของ backend และบอกว่าต้องไปตั้งที่ไหน
 * (ฟอร์มนี้ · หมวดทรัพย์สิน · Default Setting) — คีย์ที่ไม่รู้จัก/backend เก่า → ใช้ข้อความ backend
 */
function useMissingAccountMessage(
  key: string | null,
  fallback: string | null,
): string | null {
  const t = useTranslations("accounting.assetDisposal");
  if (key === "cash")
    return t("missingAccount.form", { account: t("cashAccount") });
  if (key === "gain_loss")
    return t("missingAccount.form", { account: t("gainLossAccount") });
  if (key === "output_vat") return t("missingAccount.setting");
  if (key && CATEGORY_ACCOUNTS.has(key))
    return t("missingAccount.category", {
      account: t(
        `missingAccount.name.${key}` as "missingAccount.name.dep_expense",
      ),
    });
  return fallback;
}

/**
 * ตัวอย่างบรรทัด JV ที่จะลงเมื่อ post ใบจำหน่าย (คำนวณฝั่ง backend ไม่เขียนข้อมูล)
 * `lines` เป็น null เมื่อบัญชียังไม่ครบ — `linesError` บอกเหตุผล (ข้อความจาก backend)
 */
export function AssetDisposalJournalPreview({
  lines,
  linesError,
  linesErrorAccount = null,
  hasPreview,
}: {
  readonly lines: readonly AssetDisposalPreviewLine[] | null;
  readonly linesError: string | null;
  /** `account_key` จาก `lines_error_params` — ใช้แปลข้อความแทน `linesError` */
  readonly linesErrorAccount?: string | null;
  /** มีผล preview แล้ว — ยังไม่มี = ฟอร์มยังไม่พอจะคำนวณ */
  readonly hasPreview: boolean;
}) {
  const t = useTranslations("accounting.assetDisposal");
  const money = useAmountFormatter();
  const missingMessage = useMissingAccountMessage(
    linesErrorAccount,
    linesError,
  );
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
        {missingMessage && <p>{missingMessage}</p>}
      </div>
    );
  return (
    <ApDetailGrid rows={rows} columns={columns} empty={t("journalEmpty")} />
  );
}
