import { ConfigMasterGrid } from "@/components/share/config-master-grid";
import { useMasterGridLayout } from "@/hooks/use-config-list-table";
import { useAccountingConfigEdit } from "../shared/use-accounting-config-edit";
import { StatusBadge } from "@/components/ui/status-badge";
import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { Building2, Plus } from "lucide-react";
import { toast } from "sonner";
import SearchInput from "@/components/search-input";
import { ListPageShell } from "@/components/share/list-page-shell";
import { Badge } from "@/components/ui/badge";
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
import {
  Field,
  FieldInput,
  FieldLabel,
  FieldSelect,
} from "@/components/ui/field";
import { SelectContent, SelectItem } from "@/components/ui/select";
import { StatusSwitch } from "@/components/ui/status-switch";
import { LookupChartOfAccount } from "@/components/lookup/lookup-chart-of-account";
import { indexColumn } from "@/components/ui/data-grid/columns";
import type {
  AssetCategoryAccountRef,
  AssetCategoryMaster,
  AssetCategoryPayload,
  AssetDepreciationMethod,
} from "@/types/accounting-master";
import { assetCategoryCrud } from "./use-asset-category";

// หมวดสินทรัพย์ต่อ BU มีหลักสิบ — ดึงหน้าเดียว 100 แถว และค้นฝั่ง server
const LIST_PARAMS = { page: 1, perpage: 100, sort: "code:asc" } as const;

const METHOD_LABEL: Record<AssetDepreciationMethod, string> = {
  straight_line: "Straight-line",
  declining_balance: "Declining balance",
  none: "No depreciation (land)",
};

function accountLabel(ref?: AssetCategoryAccountRef | null): string {
  return ref ? `${ref.code} · ${ref.description_1}` : "—";
}

function formatLife(months?: number | null): string {
  if (!months) return "—";
  const years = months / 12;
  return Number.isInteger(years) ? `${years} yrs` : `${months} mo`;
}

export default function AssetCategoryPage() {
  "use no memo";
  const [search, setSearch] = useState("");
  const listQuery = assetCategoryCrud.useList({
    ...LIST_PARAMS,
    search: search || undefined,
  });
  const createMutation = assetCategoryCrud.useCreate();
  const updateMutation = assetCategoryCrud.useUpdate();
  const deleteMutation = assetCategoryCrud.useDelete();
  const canEdit = useAccountingConfigEdit("accounting.config.asset");
  const [editing, setEditing] = useState<
    AssetCategoryMaster | null | undefined
  >();
  const [deleting, setDeleting] = useState<AssetCategoryMaster | null>(null);

  // **ต้อง memo** — โหลด list ไม่สำเร็จ `data` เป็น undefined แล้ว `?? []` เปล่า ๆ
  // ได้ array ใหม่ทุก render useReactTable จะ reset หน้า → setState → render วนไม่จบ
  // (วัดได้ CPU 2.8 วิในทุก 3 วิ) หน้านี้ "use no memo" คอมไพเลอร์ไม่ช่วย
  const rows = useMemo(() => listQuery.data?.data ?? [], [listQuery.data]);

  const columns = useMemo<ColumnDef<AssetCategoryMaster>[]>(
    () => [
      indexColumn<AssetCategoryMaster>(),
      {
        accessorKey: "code",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title="Category Code" />
        ),
        cell: ({ row }) => (
          <CellAction
            onClick={() => {
              setEditing(row.original);
            }}
          >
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
          <CellAction
            onClick={() => {
              setEditing(row.original);
            }}
          >
            {row.original.name}
          </CellAction>
        ),
      },
      {
        accessorKey: "depreciation_method",
        header: "Method",
        cell: ({ row }) => METHOD_LABEL[row.original.depreciation_method],
      },
      {
        accessorKey: "useful_life_months",
        header: "Useful Life",
        cell: ({ row }) => (
          <Badge data-standard-chip="" variant="outline" size="sm">
            {formatLife(row.original.useful_life_months)}
          </Badge>
        ),
      },
      {
        accessorKey: "asset_account_id",
        header: "Asset Cost A/C",
        cell: ({ row }) => (
          <span className="text-xs">
            {accountLabel(row.original.tb_asset_account)}
          </span>
        ),
      },
      {
        accessorKey: "accum_dep_account_id",
        header: "Accum Dep A/C",
        cell: ({ row }) => (
          <span className="text-xs">
            {accountLabel(row.original.tb_accum_dep_account)}
          </span>
        ),
      },
      {
        accessorKey: "dep_expense_account_id",
        header: "Dep Expense A/C",
        cell: ({ row }) => (
          <span className="text-xs">
            {accountLabel(row.original.tb_dep_expense_account)}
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
            onDelete={canEdit ? () => setDeleting(row.original) : undefined}
          />
        ),
        enableSorting: false,
      },
    ],
    [canEdit],
  );

  const { gridRef, gridWidth, ...responsive } = useMasterGridLayout(columns, {
    grow: "name",
    widths: {
      code: 120,
      name: 180,
      depreciation_method: 140,
      useful_life_months: 110,
      asset_account_id: 180,
      accum_dep_account_id: 180,
      dep_expense_account_id: 180,
      is_active: 100,
      actions: 60,
    },
    secondary: [
      "dep_expense_account_id",
      "accum_dep_account_id",
      "asset_account_id",
      "depreciation_method",
    ],
  });

  const table = useReactTable({
    data: rows,
    ...responsive,
    getCoreRowModel: getCoreRowModel(),
  });

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <ListPageShell
      title="Asset Categories"
      description="Fixed asset categories, default useful life and depreciation method, and the GL accounts asset documents post to"
      toolbar={
        <SearchInput
          defaultValue={search}
          onSearch={setSearch}
          onInputChange={setSearch}
        />
      }
      actions={
        canEdit ? (
          <Button size="sm" onClick={() => setEditing(null)}>
            <Plus className="size-4" /> Add Asset Category
          </Button>
        ) : undefined
      }
    >
      <div className="bg-muted/30 flex flex-wrap items-center gap-2 rounded-md px-3 py-2 text-xs [&>svg]:shrink-0">
        <Building2 className="text-primary size-4" />
        <span className="font-medium">Three-leg accounting mapping:</span>
        <span className="text-muted-foreground">
          Each asset category specifies the Asset Cost (BS), Accumulated
          Depreciation (contra-asset BS), and Depreciation Expense (P&L)
          accounts. Land uses no depreciation and needs only the cost account.
        </span>
      </div>
      {listQuery.isError && (
        <ErrorState
          error={listQuery.error}
          message="Unable to load asset categories"
          onRetry={() => void listQuery.refetch()}
        />
      )}
      <ConfigMasterGrid
        table={table}
        gridRef={gridRef}
        gridWidth={gridWidth}
        labels={{
          code: "Category Code",
          name: "Name",
          depreciation_method: "Method",
          useful_life_months: "Useful Life",
          asset_account_id: "Asset Cost A/C",
          accum_dep_account_id: "Accum Dep A/C",
          dep_expense_account_id: "Dep Expense A/C",
          is_active: "Status",
        }}
        titleColumn="code"
        isLoading={listQuery.isLoading}
      />
      <AssetCategoryDialog
        readOnly={!!editing && !canEdit}
        key={editing?.id ?? "new"}
        open={editing !== undefined}
        item={editing ?? null}
        saving={saving}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(undefined);
          }
        }}
        onSave={(value) => {
          // error ขึ้น toast จาก MutationCache กลาง — dialog คงเปิดไว้ให้แก้ต่อ
          const done = () => {
            toast.success(
              editing ? "Asset category updated" : "Asset category created",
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
        title="Delete asset category?"
        description={
          deleting ? `Delete ${deleting.code} — ${deleting.name}?` : undefined
        }
        onConfirm={() => {
          if (!deleting) return;
          deleteMutation.mutate(deleting.id, {
            onSuccess: () => toast.success("Asset category deleted"),
            onSettled: () => setDeleting(null),
          });
        }}
      />
    </ListPageShell>
  );
}

function AssetCategoryDialog({
  open,
  readOnly = false,
  item,
  saving,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  readOnly?: boolean;
  item: AssetCategoryMaster | null;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (value: AssetCategoryPayload) => void;
}) {
  const [code, setCode] = useState(item?.code ?? "");
  const [name, setName] = useState(item?.name ?? "");
  const [nameLocal, setNameLocal] = useState(item?.name_local ?? "");
  const [method, setMethod] = useState<AssetDepreciationMethod>(
    item?.depreciation_method ?? "straight_line",
  );
  const [lifeMonths, setLifeMonths] = useState<number | "">(
    item?.useful_life_months ?? 60,
  );
  const [salvageRate, setSalvageRate] = useState<number>(
    item?.salvage_rate ?? 0,
  );
  // picker ใช้ "รหัสบัญชี" เป็น value แต่ API ต้องการ id — เก็บทั้งคู่
  const [assetAcc, setAssetAcc] = useState({
    code: item?.tb_asset_account?.code ?? "",
    id: item?.asset_account_id ?? "",
  });
  const [accumDepAcc, setAccumDepAcc] = useState({
    code: item?.tb_accum_dep_account?.code ?? "",
    id: item?.accum_dep_account_id ?? "",
  });
  const [depExpAcc, setDepExpAcc] = useState({
    code: item?.tb_dep_expense_account?.code ?? "",
    id: item?.dep_expense_account_id ?? "",
  });
  const [active, setActive] = useState(item?.is_active ?? true);

  const isLand = method === "none";
  const lifeValid = isLand || (typeof lifeMonths === "number" && lifeMonths > 0);
  const accountsValid =
    !!assetAcc.id && (isLand || (!!accumDepAcc.id && !!depExpAcc.id));
  const canSave =
    !!code.trim() && !!name.trim() && lifeValid && accountsValid && !saving;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="@container max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {readOnly
              ? "Asset Category Detail"
              : item
                ? "Edit Asset Category"
                : "Add Asset Category"}
          </DialogTitle>
          <DialogDescription>
            Defaults copied to each Asset Register line, and the GL accounts
            used for posting. Changes apply to documents created afterwards.
          </DialogDescription>
        </DialogHeader>
        <fieldset
          disabled={readOnly}
          className="grid gap-4 py-2 @md:grid-cols-2"
        >
          <Field>
            <FieldLabel htmlFor="ast-code" required>
              Category Code
            </FieldLabel>
            <FieldInput
              id="ast-code"
              value={code}
              disabled={!!item}
              maxLength={20}
              placeholder="e.g. FFE, VEH, BLDG"
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </Field>
          <Field>
            <FieldLabel required>Depreciation Method</FieldLabel>
            <FieldSelect
              value={method}
              onValueChange={(value) =>
                setMethod(value as AssetDepreciationMethod)
              }
              disabled={readOnly}
            >
              <SelectContent>
                {(Object.keys(METHOD_LABEL) as AssetDepreciationMethod[]).map(
                  (key) => (
                    <SelectItem key={key} value={key}>
                      {METHOD_LABEL[key]}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </FieldSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor="ast-name" required>
              Name
            </FieldLabel>
            <FieldInput
              id="ast-name"
              value={name}
              maxLength={100}
              placeholder="e.g. Furniture, Fixtures & Equipment"
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ast-name-local">Local Name</FieldLabel>
            <FieldInput
              id="ast-name-local"
              value={nameLocal}
              maxLength={100}
              placeholder="เช่น เฟอร์นิเจอร์และอุปกรณ์"
              onChange={(e) => setNameLocal(e.target.value)}
            />
          </Field>
          {!isLand && (
            <>
              <Field>
                <FieldLabel htmlFor="ast-life" required>
                  Useful Life (Months)
                </FieldLabel>
                <FieldInput
                  id="ast-life"
                  type="number"
                  min={1}
                  step={1}
                  value={lifeMonths}
                  onChange={(e) =>
                    setLifeMonths(
                      e.target.value === ""
                        ? ""
                        : Math.max(0, Math.trunc(Number(e.target.value))),
                    )
                  }
                />
                {typeof lifeMonths === "number" && lifeMonths > 0 && (
                  <span className="text-muted-foreground text-xs">
                    = {(lifeMonths / 12).toFixed(lifeMonths % 12 ? 1 : 0)}{" "}
                    years
                  </span>
                )}
              </Field>
              <Field>
                <FieldLabel htmlFor="ast-salvage">Salvage Value (%)</FieldLabel>
                <FieldInput
                  id="ast-salvage"
                  type="number"
                  min={0}
                  max={100}
                  step={0.01}
                  value={salvageRate}
                  onChange={(e) =>
                    setSalvageRate(
                      Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    )
                  }
                />
              </Field>
            </>
          )}
          <Field className="@md:col-span-2">
            <FieldLabel required>
              Asset Cost Account (Balance Sheet Asset)
            </FieldLabel>
            <LookupChartOfAccount
              value={assetAcc.code}
              category="asset"
              demoFallback={false}
              readOnly={readOnly}
              placeholder="Select asset cost account"
              onValueChange={(value, account) =>
                setAssetAcc({ code: value, id: account?.id ?? "" })
              }
            />
          </Field>
          {!isLand && (
            <>
              <Field>
                <FieldLabel required>Accumulated Dep A/C</FieldLabel>
                <LookupChartOfAccount
                  value={accumDepAcc.code}
                  category="asset"
                  demoFallback={false}
                  readOnly={readOnly}
                  placeholder="Select accumulated dep account"
                  onValueChange={(value, account) =>
                    setAccumDepAcc({ code: value, id: account?.id ?? "" })
                  }
                />
              </Field>
              <Field>
                <FieldLabel required>Dep Expense A/C</FieldLabel>
                <LookupChartOfAccount
                  value={depExpAcc.code}
                  category="expense"
                  demoFallback={false}
                  readOnly={readOnly}
                  placeholder="Select depreciation expense account"
                  onValueChange={(value, account) =>
                    setDepExpAcc({ code: value, id: account?.id ?? "" })
                  }
                />
              </Field>
            </>
          )}
          <div className="@md:col-span-2">
            <StatusSwitch
              id="asset-category-active"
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
                  depreciation_method: method,
                  // ที่ดินไม่คิดค่าเสื่อม — backend ล้างช่องเหล่านี้เองอยู่แล้ว ส่ง null ให้ตรงกัน
                  useful_life_months: isLand ? null : Number(lifeMonths),
                  salvage_rate: isLand ? 0 : salvageRate,
                  asset_account_id: assetAcc.id,
                  accum_dep_account_id: isLand ? null : accumDepAcc.id,
                  dep_expense_account_id: isLand ? null : depExpAcc.id,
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
