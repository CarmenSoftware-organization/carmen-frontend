import { cn } from "@/lib/utils";
import { CELL_SUB_CLASS } from "@/components/ui/data-grid/cell-text";
import type { ColumnDef } from "@tanstack/react-table";
import { useTranslations } from "use-intl";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { useConfigTable } from "@/components/ui/data-grid/use-config-table";
import { ClientLabel } from "../shared/client-label";
import { formatIp } from "../shared/describe-client";
import { getActorName, useActionText } from "../shared/activity-text";
import { ActivityActionLabel } from "../shared/activity-action-label";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import { getLogCreatedAt, type ActivityLog } from "@/types/activity-log";
import type { ParamsDto } from "@/types/params";
import type { useDataGridState } from "@/hooks/use-data-grid-state";

interface UseUserActivityTableOptions {
  logs: ActivityLog[];
  totalRecords: number;
  params: ParamsDto;
  tableConfig: ReturnType<typeof useDataGridState>["tableConfig"];
  /** ความกว้างของกล่องตาราง (px) — `undefined` = ยังไม่ได้วัด โชว์ครบทุกคอลัมน์ */
  containerWidth?: number;
}

/**
 * กล่องตารางกว้างพอให้ IP มีคอลัมน์ของตัวเองไหม (วัดกล่อง ไม่ใช่จอ — sidebar พับ/กางได้)
 *
 * ผลรวม `size` นับคอลัมน์ select (55) ที่หน้านี้ไม่ได้เรนเดอร์ด้วย:
 *
 * - กว้าง (Device ยืด): 55+60+110+125+230+140+200 = 920
 * - แคบ (User ยืด, IP เป็นบรรทัดสองของ Device): 55+60+100+125+140+180 = 660
 *   (กล่องที่จอ 768 = 662)
 *
 * IP ไม่ถูกซ่อน เพราะเป็นตัวบอกว่าการเข้าระบบมาจากที่เดิมหรือเปล่า · ไม่มีคอลัมน์ Description
 * เพราะซ้ำกับ Action + User ทุกแถว ("User x logged in")
 */
const IP_COLUMN_MIN = 940;

export function useUserActivityTable({
  logs,
  totalRecords,
  params,
  tableConfig,
  containerWidth,
}: UseUserActivityTableOptions) {
  "use no memo";
  const t = useTranslations("systemAdmin.userActivity");
  const { dateFormat } = useProfile();
  const actionText = useActionText();
  const showIp = (containerWidth ?? Number.POSITIVE_INFINITY) >= IP_COLUMN_MIN;

  const ipColumn: ColumnDef<ActivityLog> = {
    accessorKey: "ip_address",
    header: ({ column }) => (
      <DataGridColumnHeader column={column} title={t("ipAddress")} />
    ),
    cell: ({ row }) => (
      <span
        className="block truncate text-xs tabular-nums"
        title={row.original.ip_address || undefined}
      >
        {formatIp(row.original.ip_address) || "—"}
      </span>
    ),
    meta: { headerTitle: t("ipAddress") },
    size: 140,
  };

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
      size: showIp ? 110 : 100,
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
          className="text-xs tracking-normal"
        />
      ),
      meta: { headerTitle: t("action") },
      size: 125,
    },
    {
      id: "actor_user",
      accessorFn: getActorName,
      // ชื่อมาจากคนละฐานกับ log — backend เรียงให้ไม่ได้ (400)
      enableSorting: false,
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
      meta: { headerTitle: t("user"), grow: !showIp },
      size: showIp ? 230 : 140,
    },
    ...(showIp ? [ipColumn] : []),
    {
      accessorKey: "user_agent",
      enableSorting: false,
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={t("device")} />
      ),
      cell: ({ row }) => (
        <div data-slot="cell-stack" className="min-w-0 text-xs leading-tight">
          <ClientLabel userAgent={row.original.user_agent} />
          {!showIp && row.original.ip_address && (
            <p className={cn(CELL_SUB_CLASS, "truncate tabular-nums")}>
              {formatIp(row.original.ip_address)}
            </p>
          )}
        </div>
      ),
      meta: { headerTitle: t("device"), grow: showIp },
      size: showIp ? 200 : 180,
    },
  ];

  return useConfigTable<ActivityLog>({
    data: logs,
    columns,
    totalRecords,
    params,
    tableConfig,
    hideStatus: true,
  });
}
