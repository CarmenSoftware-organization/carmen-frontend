"use no memo";

import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { useTranslations } from "use-intl";
import { useProfile } from "@/hooks/use-profile";
import { useUserAll } from "@/hooks/use-user";
import { formatDate } from "@/lib/date-utils";
import { ApDetailGrid } from "../accounts-payable/shared/ap-detail-grid";
import {
  useAssetRegisterTransfers,
  type AssetRegisterTransfer,
  type AssetTransferMasterRef,
} from "./use-asset-register";

const EMPTY_VALUE = "-";

function masterText(ref: AssetTransferMasterRef | null) {
  return ref ? `${ref.code} · ${ref.name}` : EMPTY_VALUE;
}

function MoveCell({
  from,
  to,
}: {
  readonly from: string;
  readonly to: string;
}) {
  return (
    <span className="block max-w-56 truncate" title={`${from} → ${to}`}>
      {from} → {to}
    </span>
  );
}

/**
 * ประวัติของใบ Register ที่ post แล้ว — ตอนนี้มีเฉพาะการโอนย้าย (ใหม่สุดก่อน)
 * เฟสถัดไปต่อหัวข้อ Depreciation / Group / Disposal ในโครงเดียวกัน: เพิ่มส่วนใหม่ใต้ `TransferHistory`
 */
export function AssetRegisterHistory({ id }: { readonly id: string }) {
  return <TransferHistory id={id} />;
}

function TransferHistory({ id }: { readonly id: string }) {
  const t = useTranslations("accounting.assetRegister");
  const { dateFormat } = useProfile();
  const transfers = useAssetRegisterTransfers(id);
  const users = useUserAll();

  const rows = useMemo(() => transfers.data ?? [], [transfers.data]);
  const userNames = useMemo(() => {
    const names = new Map<string, string>();
    for (const user of users.data ?? [])
      names.set(
        user.user_id,
        [user.firstname, user.lastname].filter(Boolean).join(" ") || user.email,
      );
    return names;
  }, [users.data]);

  const columns = useMemo<ColumnDef<AssetRegisterTransfer>[]>(
    () => [
      {
        id: "transfer_date",
        header: t("transferDate"),
        cell: ({ row }) => formatDate(row.original.transfer_date, dateFormat),
      },
      {
        id: "location",
        header: t("assetLocation"),
        cell: ({ row }) => (
          <MoveCell
            from={masterText(row.original.from_asset_location)}
            to={masterText(row.original.to_asset_location)}
          />
        ),
      },
      {
        id: "department",
        header: t("assetDepartment"),
        cell: ({ row }) => (
          <MoveCell
            from={masterText(row.original.from_asset_department)}
            to={masterText(row.original.to_asset_department)}
          />
        ),
      },
      {
        id: "holder",
        header: t("holder"),
        cell: ({ row }) => (
          <MoveCell
            from={row.original.from_holder_name || EMPTY_VALUE}
            to={row.original.to_holder_name || EMPTY_VALUE}
          />
        ),
      },
      {
        id: "reason",
        header: t("transferReason"),
        cell: ({ row }) => (
          <span className="block max-w-64 truncate" title={row.original.reason}>
            {row.original.reason}
          </span>
        ),
      },
      {
        id: "by",
        header: t("transferBy"),
        cell: ({ row }) =>
          (row.original.created_by_id &&
            userNames.get(row.original.created_by_id)) ||
          EMPTY_VALUE,
      },
    ],
    [t, dateFormat, userNames],
  );

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">{t("history.transfer")}</h3>
      {transfers.isError ? (
        <p role="alert" className="text-destructive text-xs">
          {t("history.loadFailed")}
        </p>
      ) : (
        <ApDetailGrid
          rows={rows}
          columns={columns}
          empty={t("history.empty")}
        />
      )}
    </div>
  );
}
