import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import { listReturnState } from "@/hooks/use-list-return";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import {
  DataGrid,
  DataGridContainer,
  DataGridScrollArea,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { DataGridPagination } from "@/components/ui/data-grid/data-grid-pagination";
import { useRole, useDeleteRole } from "../shared/use-role";
import { useGridPagination } from "@/hooks/use-grid-pagination";
import { Loader2 } from "lucide-react";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { useIsMobile } from "@/hooks/use-mobile";
import type { Role } from "@/types/role";
import SearchInput from "@/components/search-input";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { ErrorState } from "@/components/ui/error-state";
import EmptyComponent from "@/components/empty-component";
import { CardSkeletonGrid } from "@/components/loader/card-skeleton";
import RoleCard from "./role-card";
import { useRoleTable } from "./use-role-table";
import { ListPageShell } from "@/components/share/list-page-shell";
import { listGridMaxH } from "@/components/share/list-grid-max-h";
import { cn } from "@/lib/utils";
import { DocumentListActions } from "@/components/share/document-list-actions";
import { rowNumber } from "@/lib/row-number";
import { useWriteGate } from "../shared/use-write-gate";

export default function RoleComponent() {
  const navigate = useNavigate();
  const [deleteTarget, setDeleteTarget] = useState<Role | null>(null);
  const deleteRole = useDeleteRole();
  const isMobile = useIsMobile();
  const { params, search, setSearch, tableConfig } = useDataGridState();
  const useInfiniteScroll = !!isMobile;
  const { data, isLoading, error, refetch } = useRole(params, {
    enabled: !useInfiniteScroll,
  });

  const grid = useGridPagination<Role>({
    useListHook: useRole,
    params,
    enabled: useInfiniteScroll,
  });
  const t = useTranslations("systemAdmin.role");
  const tc = useTranslations("common");
  const tt = useTranslations("toast");
  // POST config/application-roles ตรวจ `system_admin.role.create`
  const gate = useWriteGate("system_admin.role");

  const items = useInfiniteScroll ? grid.items : (data?.data ?? []);
  const totalRecords = useInfiniteScroll
    ? grid.totalRecords
    : (data?.paginate?.total ?? 0);

  // ต้องเป็นตัวเดิมข้าม render — `useRoleTable` จำ columns ไว้โดยอิงตัวนี้
  const openRole = useCallback(
    (role: Role) =>
      navigate(`/system-admin/role/${role.id}`, listReturnState()),
    [navigate],
  );

  const table = useRoleTable({
    items,
    totalRecords,
    params,
    tableConfig,
    onEdit: openRole,
    onDelete: setDeleteTarget,
  });

  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      count={totalRecords}
      actions={
        <DocumentListActions
          onAdd={() => {
            if (gate.pass("create"))
              navigate("/system-admin/role/new", listReturnState());
          }}
          addDisabled={!gate.allowed("create")}
          addLabel={t("add")}
          hideExportPrint
        />
      }
      toolbar={
        <div className="flex w-full items-center gap-2">
          <div className="flex-1">
            <SearchInput defaultValue={search} onSearch={setSearch} />
          </div>
        </div>
      }
    >
      {isMobile ? (
        grid.isLoading ? (
          <CardSkeletonGrid />
        ) : grid.error ? (
          <ErrorState
            message={grid.error.message}
            onRetry={() => grid.refetch?.()}
          />
        ) : items.length > 0 ? (
          <>
            <ul aria-label={t("title")} className="grid grid-cols-1 gap-3">
              {items.map((item, i) => (
                <li key={item.id}>
                  <RoleCard
                    rowNo={rowNumber(useInfiniteScroll ? undefined : params, i)}
                    item={item}
                    onEdit={openRole}
                    onDelete={setDeleteTarget}
                  />
                </li>
              ))}
            </ul>
            {grid.hasMore && (
              <div
                ref={grid.sentinelRef}
                role="status"
                className="flex justify-center py-4"
              >
                {grid.isLoadingMore && (
                  <>
                    <Loader2
                      aria-hidden="true"
                      className="text-muted-foreground size-5 animate-spin"
                    />
                    <span className="sr-only">{tc("loading")}</span>
                  </>
                )}
              </div>
            )}
          </>
        ) : (
          <EmptyComponent />
        )
      ) : (
        <DataGrid
          table={table}
          recordCount={totalRecords}
          isLoading={isLoading}
          tableLayout={{ headerSticky: true }}
          emptyMessage={<EmptyComponent />}
        >
          <DataGridContainer
            className={cn("flex flex-col", listGridMaxH(false))}
          >
            <DataGridScrollArea>
              <DataGridTable />
            </DataGridScrollArea>
            <DataGridPagination />
          </DataGridContainer>
        </DataGrid>
      )}

      <DeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) =>
          !open && !deleteRole.isPending && setDeleteTarget(null)
        }
        title={t("deleteTitle")}
        description={t("deleteConfirm", { name: deleteTarget?.name ?? "" })}
        isPending={deleteRole.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteRole.mutate(deleteTarget.id, {
            onSuccess: () => {
              toast.success(tt("deleteSuccess", { entity: t("entity") }));
              setDeleteTarget(null);
            },
          });
        }}
      />
    </ListPageShell>
  );
}
