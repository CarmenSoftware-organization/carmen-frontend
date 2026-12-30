import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useTranslations } from "use-intl";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { CellAction } from "@/components/ui/cell-action";
import { useConfigTable } from "@/components/ui/data-grid/use-config-table";
import {
  columnSkeletons,
  customActionColumn,
} from "@/components/ui/data-grid/columns";
import { DataGridRowActions } from "@/components/ui/data-grid/data-grid-row-actions";
import { useDeleteGate } from "@/hooks/use-delete-gate";
import type { RunningCode } from "@/types/running-code";
import { exampleSegments, restartRule } from "./running-code-config";
import { isDefaultNote } from "./running-code-labels";
import {
  RunningCodeExample,
  RunningCodeTypeText,
  useRestartText,
  useRunningCodeTypeLabel,
} from "./running-code-cells";
import { useRunningCodeListActions } from "./running-code-list-actions";
import type { ParamsDto } from "@/types/params";
import type { useDataGridState } from "@/hooks/use-data-grid-state";

/**
 * กล่องกว้างเท่านี้ขึ้นไปจึงมีคอลัมน์ "เริ่มนับใหม่" — ผลรวม size เมื่อมีครบคือ 900
 * เผื่อให้ Note เหลือที่อ่านออก · แคบกว่านี้งบไม่พอ (ดู comment ที่ Note)
 */
const RESTART_MIN_WIDTH = 1000;

interface UseRunningCodeTableOptions {
  /** ความกว้างกล่องตารางที่วัดได้ — ยังไม่วัด = ใช้ชุดกล่องกว้าง */
  containerWidth?: number;
  runningCodes: RunningCode[];
  totalRecords: number;
  params: ParamsDto;
  tableConfig: ReturnType<typeof useDataGridState>["tableConfig"];
}

export function useRunningCodeTable({
  runningCodes,
  totalRecords,
  params,
  tableConfig,
  containerWidth,
}: UseRunningCodeTableOptions) {
  const tfl = useTranslations("field");
  const t = useTranslations("systemAdmin.runningCode");
  const showRestart =
    (containerWidth ?? Number.POSITIVE_INFINITY) >= RESTART_MIN_WIDTH;

  // ต้องคงที่ — ดู running-code-list-actions.ts
  const columns = useMemo<ColumnDef<RunningCode>[]>(
    () => [
      {
        accessorKey: "type",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={tfl("type")} />
        ),
        cell: ({ row }) => <TypeCell runningCode={row.original} />,
        // กว้างคงที่ (Note เป็นตัว grow) — ถ้าปล่อยแบ่งตามสัดส่วน บนจอ 4K Type กับ Note
        // ห่างกันราว 1,450px (skill carmen-blue-ui-design ข้อ 2) · บรรทัดหลักเป็นชื่อคนอ่าน
        // key ดิบบรรทัดรอง ยาวสุด "ACCOUNTS-RECEIVABLE-CREDIT-NOTE" 11px mono tracking-tight
        // ~197px + padding 24 = 221 (วัด 2026-11-26) — ส่วนที่ใช้แยก AP/AR อยู่ท้าย key
        // ตัดท้ายเมื่อไรแยกไม่ออก จึงต้องกว้างพอทั้งเส้น
        size: 222,
        meta: { skeleton: columnSkeletons.text },
      },
      {
        id: "example",
        // ตัวอย่างเลขที่เอกสาร — หน้านี้ตั้ง "รูปแบบ" คนดูอยากเห็นผลลัพธ์ ไม่ใช่ต้องเปิด
        // dialog ทีละแถว (ข้อ 8) · config ที่ตัวช่วยอ่านไม่ออกโชว์ — เหมือนค่าว่าง
        header: () => t("example"),
        enableSorting: false,
        cell: ({ row }) => (
          <RunningCodeExample
            segments={exampleSegments(row.original.config, new Date())}
          />
        ),
        // ยาวสุด "FA‹ASSET-CATEGORY›26110001" 185px + padding 24 = 209 (วัด 2026-11-26)
        size: 210,
        meta: { headerTitle: t("example"), skeleton: columnSkeletons.text },
      },
      ...(showRestart
        ? [
            {
              id: "restart",
              header: () => t("restartLabel"),
              enableSorting: false,
              cell: ({ row }) => <RestartCell runningCode={row.original} />,
              size: 240,
              meta: {
                headerTitle: t("restartLabel"),
                skeleton: columnSkeletons.text,
              },
            } satisfies ColumnDef<RunningCode>,
          ]
        : []),
      {
        accessorKey: "note",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={tfl("note")} />
        ),
        // note ที่ระบบเขียนให้ทุกแถวตอน Init ไม่บอกอะไร — โชว์เหมือนค่าว่าง
        cell: ({ row }) => {
          const { note } = row.original;
          return <TextCell text={isDefaultNote(note) ? null : note} />;
        },
        // คอลัมน์ข้อความยาวตัวเดียวของตาราง รับความกว้างที่เหลือ — ตัดด้วย truncate ตาม
        // ความกว้างจริง ไม่ใช่ที่ 24rem ตายตัวทั้งที่จอมีที่ · `size` คือความกว้างขั้นต่ำ:
        // ผลรวม size ต้องไม่เกินกล่องที่ tablet (662px) และ `getTotalSize()` นับคอลัมน์
        // select (55) ที่ไม่ได้เรนเดอร์ด้วย → 55+60+222+210+53+60 = 660
        size: 53,
        meta: {
          headerTitle: tfl("note"),
          skeleton: columnSkeletons.text,
          grow: true,
        },
      },
      customActionColumn<RunningCode>(({ row }) => (
        <ActionsCell runningCode={row.original} />
      )),
    ],
    [t, tfl, showRestart],
  );

  return useConfigTable<RunningCode>({
    data: runningCodes,
    columns,
    totalRecords,
    params,
    tableConfig,
    hideStatus: true,
  });
}

function TextCell({ text }: { readonly text: string | null | undefined }) {
  if (!text) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="block truncate" title={text}>
      {text}
    </span>
  );
}

function TypeCell({ runningCode }: { readonly runningCode: RunningCode }) {
  const typeLabel = useRunningCodeTypeLabel();
  const { onEdit } = useRunningCodeListActions();
  return (
    <CellAction
      onClick={() => onEdit(runningCode)}
      className="block w-full min-w-0"
    >
      <RunningCodeTypeText
        type={runningCode.type}
        label={typeLabel(runningCode.type)}
      />
    </CellAction>
  );
}

function RestartCell({ runningCode }: { readonly runningCode: RunningCode }) {
  const restartText = useRestartText();
  return <TextCell text={restartText(restartRule(runningCode.config))} />;
}

function ActionsCell({ runningCode }: { readonly runningCode: RunningCode }) {
  const typeLabel = useRunningCodeTypeLabel();
  const deleteGate = useDeleteGate();
  const { onDelete } = useRunningCodeListActions();
  return (
    <DataGridRowActions
      {...deleteGate}
      onDelete={() => onDelete(runningCode)}
      rowLabel={typeLabel(runningCode.type) ?? runningCode.type}
      activity={{ id: runningCode.id, label: runningCode.type }}
    />
  );
}
