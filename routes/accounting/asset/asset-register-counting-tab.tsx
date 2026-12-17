"use no memo";

import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { cn } from "@/lib/utils";
import { ApDetailGrid } from "../accounts-payable/shared/ap-detail-grid";
import {
  ASSET_COUNT_PATH,
  RESULT_BADGE,
  type RegisterCountRow,
} from "./asset-count-model";

/** ประวัติการนับของใบทะเบียนนี้ — เฉพาะใบนับที่ปิดแล้ว (completed) */
export function AssetRegisterCountingTab({
  rows,
  formatDay,
}: {
  readonly rows: readonly RegisterCountRow[];
  /** ฟอร์แมตวันที่ตามรูปแบบที่ผู้ใช้ตั้ง */
  readonly formatDay: (value: string) => string | null;
}) {
  const t = useTranslations("accounting.assetRegister");
  const tc = useTranslations("accounting.assetCount");
  const data = useMemo(() => [...rows], [rows]);
  const columns = useMemo<ColumnDef<RegisterCountRow>[]>(
    () => [
      {
        id: "doc_no",
        header: t("counting.docNo"),
        cell: ({ row }) => (
          <Link
            to={`${ASSET_COUNT_PATH}/${row.original.asset_count_id}`}
            className="text-primary hover:underline"
          >
            {row.original.doc_no}
          </Link>
        ),
      },
      {
        id: "count_date",
        header: t("counting.countDate"),
        cell: ({ row }) => formatDay(row.original.count_date) ?? "—",
      },
      {
        id: "audit_cycle",
        header: t("counting.auditCycle"),
        cell: ({ row }) => row.original.audit_cycle || "—",
      },
      {
        id: "asset_no",
        header: t("assetNo"),
        cell: ({ row }) =>
          `${row.original.asset_no} (#${row.original.unit_no})`,
      },
      {
        id: "location",
        header: t("counting.location"),
        cell: ({ row }) => row.original.location_name || "—",
      },
      {
        id: "result",
        header: t("counting.result"),
        cell: ({ row }) => (
          <span
            className={cn(
              "inline-block rounded-md px-2 py-0.5 text-xs",
              RESULT_BADGE[row.original.result],
            )}
          >
            {tc(`resultLabels.${row.original.result}`)}
          </span>
        ),
      },
      {
        id: "note",
        header: t("counting.note"),
        cell: ({ row }) => row.original.note || "—",
      },
    ],
    [t, tc, formatDay],
  );
  return (
    <ApDetailGrid rows={data} columns={columns} empty={t("counting.empty")} />
  );
}
