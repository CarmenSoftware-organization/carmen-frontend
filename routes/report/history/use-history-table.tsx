import { useTranslations } from "use-intl";
import type { ColumnDef } from "@tanstack/react-table";
import { StatusChip } from "@/components/ui/status-chip";
import {
  REPORT_FORMAT_LABELS,
  normalizeJobStatus,
} from "@/constant/report-history";
import { safeNavigationHref } from "@/lib/utils";
import type { ReportFormatRaw, ReportHistory } from "@/types/report-history";
import { indexColumn } from "@/components/ui/data-grid/columns";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";

export function useHistoryTable(): ColumnDef<ReportHistory>[] {
  const t = useTranslations("reportHistory");
  const { dateTimeFormat } = useProfile();

  // ชื่อรายงานรับความกว้างที่เหลือ ที่เหลือคงที่ — แบ่งตามสัดส่วนเดิม Format/Rows ยืดถึง 484px ที่ 4K
  // tablet budget: # 48 + ชื่อ 180 (ขั้นต่ำของ grow) + วันที่ 170 + ประเภท 140 + รูปแบบ 80 + สถานะ 130 + แถว 80 = 828
  // วันที่ 170: "2026-11-30 11:57:13" กว้าง 126px + padding 24 = 150 เผื่อรูปแบบ hh:mm:ss AM
  // เกิน 662px ของ tablet แล้ว — ตารางเลื่อนแนวนอนได้ใน DataGridScrollArea
  return [
    indexColumn<ReportHistory>(),
    {
      accessorKey: "file_name",
      header: t("reportName"),
      cell: ({ row }) => {
        const name = row.original.file_name ?? row.original.report_type;
        // ไฟล์รายงานเป็น presigned URL ที่ backend คืนมา — กรอง `javascript:`/`data:`
        // ทิ้งก่อนเสมอ ค่าที่ผ่านไม่ได้จะแสดงเป็นข้อความเฉย ๆ เหมือนตอนไม่มีไฟล์
        const url = safeNavigationHref(row.original.file_url);
        if (url) {
          return (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary text-xs underline-offset-4 hover:underline"
            >
              {name}
            </a>
          );
        }
        return <span className="text-xs">{name}</span>;
      },
      size: 180,
      meta: { grow: true },
    },
    {
      accessorKey: "created_at",
      header: t("createdAt"),
      cell: ({ getValue }) => (
        <span className="text-xs whitespace-nowrap tabular-nums">
          {formatDate(getValue<string | undefined>(), dateTimeFormat) || "-"}
        </span>
      ),
      size: 170,
    },
    {
      accessorKey: "report_type",
      header: t("reportType"),
      cell: ({ getValue }) => (
        <span className="block truncate text-xs" title={getValue<string>()}>
          {getValue<string>()}
        </span>
      ),
      size: 140,
    },
    {
      accessorKey: "format",
      header: t("format"),
      cell: ({ getValue }) => (
        <span className="text-xs">
          {REPORT_FORMAT_LABELS[getValue<ReportFormatRaw>()] ?? "-"}
        </span>
      ),
      size: 80,
    },
    {
      accessorKey: "status",
      header: t("status"),
      cell: ({ getValue }) => {
        const key = normalizeJobStatus(getValue<string>());
        if (!key) return "-";
        return <StatusChip status={key} label={t(key)} />;
      },
      size: 130,
    },
    {
      accessorKey: "row_count",
      header: () => <div className="text-right">{t("rowCount")}</div>,
      cell: ({ getValue }) => {
        const v = getValue<number | undefined>();
        return (
          <span className="block text-right text-xs tabular-nums">
            {v != null ? v.toLocaleString() : "-"}
          </span>
        );
      },
      size: 80,
    },
  ];
}
