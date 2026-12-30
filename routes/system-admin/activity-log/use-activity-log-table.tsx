import { cn } from "@/lib/utils";
import { CELL_SUB_CLASS } from "@/components/ui/data-grid/cell-text";
import type { ColumnDef } from "@tanstack/react-table";
import { useTranslations } from "use-intl";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { useConfigTable } from "@/components/ui/data-grid/use-config-table";
import { ActivityActionLabel } from "../shared/activity-action-label";
import { useEntityLabel } from "../shared/activity-entity-label";
import { getActorName, useActionText } from "../shared/activity-text";
import { formatIp } from "../shared/describe-client";
import { getRecordName } from "./activity-record";
import { useChangeSummary } from "./use-activity-text";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import { getLogCreatedAt, type ActivityLog } from "@/types/activity-log";
import type { ParamsDto } from "@/types/params";
import type { useDataGridState } from "@/hooks/use-data-grid-state";

interface UseActivityLogTableOptions {
  logs: ActivityLog[];
  totalRecords: number;
  params: ParamsDto;
  tableConfig: ReturnType<typeof useDataGridState>["tableConfig"];
  /** ความกว้างของกล่องตาราง (px) — `undefined` = ยังไม่ได้วัด โชว์ครบทุกคอลัมน์ */
  containerWidth?: number;
}

/**
 * ขั้นของคอลัมน์ตามความกว้างของกล่องตาราง (ไม่ใช่ของจอ — sidebar พับ/กางได้)
 *
 * คอลัมน์สั้นกว้างคงที่ "สิ่งที่เปลี่ยน" รับที่เหลือ (`meta.grow`) ขั้นต่ำของตารางคือผลรวม `size`
 * ซึ่งนับคอลัมน์ select (55) กับลำดับ (60) ด้วย:
 *
 * - ครบ: 55+60+110+110+170+200+220+125 = 1050
 * - ไม่มี IP Address: 925
 * - ไม่มี IP Address และสิ่งที่เปลี่ยน (รายการยืดแทน ขั้นต่ำ 150): 655 (กล่องที่จอ 768 = 662)
 *
 * คอลัมน์ที่ซ่อนถูกถอดออกจากรายการคอลัมน์ ไม่ใช่ปิดผ่าน columnVisibility เพราะสถานะนั้นเป็นของ
 * เมนู Toggle Columns ของผู้ใช้ · ของที่ซ่อนยังดูได้: คลิกแถวเปิดแผงรายละเอียด
 */
function columnTier(width: number | undefined) {
  const w = width ?? Number.POSITIVE_INFINITY;
  return { showIpAddress: w >= 1060, showDetails: w >= 930 };
}

export function useActivityLogTable({
  logs,
  totalRecords,
  params,
  tableConfig,
  containerWidth,
}: UseActivityLogTableOptions) {
  "use no memo";
  const t = useTranslations("systemAdmin.activityLog");
  const { dateFormat } = useProfile();
  const actionText = useActionText();
  const entityLabel = useEntityLabel();
  const changeSummary = useChangeSummary();
  const { showIpAddress, showDetails } = columnTier(containerWidth);

  const columns: ColumnDef<ActivityLog>[] = [
    {
      id: "created_at",
      accessorFn: (row) => getLogCreatedAt(row),
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={t("timestamp")} />
      ),
      cell: ({ row }) => {
        const iso: string = row.getValue("created_at");
        const date = formatDate(iso, dateFormat);
        const time = formatDate(iso, "HH:mm:ss");
        return (
          <div className="leading-tight whitespace-nowrap tabular-nums">
            <p className="text-xs">{date}</p>
            <p className={CELL_SUB_CLASS}>{time}</p>
          </div>
        );
      },
      meta: { headerTitle: t("timestamp") },
      size: 110,
    },
    {
      accessorKey: "action",
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={t("action")} />
      ),
      cell: ({ row }) => (
        <ActivityActionLabel
          action={row.original.action}
          label={actionText(row.original.action)}
        />
      ),
      meta: { headerTitle: t("action") },
      size: 110,
    },
    {
      id: "actor_user",
      // ชื่อมาจากคนละฐานกับ log — backend เรียงให้ไม่ได้ (400)
      enableSorting: false,
      accessorFn: (row) => getActorName(row) || (row.actor_id ?? ""),
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={t("user")} />
      ),
      cell: ({ row }) => {
        const fullName = row.getValue("actor_user") as string;
        const username = row.original.actor_username;
        return (
          // data-slot: ไม่งั้น wrapper ของ DataGridTable ใส่ line-clamp-2 ทับ แล้วสองบรรทัดนี้
          // (ชื่อ + username) จะตัดกลางคำแทนที่จะตัดท้ายบรรทัดด้วย …
          <div data-slot="cell-stack" className="min-w-0 leading-tight">
            <p className="truncate text-xs font-semibold" title={fullName}>
              {fullName || "—"}
            </p>
            {username && fullName !== username && (
              <p className={cn(CELL_SUB_CLASS, "truncate")} title={username}>
                {username}
              </p>
            )}
          </div>
        );
      },
      meta: { headerTitle: t("user") },
      size: 170,
    },
    {
      accessorKey: "entity_type",
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={t("record")} />
      ),
      cell: ({ row }) => {
        const type = entityLabel(row.original.entity_type) || "—";
        const name = getRecordName(row.original);
        return (
          <div data-slot="cell-stack" className="min-w-0 leading-tight">
            <p className="truncate text-xs" title={type}>
              {type}
            </p>
            {name && (
              <p className={cn(CELL_SUB_CLASS, "truncate")} title={name}>
                {name}
              </p>
            )}
          </div>
        );
      },
      // กล่องแคบสุดไม่มี "สิ่งที่เปลี่ยน" — คอลัมน์นี้เป็นตัวรับที่เหลือแทน
      meta: { headerTitle: t("record"), grow: !showDetails },
      size: showDetails ? 200 : 150,
    },
    {
      id: "details",
      // สรุปจาก old/new ฝั่งหน้าจอ ไม่ใช่คอลัมน์ใน DB จึงเรียงไม่ได้
      enableSorting: false,
      accessorFn: (row) => changeSummary(row).text,
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={t("details")} />
      ),
      cell: ({ row }) => {
        const { text, muted } = changeSummary(row.original);
        const full = changeSummary(row.original, Number.POSITIVE_INFINITY).text;
        return (
          <span
            data-slot="details"
            className={cn(
              "block truncate text-xs",
              (muted || !text) && "text-muted-foreground",
            )}
            title={full || undefined}
          >
            {text || "—"}
          </span>
        );
      },
      meta: { headerTitle: t("details"), grow: true },
      size: 220,
    },
    {
      accessorKey: "ip_address",
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={t("ipAddress")} />
      ),
      cell: ({ row }) => (
        <span className={cn(CELL_SUB_CLASS, "tabular-nums")}>
          {formatIp(row.original.ip_address) || "—"}
        </span>
      ),
      meta: { headerTitle: t("ipAddress") },
      size: 125,
    },
  ];

  const hidden = new Set<string>();
  if (!showIpAddress) hidden.add("ip_address");
  if (!showDetails) hidden.add("details");
  const visibleColumns = columns.filter((c) => {
    const key = "accessorKey" in c ? String(c.accessorKey) : c.id;
    return !key || !hidden.has(key);
  });

  return useConfigTable<ActivityLog>({
    data: logs,
    columns: visibleColumns,
    totalRecords,
    params,
    tableConfig,
    hideStatus: true,
  });
}
