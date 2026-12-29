import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useTranslations, useLocale } from "use-intl";
import { Lock } from "lucide-react";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { CellAction } from "@/components/ui/cell-action";
import { useConfigTable } from "@/components/ui/data-grid/use-config-table";
import {
  customActionColumn,
  statusColumn,
} from "@/components/ui/data-grid/columns";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { WorkflowDto } from "@/types/workflows";
import type { ParamsDto } from "@/types/params";
import type { useDataGridState } from "@/hooks/use-data-grid-state";
import { formatRelativeTime } from "@/lib/relative-time";
import { cn } from "@/lib/utils";
import WfFlowStrip from "./wf-flow-strip";
import WfScopeLine from "./wf-scope-line";
import { useWfListActions } from "./wf-list-actions";
import WfRowActions from "./wf-row-actions";

interface UseWfTableOptions {
  workflows: WorkflowDto[];
  totalRecords: number;
  params: ParamsDto;
  tableConfig: ReturnType<typeof useDataGridState>["tableConfig"];
}

export function useWfTable({
  workflows,
  totalRecords,
  params,
  tableConfig,
}: UseWfTableOptions) {
  const t = useTranslations("systemAdmin.workflow");
  const tfl = useTranslations("field");
  const locale = useLocale();

  // ต้องคงที่ — ดู wf-list-actions.ts
  const columns = useMemo<ColumnDef<WorkflowDto>[]>(
    () => [
      {
        accessorKey: "name",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={tfl("name")} />
        ),
        cell: ({ row }) => <NameCell workflow={row.original} />,
      },
      {
        id: "flow",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={t("flow")} />
        ),
        cell: ({ row }) => (
          // div นี้รับ line-clamp-2 ของ DataGrid แทน — ใส่ที่แถบตรง ๆ จะทับ flex
          <div>
            <WfFlowStrip workflow={row.original} />
          </div>
        ),
        size: 460,
        enableSorting: false,
      },
      {
        id: "updated",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={tfl("updated")} />
        ),
        cell: ({ row }) => {
          const updated = row.original.audit?.updated;
          if (!updated?.at) {
            return <span className="text-muted-foreground">—</span>;
          }
          const relative = formatRelativeTime(updated.at, locale);
          const absolute = new Date(updated.at).toLocaleString(locale);
          return (
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <div className="flex flex-col gap-0">
                  <span className="text-foreground">{relative}</span>
                  {updated.name && (
                    <span className="text-muted-foreground truncate text-xs">
                      {updated.name}
                    </span>
                  )}
                </div>
              </TooltipTrigger>
              <TooltipContent side="top">
                {absolute}
                {updated.name && ` · ${updated.name}`}
              </TooltipContent>
            </Tooltip>
          );
        },
        size: 160,
      },

      statusColumn<WorkflowDto>(tfl),
      customActionColumn<WorkflowDto>(({ row }) => (
        <ActionsCell workflow={row.original} />
      )),
    ],
    [t, tfl, locale],
  );

  return useConfigTable<WorkflowDto>({
    data: workflows,
    columns,
    totalRecords,
    params,
    tableConfig,
    hideStatus: true,
    activity: { id: (r) => r.id, label: (r) => r.name },
  });
}

function NameCell({ workflow }: { readonly workflow: WorkflowDto }) {
  const tfl = useTranslations("field");
  const { onEdit } = useWfListActions();
  const inactive = !workflow.is_active;
  return (
    // data-slot: กันไม่ให้ line-clamp-2 ของ DataGrid ทับ flex จนบรรทัดย่อยไปติดชื่อ
    <div data-slot="wf-name-cell" className="flex flex-col items-start gap-0.5">
      <CellAction onClick={() => onEdit(workflow)}>
        <span
          className={cn(
            "inline-flex items-center gap-1.5",
            inactive && "text-muted-foreground",
          )}
        >
          {inactive && (
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <Lock className="size-3 shrink-0" aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent side="top">{tfl("inactive")}</TooltipContent>
            </Tooltip>
          )}
          <span
            className={cn(
              inactive && "decoration-muted-foreground/40 line-through",
            )}
          >
            {workflow.name || "..."}
          </span>
        </span>
      </CellAction>
      <WfScopeLine workflow={workflow} />
    </div>
  );
}

function ActionsCell({ workflow }: { readonly workflow: WorkflowDto }) {
  const { onToggleActive, onDuplicate, onDelete, pendingId } =
    useWfListActions();
  return (
    <WfRowActions
      workflow={workflow}
      onToggleActive={onToggleActive}
      onDuplicate={onDuplicate}
      onDelete={onDelete}
      isPending={pendingId === workflow.id}
    />
  );
}
