"use no memo";

import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { ApDetailGrid } from "../accounts-payable/shared/ap-detail-grid";
import type { AssetRegisterUnit } from "./use-asset-register";

/** ชิ้น → กลุ่ม ของใบนี้ (ข้อมูลมากับ `units[]` ของ detail ไม่ยิง API เพิ่ม) */
export function AssetRegisterGroupTab({
  units,
}: {
  readonly units: readonly AssetRegisterUnit[];
}) {
  const t = useTranslations("accounting.assetRegister");
  const rows = useMemo(() => [...units], [units]);
  const columns = useMemo<ColumnDef<AssetRegisterUnit>[]>(
    () => [
      { accessorKey: "unit_no", header: "#", size: 50 },
      { accessorKey: "asset_no", header: t("assetNo") },
      {
        id: "group",
        header: t("group.group"),
        cell: ({ row }) => {
          const group = row.original.asset_group;
          if (!group) return "—";
          return (
            <Link
              to={`/asset/group/${group.id}`}
              className="text-primary hover:underline"
            >
              {group.code} · {group.name}
            </Link>
          );
        },
      },
    ],
    [t],
  );
  return (
    <ApDetailGrid rows={rows} columns={columns} empty={t("group.empty")} />
  );
}
