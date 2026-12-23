import { ConfigMasterGrid } from "@/components/share/config-master-grid";
import { useMasterGridLayout } from "@/hooks/use-config-list-table";
import { useAccountingConfigEdit } from "../shared/use-accounting-config-edit";
import { useDeleteGate } from "@/hooks/use-delete-gate";
import { MasterAddButton } from "../shared/master-add-button";
import { StatusBadge } from "@/components/ui/status-badge";
import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { Building2 } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { LineDimensionStrip } from "@/components/dimension/line-dimension-strip";
import { LookupCostCenter } from "@/components/lookup/lookup-cost-center";
import { useGlDimensions } from "@/hooks/use-gl-dimensions";
import { toDimensionPayload } from "@/lib/dimension-payload";
import type { DimensionRef } from "@/types/gl-dimension";
import { StatusSwitch } from "@/components/ui/status-switch";
import { LookupChartOfAccount } from "@/components/lookup/lookup-chart-of-account";
import { indexColumn } from "@/components/ui/data-grid/columns";
import type {
  AssetCategoryAccountRef,
  AssetCategoryLegKey,
  AssetCategoryMaster,
  AssetCategoryPayload,
  AssetTrackingMode,
} from "@/types/accounting-master";
import { assetCategoryCrud } from "./use-asset-category";

// หมวดสินทรัพย์ต่อ BU มีหลักสิบ — ดึงหน้าเดียว 100 แถว และค้นฝั่ง server
const LIST_PARAMS = { page: 1, perpage: 100, sort: "code:asc" } as const;

const TRACKING_LABEL: Record<AssetTrackingMode, string> = {
  unit: "Unit",
  lot: "Lot",
};

const LEGS: { key: AssetCategoryLegKey; label: string }[] = [
  { key: "asset_cost", label: "Asset Cost" },
  { key: "accum_dep", label: "Accumulated Depreciation" },
  { key: "dep_expense", label: "Depreciation Expense" },
];

/** ซากต่อชิ้นตั้งต้น (บาท) ตาม FRD */
const DEFAULT_SALVAGE = 1;

function accountLabel(ref?: AssetCategoryAccountRef | null): string {
  return ref ? `${ref.code} · ${ref.description_1}` : "—";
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
  // API ตรวจ create / update / delete แยกกัน — ปุ่มเพิ่มกับปุ่มลบจึงอ่านคีย์ของตัวเอง ไม่ใช่ update
  const { deleteDenied, deletePermission, writeDisabled, writeDisabledTitle } =
    useDeleteGate("accounting.config.asset");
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
        accessorKey: "useful_life_years",
        header: "Life (yrs)",
        cell: ({ row }) => {
          const { calc_depre, useful_life_years, invalid_life_count } =
            row.original;
          return (
            <div className="flex flex-col gap-0.5">
              <span>
                {calc_depre && useful_life_years ? useful_life_years : "—"}
              </span>
              {(invalid_life_count ?? 0) > 0 && (
                <span className="text-warning-ink text-xs">
                  {invalid_life_count} items have a life that is not whole
                  years
                </span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "calc_depre",
        header: "Calc Depre",
        cell: ({ row }) => (
          <Badge data-standard-chip="" variant="outline" size="sm">
            {row.original.calc_depre ? "Yes" : "No"}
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
      name: 180,
      useful_life_years: 200,
      calc_depre: 110,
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
      "calc_depre",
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
      description="Fixed asset categories, default useful life in whole years, salvage per unit, and the GL accounts, cost centers and dimensions asset documents post to"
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
          Add Asset Category
        </MasterAddButton>
      }
    >
      <div className="bg-muted/30 flex flex-wrap items-center gap-2 rounded-md px-3 py-2 text-xs [&>svg]:shrink-0">
        <Building2 className="text-primary size-4" />
        <span className="font-medium">Three-leg accounting mapping:</span>
        <span className="text-muted-foreground">
          Each asset category specifies the Asset Cost (BS), Accumulated
          Depreciation (contra-asset BS), and Depreciation Expense (P&L)
          accounts. Categories that do not depreciate (e.g. land) need only the cost account.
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
          useful_life_years: "Life (yrs)",
          calc_depre: "Calc Depre",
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

interface LegState {
  costCenterId: string | null;
  dimensions: DimensionRef[];
}

type LegsState = Record<AssetCategoryLegKey, LegState>;

function initialLegs(item: AssetCategoryMaster | null): LegsState {
  const from = (key: AssetCategoryLegKey): LegState => ({
    costCenterId: item?.legs?.[key]?.cost_center_id ?? null,
    dimensions: item?.legs?.[key]?.dimensions ?? [],
  });
  return {
    asset_cost: from("asset_cost"),
    accum_dep: from("accum_dep"),
    dep_expense: from("dep_expense"),
  };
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
  const [calcDepre, setCalcDepre] = useState(item?.calc_depre ?? true);
  const [lifeYears, setLifeYears] = useState<number | "">(
    item?.useful_life_years ?? 5,
  );
  const [salvage, setSalvage] = useState<number | "">(
    Number(item?.salvage_value ?? DEFAULT_SALVAGE),
  );
  const [tracking, setTracking] = useState<AssetTrackingMode>(
    item?.tracking_mode ?? "unit",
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
  const [legs, setLegs] = useState<LegsState>(() => initialLegs(item));
  const [active, setActive] = useState(item?.is_active ?? true);
  const dimensionsQuery = useGlDimensions();

  const lifeValid =
    !calcDepre ||
    (typeof lifeYears === "number" && Number.isInteger(lifeYears) && lifeYears >= 1);
  const accountsValid =
    !!assetAcc.id && (!calcDepre || (!!accumDepAcc.id && !!depExpAcc.id));
  const canSave =
    !!code.trim() &&
    !!name.trim() &&
    lifeValid &&
    accountsValid &&
    typeof salvage === "number" &&
    !saving;

  const visibleLegs = LEGS.filter((leg) => calcDepre || leg.key === "asset_cost");
  const accountFor = (key: AssetCategoryLegKey) =>
    key === "asset_cost" ? assetAcc : key === "accum_dep" ? accumDepAcc : depExpAcc;
  const setAccountFor = (
    key: AssetCategoryLegKey,
    value: { code: string; id: string },
  ) =>
    key === "asset_cost"
      ? setAssetAcc(value)
      : key === "accum_dep"
        ? setAccumDepAcc(value)
        : setDepExpAcc(value);
  const patchLeg = (key: AssetCategoryLegKey, patch: Partial<LegState>) =>
    setLegs((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  // ซ่อน dimension ที่ปิดใช้งาน เว้นแต่ขานั้นมีค่าบันทึกไว้แล้ว
  const dimensionsFor = (key: AssetCategoryLegKey) =>
    (dimensionsQuery.data ?? []).filter(
      (d) =>
        d.is_active ||
        legs[key].dimensions.some((ref) => ref.dimension_id === d.id),
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="@container max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {readOnly
              ? "Asset Category Detail"
              : item
                ? "Edit Asset Category"
                : "Add Asset Category"}
          </DialogTitle>
          <DialogDescription>
            Defaults copied to each Asset Register line, and the GL accounts,
            cost centers and dimensions used for posting. Changes apply to
            documents created afterwards.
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
              maxLength={10}
              placeholder="e.g. FFE, VEH, BLDG"
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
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
          <Field>
            <FieldLabel>Tracking</FieldLabel>
            <FieldSelect
              value={tracking}
              onValueChange={(value) => setTracking(value as AssetTrackingMode)}
              disabled={readOnly}
            >
              <SelectContent>
                {(Object.keys(TRACKING_LABEL) as AssetTrackingMode[]).map(
                  (key) => (
                    <SelectItem key={key} value={key}>
                      {TRACKING_LABEL[key]}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </FieldSelect>
          </Field>
          <div className="flex items-center justify-between gap-3 rounded-md border p-2 @md:col-span-2">
            <div>
              <label htmlFor="ast-calc-depre" className="text-sm font-semibold">
                Calc Depreciation
              </label>
              <p className="text-muted-foreground text-xs">
                Turn off for assets that do not depreciate (e.g. land).
              </p>
            </div>
            <Switch
              id="ast-calc-depre"
              checked={calcDepre}
              onCheckedChange={setCalcDepre}
              disabled={readOnly}
            />
          </div>
          {calcDepre && (
            <Field>
              <FieldLabel htmlFor="ast-life" required>
                Useful Life (Years)
              </FieldLabel>
              <FieldInput
                id="ast-life"
                type="number"
                min={1}
                step={1}
                value={lifeYears}
                onChange={(e) =>
                  setLifeYears(
                    e.target.value === ""
                      ? ""
                      : Math.max(0, Math.trunc(Number(e.target.value))),
                  )
                }
              />
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor="ast-salvage" required>
              Salvage per Unit (Baht)
            </FieldLabel>
            <FieldInput
              id="ast-salvage"
              type="number"
              min={0}
              step={0.01}
              value={salvage}
              onChange={(e) =>
                setSalvage(
                  e.target.value === ""
                    ? ""
                    : Math.max(0, Number(e.target.value)),
                )
              }
            />
          </Field>
          <div className="grid gap-3 @md:col-span-2">
            {visibleLegs.map((leg) => {
              const account = accountFor(leg.key);
              return (
                <section
                  key={leg.key}
                  className="grid gap-3 rounded-md border p-3 @md:grid-cols-2"
                >
                  <h3 className="text-sm font-semibold @md:col-span-2">
                    {leg.label}
                  </h3>
                  <Field>
                    <FieldLabel required>Account</FieldLabel>
                    <LookupChartOfAccount
                      value={account.code}
                      category={leg.key === "dep_expense" ? "expense" : "asset"}
                      demoFallback={false}
                      readOnly={readOnly}
                      placeholder={`Select ${leg.label.toLowerCase()} account`}
                      onValueChange={(value, acc) =>
                        setAccountFor(leg.key, {
                          code: value,
                          id: acc?.id ?? "",
                        })
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Cost Center</FieldLabel>
                    <LookupCostCenter
                      value={legs[leg.key].costCenterId}
                      allowDeselect
                      modal
                      disabled={readOnly}
                      onValueChange={(id) =>
                        patchLeg(leg.key, { costCenterId: id })
                      }
                    />
                  </Field>
                  {dimensionsFor(leg.key).length > 0 && (
                    <Field className="@md:col-span-2">
                      <FieldLabel>Dimensions</FieldLabel>
                      <LineDimensionStrip
                        dimensions={dimensionsFor(leg.key)}
                        value={legs[leg.key].dimensions}
                        onChange={(next) =>
                          patchLeg(leg.key, { dimensions: next })
                        }
                        readOnly={readOnly}
                        rowLabel={leg.label}
                      />
                    </Field>
                  )}
                </section>
              );
            })}
          </div>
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
              onClick={() => {
                // ขาที่ส่งแทนที่ทั้งขา — ส่งครบสามขาเสมอ (ขาที่ซ่อนส่งตามค่าที่ถืออยู่)
                const payloadLeg = (key: AssetCategoryLegKey) => ({
                  cost_center_id: legs[key].costCenterId,
                  dimensions: toDimensionPayload(legs[key].dimensions),
                });
                onSave({
                  code: code.trim(),
                  name: name.trim(),
                  name_local: nameLocal.trim() || null,
                  useful_life_years: calcDepre ? Number(lifeYears) : null,
                  calc_depre: calcDepre,
                  salvage_value: Number(salvage),
                  tracking_mode: tracking,
                  asset_account_id: assetAcc.id,
                  // ไม่คิดค่าเสื่อม — backend ล้างสองบัญชีนี้เอง ส่ง null ให้ตรงกัน
                  accum_dep_account_id: calcDepre ? accumDepAcc.id : null,
                  dep_expense_account_id: calcDepre ? depExpAcc.id : null,
                  legs: {
                    asset_cost: payloadLeg("asset_cost"),
                    accum_dep: payloadLeg("accum_dep"),
                    dep_expense: payloadLeg("dep_expense"),
                  },
                  is_active: active,
                });
              }}
            >
              {saving ? "Saving…" : item ? "Save" : "Create"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
