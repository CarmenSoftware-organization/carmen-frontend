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
import type {
  AssetLocationMaster,
  AssetLocationPayload,
} from "@/types/accounting-master";
import { assetLocationCrud } from "@/hooks/use-asset-master";

// master ต่อ BU มีหลักสิบ — ดึงหน้าเดียว 100 แถว และค้นฝั่ง server
const LIST_PARAMS = { page: 1, perpage: 100, sort: "code:asc" } as const;

export default function AssetLocationPage() {
  "use no memo";
  const [search, setSearch] = useState("");
  const listQuery = assetLocationCrud.useList({
    ...LIST_PARAMS,
    search: search || undefined,
  });
  const createMutation = assetLocationCrud.useCreate();
  const updateMutation = assetLocationCrud.useUpdate();
  const deleteMutation = assetLocationCrud.useDelete();
  const canEdit = useAccountingConfigEdit("accounting.config.asset");
  // API ตรวจ create / update / delete แยกกัน — ปุ่มเพิ่มกับปุ่มลบจึงอ่านคีย์ของตัวเอง ไม่ใช่ update
  const { deleteDenied, deletePermission, writeDisabled, writeDisabledTitle } =
    useDeleteGate("accounting.config.asset");
  const [editing, setEditing] = useState<
    AssetLocationMaster | null | undefined
  >();
  const [deleting, setDeleting] = useState<AssetLocationMaster | null>(null);

  // **ต้อง memo** — โหลด list ไม่สำเร็จ `data` เป็น undefined แล้ว `?? []` เปล่า ๆ
  // ได้ array ใหม่ทุก render useReactTable จะ reset หน้า → setState → render วนไม่จบ
  const rows = useMemo(() => listQuery.data?.data ?? [], [listQuery.data]);

  const columns = useMemo<ColumnDef<AssetLocationMaster>[]>(
    () => [
      indexColumn<AssetLocationMaster>(),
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
      is_active: 100,
      actions: 60,
    },
    secondary: [],
  });

  const table = useReactTable({
    data: rows,
    ...responsive,
    getCoreRowModel: getCoreRowModel(),
  });

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <ListPageShell
      title="Asset Locations"
      description="Places where assets are kept, such as a building, floor or room"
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
          Add Asset Location
        </MasterAddButton>
      }
    >
      {listQuery.isError && (
        <ErrorState
          error={listQuery.error}
          message="Unable to load asset locations"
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
          is_active: "Status",
        }}
        titleColumn="code"
        isLoading={listQuery.isLoading}
      />
      <AssetLocationDialog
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
              editing ? "Asset Location updated" : "Asset Location created",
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
        title="Delete asset location?"
        description={
          deleting ? `Delete ${deleting.code} — ${deleting.name}?` : undefined
        }
        onConfirm={() => {
          if (!deleting) return;
          deleteMutation.mutate(deleting.id, {
            onSuccess: () => toast.success("Asset Location deleted"),
            onSettled: () => setDeleting(null),
          });
        }}
      />
    </ListPageShell>
  );
}

function AssetLocationDialog({
  open,
  readOnly = false,
  item,
  saving,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  readOnly?: boolean;
  item: AssetLocationMaster | null;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (value: AssetLocationPayload) => void;
}) {
  const [code, setCode] = useState(item?.code ?? "");
  const [name, setName] = useState(item?.name ?? "");
  const [nameLocal, setNameLocal] = useState(item?.name_local ?? "");
  const [note, setNote] = useState(item?.note ?? "");
  const [active, setActive] = useState(item?.is_active ?? true);

  const canSave = !!code.trim() && !!name.trim() && !saving;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="@container max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {readOnly
              ? "Asset Location Detail"
              : item
                ? "Edit Asset Location"
                : "Add Asset Location"}
          </DialogTitle>
          <DialogDescription>
            Used on the Asset Register and each asset to record where it is
            kept.
          </DialogDescription>
        </DialogHeader>
        <fieldset
          disabled={readOnly}
          className="grid gap-4 py-2 @md:grid-cols-2"
        >
          <Field>
            <FieldLabel htmlFor="ast-loc-code" required>
              Code
            </FieldLabel>
            <FieldInput
              id="ast-loc-code"
              value={code}
              disabled={!!item}
              maxLength={20}
              placeholder="e.g. HO, WH1"
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ast-loc-name" required>
              Name
            </FieldLabel>
            <FieldInput
              id="ast-loc-name"
              value={name}
              maxLength={100}
              placeholder="e.g. Head Office"
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field className="@md:col-span-2">
            <FieldLabel htmlFor="ast-loc-name-local">Local Name</FieldLabel>
            <FieldInput
              id="ast-loc-name-local"
              value={nameLocal}
              maxLength={100}
              onChange={(e) => setNameLocal(e.target.value)}
            />
          </Field>
          <Field className="@md:col-span-2">
            <FieldLabel htmlFor="ast-loc-note">Note</FieldLabel>
            <FieldInput
              id="ast-loc-note"
              value={note}
              maxLength={255}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <div className="@md:col-span-2">
            <StatusSwitch
              id="ast-loc-active"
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
