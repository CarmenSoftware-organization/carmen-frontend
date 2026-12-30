import { ConfigMasterGrid } from "@/components/share/config-master-grid";
import { useMasterGridLayout } from "@/hooks/use-config-list-table";
import { useAccountingConfigEdit } from "../shared/use-accounting-config-edit";
import { useDeleteGate } from "@/hooks/use-delete-gate";
import { MasterAddButton } from "../shared/master-add-button";
import { StatusBadge } from "@/components/ui/status-badge";
import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { toast } from "sonner";
import SearchInput from "@/components/search-input";
import { ListPageShell } from "@/components/share/list-page-shell";
import { Button } from "@/components/ui/button";
import { DataGridRowActions } from "@/components/ui/data-grid/data-grid-row-actions";
import { CellAction } from "@/components/ui/cell-action";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { ErrorState } from "@/components/ui/error-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldInput, FieldLabel } from "@/components/ui/field";
import { StatusSwitch } from "@/components/ui/status-switch";
import { indexColumn } from "@/components/ui/data-grid/columns";
import { LookupCostCenter } from "@/components/lookup/lookup-cost-center";
import type {
  AssetDepartmentMaster,
  AssetDepartmentPayload,
} from "@/types/accounting-master";
import { assetDepartmentCrud } from "@/hooks/use-asset-master";

// master ต่อ BU มีหลักสิบ — ดึงหน้าเดียว 100 แถว และค้นฝั่ง server
const LIST_PARAMS = { page: 1, perpage: 100, sort: "code:asc" } as const;

export default function AssetDepartmentPage() {
  "use no memo";
  const [search, setSearch] = useState("");
  const listQuery = assetDepartmentCrud.useList({
    ...LIST_PARAMS,
    search: search || undefined,
  });
  const createMutation = assetDepartmentCrud.useCreate();
  const updateMutation = assetDepartmentCrud.useUpdate();
  const deleteMutation = assetDepartmentCrud.useDelete();
  const canEdit = useAccountingConfigEdit("accounting.config.asset");
  // API ตรวจ create / update / delete แยกกัน — ปุ่มเพิ่มกับปุ่มลบจึงอ่านคีย์ของตัวเอง ไม่ใช่ update
  const { deleteDenied, deletePermission, writeDisabled, writeDisabledTitle } =
    useDeleteGate("accounting.config.asset");
  const [editing, setEditing] = useState<
    AssetDepartmentMaster | null | undefined
  >();
  const [deleting, setDeleting] = useState<AssetDepartmentMaster | null>(null);

  // **ต้อง memo** — โหลด list ไม่สำเร็จ `data` เป็น undefined แล้ว `?? []` เปล่า ๆ
  // ได้ array ใหม่ทุก render useReactTable จะ reset หน้า → setState → render วนไม่จบ
  const rows = useMemo(() => listQuery.data?.data ?? [], [listQuery.data]);

  const columns = useMemo<ColumnDef<AssetDepartmentMaster>[]>(
    () => [
      indexColumn<AssetDepartmentMaster>(),
      {
        accessorKey: "code",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title="Code" />
        ),
        cell: ({ row }) => (
          <CellAction onClick={() => setEditing(row.original)}>
            <span className="font-mono font-semibold">{row.original.code}</span>
          </CellAction>
        ),
      },
      {
        accessorKey: "name",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title="Name" />
        ),
        cell: ({ row }) => (
          <CellAction onClick={() => setEditing(row.original)}>
            {row.original.name}
          </CellAction>
        ),
      },
      {
        id: "cost_center",
        header: "Cost Center",
        accessorFn: (row) =>
          row.cost_center
            ? `${row.cost_center.code} · ${row.cost_center.name}`
            : "—",
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.cost_center
              ? `${row.original.cost_center.code} · ${row.original.cost_center.name}`
              : "—"}
          </span>
        ),
      },
      {
        accessorKey: "is_active",
        header: "Status",
        cell: ({ row }) => <StatusBadge active={row.original.is_active} />,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <DataGridRowActions
            activity={{ id: row.original.id }}
            onDelete={() => setDeleting(row.original)}
            deleteDenied={deleteDenied}
            deletePermission={deletePermission}
            writeDisabled={writeDisabled}
            writeDisabledTitle={writeDisabledTitle}
          />
        ),
        enableSorting: false,
      },
    ],
    [deleteDenied, deletePermission, writeDisabled, writeDisabledTitle],
  );

  const { gridRef, gridWidth, ...responsive } = useMasterGridLayout(columns, {
    grow: "name",
    widths: {
      code: 120,
      name: 200,
      cost_center: 220,
      is_active: 100,
      actions: 60,
    },
    secondary: ["cost_center"],
  });

  const table = useReactTable({
    data: rows,
    ...responsive,
    getCoreRowModel: getCoreRowModel(),
  });

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <ListPageShell
      title="Asset Departments"
      description="Departments that own assets. A Cost Center can be linked as a default; it is optional and each Asset Register can override it"
      toolbar={
        <SearchInput
          defaultValue={search}
          onSearch={setSearch}
          onInputChange={setSearch}
        />
      }
      actions={
        <MasterAddButton
          permissionPrefix="accounting.config.asset"
          onClick={() => setEditing(null)}
        >
          Add Asset Department
        </MasterAddButton>
      }
    >
      {listQuery.isError && (
        <ErrorState
          error={listQuery.error}
          message="Unable to load asset departments"
          onRetry={() => void listQuery.refetch()}
        />
      )}
      <ConfigMasterGrid
        table={table}
        gridRef={gridRef}
        gridWidth={gridWidth}
        labels={{
          code: "Code",
          name: "Name",
          cost_center: "Cost Center",
          is_active: "Status",
        }}
        titleColumn="code"
        isLoading={listQuery.isLoading}
      />
      <AssetDepartmentDialog
        readOnly={!!editing && !canEdit}
        key={editing?.id ?? "new"}
        open={editing !== undefined}
        item={editing ?? null}
        saving={saving}
        onOpenChange={(open) => {
          if (!open) setEditing(undefined);
        }}
        onSave={(value) => {
          // error ขึ้น toast จาก MutationCache กลาง — dialog คงเปิดไว้ให้แก้ต่อ
          // (รหัสซ้ำ / ลบไม่ได้เพราะมีใบอ้างอยู่ = 409 พร้อมข้อความจาก error catalog)
          const done = () => {
            toast.success(
              editing ? "Asset Department updated" : "Asset Department created",
            );
            setEditing(undefined);
          };
          if (editing) {
            const { code: _code, ...rest } = value;
            updateMutation.mutate(
              { ...rest, id: editing.id, doc_version: editing.doc_version },
              { onSuccess: done },
            );
          } else {
            createMutation.mutate(value, { onSuccess: done });
          }
        }}
      />
      <DeleteDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete asset department?"
        description={
          deleting ? `Delete ${deleting.code} — ${deleting.name}?` : undefined
        }
        onConfirm={() => {
          if (!deleting) return;
          deleteMutation.mutate(deleting.id, {
            onSuccess: () => toast.success("Asset Department deleted"),
            onSettled: () => setDeleting(null),
          });
        }}
      />
    </ListPageShell>
  );
}

function AssetDepartmentDialog({
  open,
  readOnly = false,
  item,
  saving,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  readOnly?: boolean;
  item: AssetDepartmentMaster | null;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (value: AssetDepartmentPayload) => void;
}) {
  const [code, setCode] = useState(item?.code ?? "");
  const [name, setName] = useState(item?.name ?? "");
  const [nameLocal, setNameLocal] = useState(item?.name_local ?? "");
  const [note, setNote] = useState(item?.note ?? "");
  const [costCenterId, setCostCenterId] = useState<string | null>(
    item?.cost_center_id ?? null,
  );
  const [active, setActive] = useState(item?.is_active ?? true);

  const canSave = !!code.trim() && !!name.trim() && !saving;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="@container max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {readOnly
              ? "Asset Department Detail"
              : item
                ? "Edit Asset Department"
                : "Add Asset Department"}
          </DialogTitle>
          <DialogDescription>
            The linked Cost Center is only a default — an Asset Register can
            pick a different one.
          </DialogDescription>
        </DialogHeader>
        <fieldset
          disabled={readOnly}
          className="grid gap-4 py-2 @md:grid-cols-2"
        >
          <Field>
            <FieldLabel htmlFor="ast-dept-code" required>
              Code
            </FieldLabel>
            <FieldInput
              id="ast-dept-code"
              value={code}
              disabled={!!item}
              maxLength={20}
              placeholder="e.g. HK, ENG"
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ast-dept-name" required>
              Name
            </FieldLabel>
            <FieldInput
              id="ast-dept-name"
              value={name}
              maxLength={100}
              placeholder="e.g. Housekeeping"
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field className="@md:col-span-2">
            <FieldLabel htmlFor="ast-dept-name-local">Local Name</FieldLabel>
            <FieldInput
              id="ast-dept-name-local"
              value={nameLocal}
              maxLength={100}
              onChange={(e) => setNameLocal(e.target.value)}
            />
          </Field>
          <Field className="@md:col-span-2">
            <FieldLabel>Cost Center (optional)</FieldLabel>
            <LookupCostCenter
              value={costCenterId}
              allowDeselect
              modal
              disabled={readOnly}
              onValueChange={(id) => setCostCenterId(id)}
            />
          </Field>
          <Field className="@md:col-span-2">
            <FieldLabel htmlFor="ast-dept-note">Note</FieldLabel>
            <FieldInput
              id="ast-dept-note"
              value={note}
              maxLength={255}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <div className="@md:col-span-2">
            <StatusSwitch
              id="ast-dept-active"
              checked={active}
              onCheckedChange={setActive}
            />
          </div>
        </fieldset>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {readOnly ? "Close" : "Cancel"}
          </Button>
          {!readOnly && (
            <Button
              disabled={!canSave}
              onClick={() =>
                onSave({
                  code: code.trim(),
                  name: name.trim(),
                  name_local: nameLocal.trim() || null,
                  cost_center_id: costCenterId,
                  note: note.trim() || null,
                  is_active: active,
                })
              }
            >
              {saving ? "Saving…" : item ? "Save" : "Create"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
