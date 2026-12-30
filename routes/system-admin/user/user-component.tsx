import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { listReturnState } from "@/hooks/use-list-return";
import { Download, MoreHorizontal, Printer } from "lucide-react";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import {
  DataGrid,
  DataGridContainer,
  DataGridScrollArea,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { DataGridPagination } from "@/components/ui/data-grid/data-grid-pagination";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUser, useUserAll, useDeleteUser } from "@/hooks/use-user";
import { useUserRoleReport } from "./use-user-role-report";
import { useGridPagination } from "@/hooks/use-grid-pagination";
import { Loader2 } from "lucide-react";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { useIsMobile } from "@/hooks/use-mobile";
import { CardSkeletonGrid } from "@/components/loader/card-skeleton";
import UserCard from "./user-card";
import type { User } from "@/types/workflows";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { WfHandoverDialog } from "@/routes/system-admin/workflow/wf-handover-dialog";
import {
  useWorkflowAssigneeHandover,
  useWorkflowAssigneeImpact,
  type WorkflowAssigneeReplacement,
} from "@/routes/system-admin/workflow/use-workflow-assignee-impact";
import { ListResultStatus } from "@/components/share/list-result-status";
import { ErrorState } from "@/components/ui/error-state";
import EmptyComponent from "@/components/empty-component";
import { cn } from "@/lib/utils";
import { useUserTable } from "./use-user-table";
import { useElementWidth } from "@/hooks/use-element-width";
import { defineEntitySource } from "@/components/filter/entity-filter-source";
import { useDepartment } from "@/hooks/use-department";
import type { Department } from "@/types/department";
import { useListFilters } from "@/hooks/use-list-filters";
import { ListToolbar } from "@/components/list-filter/list-toolbar";
import { SaveViewDialog } from "@/components/list-filter/save-view-dialog";
import { LIST_PAGE_KEYS } from "@/constant/list-page-keys";
import type { FilterFieldDef } from "@/types/list-filter";
import { ListPageShell } from "@/components/share/list-page-shell";
import { listGridMaxH } from "@/components/share/list-grid-max-h";
import { rowNumber } from "@/lib/row-number";

// แผนกของผู้ใช้ — `department_id|string:a,b` (users รับ IN) ค่าเดียวของ saved view เดิมอ่านได้
const USER_DEPARTMENT_ENTITY = defineEntitySource<Department>({
  fieldKey: "department_id",
  useListHook: useDepartment,
  getLabel: (d) => `${d.code} - ${d.name}`,
});

export default function UserComponent() {
  const navigate = useNavigate();
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [handoverTarget, setHandoverTarget] = useState<User | null>(null);
  // กดลบแล้วกำลังรอคำตอบว่าเขาถือ stage ไหนอยู่ — กันกดซ้ำระหว่างรอ
  const [checkingImpact, setCheckingImpact] = useState(false);
  const deleteUser = useDeleteUser();
  // ถามเฉพาะตอนกำลังจะลบจริง ไม่ใช่ทุกแถวในตาราง · ผูกกับคนที่อยู่ในกล่องไหนก็ได้ (ลบ หรือ ส่งมอบ)
  // ถ้าผูกแค่ deleteTarget พอสลับไปกล่องส่งมอบ key จะว่าง ข้อมูลหาย กล่องส่งมอบได้รายการ stage ว่าง
  const assigneeImpact = useWorkflowAssigneeImpact(
    (deleteTarget ?? handoverTarget)?.user_id,
  );
  const handover = useWorkflowAssigneeHandover();
  // คนแทนเลือกจากผู้ใช้ทั้ง BU ไม่ใช่แถวในตารางหน้านี้ — ตารางถูกค้น/แบ่งหน้าอยู่ (ค้นชื่อคนจะลบก่อนกดลบ
  // = เหลือแค่เขาคนเดียว dropdown ว่าง) · โหลดตอนเปิดกล่องลบ ให้พร้อมก่อนถึงกล่องส่งมอบ
  const { data: allUsers } = useUserAll(undefined, {
    enabled: !!(deleteTarget ?? handoverTarget),
  });
  // stage ที่ผู้ใช้ถืออยู่คนเดียวคือตัวที่จะเหลือคนอนุมัติ 0 คนเมื่อเขาหายไป ส่วน stage ที่มีคนอื่นอยู่ด้วย
  // ลบได้เลย ไม่ต้องหาคนแทน
  const soleStagesOf = (impact: typeof assigneeImpact.data) =>
    (impact?.stages ?? []).filter((stage) => stage.is_sole_assignee);
  const soleAssigneeStages = soleStagesOf(assigneeImpact.data);
  const isMobile = useIsMobile();
  const [saveViewDialogOpen, setSaveViewDialogOpen] = useState(false);
  const t = useTranslations("systemAdmin.user");
  const tc = useTranslations("common");
  const tw = useTranslations("systemAdmin.workflow");
  const { params, search, setSearch, tableConfig } = useDataGridState();
  const { printReport, exportCsv, isBusy } = useUserRoleReport();

  // แผนก = control "entity" — ทะเบียนยิงตอนเปิดตัวกรองเท่านั้น (ค้นที่ server
  // โหลดทีละหน้า) chip ดึงชื่อตาม id · เดิมเลือกได้ค่าเดียว ตอนนี้หลายค่า
  const userFilterFields = useMemo<FilterFieldDef[]>(
    () => [
      {
        key: "filter",
        section: "listView.sectionDocument",
        control: "entity",
        entity: USER_DEPARTMENT_ENTITY,
        labelKey: "systemAdmin.user.department",
      },
    ],
    [],
  );

  const lf = useListFilters({
    pageKey: LIST_PAGE_KEYS.USER,
    fields: userFilterFields,
  });

  const combinedParams = { ...params, filter: lf.filterParam };

  const useInfiniteScroll = !!isMobile;
  const listQuery = useUser(combinedParams, {
    enabled: !useInfiniteScroll,
    keepPrevious: true,
  });
  const { data, error, refetch, isPlaceholderData } = listQuery;

  const grid = useGridPagination<User>({
    useListHook: useUser,
    params: combinedParams,
    enabled: useInfiniteScroll,
  });

  const users = useInfiniteScroll ? grid.items : (data?.data ?? []);
  const totalRecords = useInfiniteScroll
    ? grid.totalRecords
    : (data?.paginate?.total ?? 0);
  // ผลเดิมว่างแล้วกำลังโหลดชุดใหม่ — โชว์ skeleton ไม่ใช่ข้อความว่างของเงื่อนไขเก่า
  const isLoading =
    listQuery.isLoading || (isPlaceholderData && users.length === 0);

  // ต้องเป็นตัวเดิมข้าม render — `useUserTable` จำ columns ไว้โดยอิงตัวนี้
  const openUser = useCallback(
    (user: User) =>
      navigate(`/system-admin/user/${user.user_id}`, listReturnState()),
    [navigate],
  );

  // ตารางเลือกขนาดคอลัมน์จากความกว้างของกล่องตัวเอง (ลบขอบ 1px สองข้างของ DataGridContainer)
  const [setGridBox, gridBoxWidth] = useElementWidth();
  const table = useUserTable({
    users,
    totalRecords,
    params,
    tableConfig,
    onEdit: openUser,
    onDelete: setDeleteTarget,
    containerWidth: gridBoxWidth == null ? undefined : gridBoxWidth - 2,
  });

  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      count={totalRecords}
      actions={
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Button
            size="sm"
            variant="outline"
            onClick={exportCsv}
            disabled={isBusy}
            aria-busy={isBusy}
            className="hidden sm:inline-flex"
          >
            {isBusy ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Download aria-hidden="true" />
            )}
            {tc("export")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={printReport}
            disabled={isBusy}
            className="hidden sm:inline-flex"
          >
            <Printer aria-hidden="true" />
            {tc("print")}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="icon"
                variant="outline"
                className="ml-auto h-11 w-11 shrink-0 sm:hidden"
                aria-label={tc("aria.moreActions")}
              >
                <MoreHorizontal aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={exportCsv} disabled={isBusy}>
                <Download aria-hidden="true" />
                {tc("export")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={printReport} disabled={isBusy}>
                <Printer aria-hidden="true" />
                {tc("print")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      }
      toolbar={
        <ListToolbar
          variant="row"
          search={search}
          onSearch={setSearch}
          lf={lf}
          fields={userFilterFields}
          onSaveViewClick={() => setSaveViewDialogOpen(true)}
        />
      }
    >
      <ListResultStatus
        busy={
          useInfiniteScroll
            ? grid.isLoading || !!grid.error
            : isLoading || isPlaceholderData
        }
        total={totalRecords}
        filtered={!!search || !!lf.filterParam || lf.activeFilters.length > 0}
      />
      {isMobile ? (
        grid.isLoading ? (
          <CardSkeletonGrid />
        ) : grid.error ? (
          <ErrorState
            message={grid.error.message}
            onRetry={() => grid.refetch?.()}
          />
        ) : users.length > 0 ? (
          <>
            <ul aria-label={t("title")} className="grid grid-cols-1 gap-3">
              {users.map((u, i) => (
                <li key={u.user_id}>
                  <UserCard
                    rowNo={rowNumber(useInfiniteScroll ? undefined : params, i)}
                    item={u}
                    onEdit={openUser}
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
        <div
          ref={setGridBox}
          aria-busy={isPlaceholderData || undefined}
          className={cn(
            "transition-opacity motion-reduce:transition-none",
            isPlaceholderData && "opacity-60",
          )}
        >
          <DataGrid
            table={table}
            recordCount={totalRecords}
            isLoading={isLoading}
            ariaLabel={t("title")}
            tableLayout={{ headerSticky: true }}
            emptyMessage={<EmptyComponent />}
          >
            <DataGridContainer
              className={cn(
                "flex flex-col",
                listGridMaxH(lf.activeFilters.length > 0),
              )}
            >
              <DataGridScrollArea>
                <DataGridTable />
              </DataGridScrollArea>
              <DataGridPagination />
            </DataGridContainer>
          </DataGrid>
        </div>
      )}

      <DeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) =>
          !open && !deleteUser.isPending && setDeleteTarget(null)
        }
        title={t("deleteTitle")}
        description={t("deleteConfirm", {
          name: deleteTarget
            ? `${deleteTarget.firstname} ${deleteTarget.lastname}`
            : "",
        })}
        isPending={deleteUser.isPending || checkingImpact}
        onConfirm={async () => {
          if (!deleteTarget || checkingImpact) return;
          // ยังโหลดไม่เสร็จ (กดเร็ว) หรือข้อมูลเก่ากำลังโหลดใหม่ (เพิ่งส่งมอบเสร็จ) ต้องรอคำตอบล่าสุด
          // ไม่งั้นลบไปทั้งที่เขายังถือ stage คนเดียว หรือเปิดกล่องส่งมอบซ้ำทั้งที่ส่งมอบไปแล้ว
          let impact = assigneeImpact.data;
          if (!impact || assigneeImpact.isFetching) {
            setCheckingImpact(true);
            impact = (await assigneeImpact.refetch()).data;
            setCheckingImpact(false);
          }
          // stage ที่เขาถือคนเดียวต้องมีคนรับช่วงก่อน ไม่งั้น stage นั้นเหลือคนอนุมัติ 0 คน แล้วเอกสาร
          // ที่รออยู่จะหยุดเดินโดยไม่มี error แจ้งใคร — ปุ่มอนุมัติหายไปเฉย ๆ
          if (soleStagesOf(impact).length > 0) {
            setHandoverTarget(deleteTarget);
            setDeleteTarget(null);
            return;
          }
          deleteUser.mutate(deleteTarget.user_id, {
            onSuccess: () => {
              toast.success(t("deleteSuccess"));
              setDeleteTarget(null);
            },
          });
        }}
      />

      <WfHandoverDialog
        open={!!handoverTarget}
        stages={soleAssigneeStages}
        leavingUserName={
          handoverTarget
            ? `${handoverTarget.firstname} ${handoverTarget.lastname}`
            : ""
        }
        candidates={(allUsers ?? []).filter(
          (u) => u.user_id !== handoverTarget?.user_id,
        )}
        isPending={handover.isPending}
        onCancel={() => setHandoverTarget(null)}
        onConfirm={(replacements: WorkflowAssigneeReplacement[]) => {
          if (!handoverTarget) return;
          handover.mutate(
            { userId: handoverTarget.user_id, replacements },
            {
              onSuccess: () => {
                toast.success(tw("handover.success"));
                // ส่งมอบเสร็จแล้วค่อยกลับไปที่กล่องยืนยันลบ ไม่ลบให้เองเงียบ ๆ เพราะผู้ใช้กดมาเพื่อ
                // "หาคนแทน" ไม่ได้ยืนยันการลบซ้ำอีกครั้ง
                setDeleteTarget(handoverTarget);
                setHandoverTarget(null);
              },
            },
          );
        }}
      />

      <SaveViewDialog
        open={saveViewDialogOpen}
        onOpenChange={setSaveViewDialogOpen}
        canManageBu={lf.view.canManageBu}
        existingNames={lf.view.existingNames}
        onSave={lf.view.saveOrUpdate}
      />
    </ListPageShell>
  );
}
