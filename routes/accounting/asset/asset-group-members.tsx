"use no memo";

import { useMemo, useState } from "react";
import { Plus, UserMinus } from "lucide-react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { LookupAssetCategory } from "@/components/lookup/lookup-asset-category";
import { LookupAssetLocation } from "@/components/lookup/lookup-asset-location";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Field, FieldInput, FieldLabel } from "@/components/ui/field";
import { StatusChip } from "@/components/ui/status-chip";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ASSET_GROUP_ADD_MAX,
  ASSET_GROUP_PICKER_PERPAGE,
  refText,
} from "./asset-group-model";
import { AssetGroupGrid } from "./asset-group-grid";
import {
  useAddAssetGroupMembers,
  useAssetGroupAvailableUnits,
  useRemoveAssetGroupMember,
  type AssetGroupAvailableUnit,
  type AssetGroupMember,
} from "./use-asset-group";

const REGISTER_PATH = "/asset/register";
const AMOUNT_RIGHT = {
  headerClassName: "text-right",
  cellClassName: "text-right tabular-nums",
};

/** สมาชิกของกลุ่ม — ทุกสถานะ ชิ้นที่ถูกจำหน่ายแล้วยังอยู่ในรายการและติดป้าย Disposed */
export function AssetGroupMembers({
  groupId,
  members,
  canEdit,
}: {
  readonly groupId: string;
  readonly members: readonly AssetGroupMember[];
  /** เพิ่ม/ถอดสมาชิกได้ (สิทธิ์ update + license write) */
  readonly canEdit: boolean;
}) {
  const t = useTranslations("accounting.assetGroup");
  const money = useAmountFormatter();
  const remove = useRemoveAssetGroupMember();
  const [removing, setRemoving] = useState<AssetGroupMember | null>(null);
  const rows = useMemo(() => [...members], [members]);
  const columns = useMemo<ColumnDef<AssetGroupMember>[]>(() => {
    const cols: ColumnDef<AssetGroupMember>[] = [
      {
        id: "asset_no",
        header: t("unitCode"),
        cell: ({ row }) => (
          <span className="font-medium break-all">{row.original.asset_no}</span>
        ),
      },
      {
        id: "name",
        header: t("assetName"),
        cell: ({ row }) => (
          <span className="block max-w-56 truncate" title={row.original.name}>
            {row.original.name}
          </span>
        ),
      },
      {
        id: "register",
        header: t("register"),
        cell: ({ row }) => (
          <Link
            className="text-primary hover:underline"
            to={`${REGISTER_PATH}/${row.original.asset_register_id}`}
          >
            {t("openRegister")}
          </Link>
        ),
      },
      {
        id: "category",
        header: t("category"),
        cell: ({ row }) => refText(row.original.asset_category) || "—",
      },
      {
        id: "location_department",
        header: t("locationDepartment"),
        cell: ({ row }) => {
          const text = [
            row.original.location_name,
            row.original.department_name,
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <span className="block max-w-56 truncate" title={text}>
              {text || "—"}
            </span>
          );
        },
      },
      {
        id: "holder",
        header: t("holder"),
        cell: ({ row }) => row.original.holder_name || "—",
      },
      {
        id: "status",
        header: t("unitStatus"),
        cell: ({ row }) => (
          <StatusChip
            status={row.original.status}
            label={t(`unitStatuses.${row.original.status}`)}
          />
        ),
      },
      {
        id: "cost",
        header: t("cost"),
        meta: AMOUNT_RIGHT,
        cell: ({ row }) => money(row.original.cost),
      },
      {
        id: "accum",
        header: t("accumDep"),
        meta: AMOUNT_RIGHT,
        cell: ({ row }) => money(row.original.accum_dep),
      },
      {
        id: "nbv",
        header: t("nbv"),
        meta: AMOUNT_RIGHT,
        cell: ({ row }) => money(row.original.nbv),
      },
    ];
    if (canEdit)
      cols.push({
        id: "remove",
        header: () => <span className="sr-only">{t("removeMember")}</span>,
        cell: ({ row }) => (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("removeMemberNamed", {
              asset: row.original.asset_no,
            })}
            title={t("removeMember")}
            disabled={remove.isPending}
            onClick={() => setRemoving(row.original)}
          >
            <UserMinus className="size-4" />
          </Button>
        ),
      });
    return cols;
  }, [t, money, canEdit, remove.isPending]);

  return (
    <>
      <AssetGroupGrid rows={rows} columns={columns} empty={t("noMembers")} />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setRemoving(null);
        }}
        title={t("removeConfirm")}
        description={t("removeHint", { asset: removing?.asset_no ?? "" })}
        variant="destructive"
        isPending={remove.isPending}
        onConfirm={() => {
          if (!removing) return;
          remove.mutate(
            { id: groupId, assetId: removing.id },
            {
              onSuccess: () => {
                toast.success(t("memberRemoved"));
                setRemoving(null);
              },
              onError: () => setRemoving(null),
            },
          );
        }}
      />
    </>
  );
}

/** ปุ่ม + dialog เลือกชิ้นที่ยังไม่มีกลุ่ม (ค้นหา + กรองหมวด/สถานที่ + เลือกหลายชิ้น + แบ่งหน้า) */
export function AssetGroupAddMembers({
  groupId,
}: {
  readonly groupId: string;
}) {
  const t = useTranslations("accounting.assetGroup");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => setOpen(true)}
      >
        <Plus />
        {t("addMembers")}
      </Button>
      {open && (
        <AddMembersDialog groupId={groupId} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function AddMembersDialog({
  groupId,
  onClose,
}: {
  readonly groupId: string;
  readonly onClose: () => void;
}) {
  const t = useTranslations("accounting.assetGroup");
  const tc = useTranslations("common");
  const money = useAmountFormatter();
  const add = useAddAssetGroupMembers();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [locationId, setLocationId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const query = useAssetGroupAvailableUnits(
    {
      search: debouncedSearch || undefined,
      asset_category_id: categoryId ?? undefined,
      asset_location_id: locationId ?? undefined,
      page,
      perpage: ASSET_GROUP_PICKER_PERPAGE,
    },
    true,
  );
  const rows = useMemo(() => query.data?.data ?? [], [query.data]);
  const pages = query.data?.paginate.pages ?? 1;
  const total = query.data?.paginate.total ?? 0;
  const atLimit = selected.size >= ASSET_GROUP_ADD_MAX;
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const someOnPage = rows.some((r) => selected.has(r.id));

  const toggle = (id: string, on: boolean) =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const togglePage = (on: boolean) =>
    setSelected((previous) => {
      const next = new Set(previous);
      for (const row of rows) {
        if (!on) next.delete(row.id);
        else if (next.size < ASSET_GROUP_ADD_MAX) next.add(row.id);
      }
      return next;
    });
  // กรอง/ค้นใหม่ → กลับหน้า 1 (รายการที่เลือกไว้ข้ามหน้า/ข้ามตัวกรองยังอยู่)
  const reset =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  const columns = useMemo<ColumnDef<AssetGroupAvailableUnit>[]>(
    () => [
      {
        id: "select",
        header: () => (
          <Checkbox
            checked={allOnPage ? true : someOnPage ? "indeterminate" : false}
            onCheckedChange={(value) => togglePage(value === true)}
            aria-label={t("selectPage")}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={selected.has(row.original.id)}
            disabled={atLimit && !selected.has(row.original.id)}
            onCheckedChange={(value) => toggle(row.original.id, value === true)}
            aria-label={row.original.asset_no}
          />
        ),
      },
      {
        id: "asset_no",
        header: t("unitCode"),
        cell: ({ row }) => (
          <span className="font-medium break-all">{row.original.asset_no}</span>
        ),
      },
      {
        id: "name",
        header: t("assetName"),
        cell: ({ row }) => (
          <span className="block max-w-48 truncate" title={row.original.name}>
            {row.original.name}
          </span>
        ),
      },
      {
        id: "register",
        header: t("register"),
        cell: ({ row }) =>
          [row.original.register_code, row.original.register_name]
            .filter(Boolean)
            .join(" · ") || "—",
      },
      {
        id: "category",
        header: t("category"),
        cell: ({ row }) =>
          [row.original.category_code, row.original.category_name]
            .filter(Boolean)
            .join(" · ") || "—",
      },
      {
        id: "location",
        header: t("location"),
        cell: ({ row }) => row.original.location_name ?? "—",
      },
      {
        id: "nbv",
        header: t("nbv"),
        meta: AMOUNT_RIGHT,
        cell: ({ row }) => money(row.original.nbv),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toggle/togglePage อ่าน rows + selected ที่อยู่ใน deps แล้ว
    [t, money, selected, rows, allOnPage, someOnPage, atLimit],
  );

  function submit() {
    if (selected.size === 0 || add.isPending) return;
    add.mutate(
      { id: groupId, asset_ids: [...selected] },
      {
        onSuccess: (response) => {
          const { added, already_member } = response.data;
          toast.success(t("membersAdded", { added, skipped: already_member }));
          onClose();
        },
      },
    );
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !add.isPending) onClose();
      }}
    >
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{t("addMembers")}</DialogTitle>
          <DialogDescription>{t("addMembersHint")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field className="min-w-0">
            <FieldLabel htmlFor="asset-group-picker-search">
              {t("search")}
            </FieldLabel>
            <FieldInput
              id="asset-group-picker-search"
              value={search}
              placeholder={t("searchPlaceholder")}
              onChange={(event) => reset(setSearch)(event.target.value)}
            />
          </Field>
          <Field className="min-w-0">
            <FieldLabel htmlFor="asset-group-picker-category">
              {t("category")}
            </FieldLabel>
            <LookupAssetCategory
              id="asset-group-picker-category"
              value={categoryId}
              onValueChange={reset(setCategoryId)}
              modal
            />
          </Field>
          <Field className="min-w-0">
            <FieldLabel htmlFor="asset-group-picker-location">
              {t("location")}
            </FieldLabel>
            <LookupAssetLocation
              id="asset-group-picker-location"
              value={locationId}
              onValueChange={reset(setLocationId)}
              modal
            />
          </Field>
        </div>
        {query.error ? (
          <ErrorState
            error={query.error}
            message={t("loadError")}
            onRetry={() => query.refetch()}
          />
        ) : (
          <>
            <AssetGroupGrid
              rows={rows}
              columns={columns}
              empty={query.isPending ? tc("loading") : t("noAvailableUnits")}
            />
            <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
              <span role="status">
                {t("selectedCount", { count: selected.size })}
                {atLimit &&
                  ` · ${t("selectionLimit", { max: ASSET_GROUP_ADD_MAX })}`}
              </span>
              <div className="flex items-center gap-2">
                <span className="tabular-nums">
                  {t("pageOf", { page, pages, total })}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || query.isFetching}
                  onClick={() => setPage((value) => value - 1)}
                >
                  {t("previous")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= pages || query.isFetching}
                  onClick={() => setPage((value) => value + 1)}
                >
                  {t("next")}
                </Button>
              </div>
            </div>
          </>
        )}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={add.isPending}
            onClick={onClose}
          >
            {tc("cancel")}
          </Button>
          <Button
            type="button"
            disabled={selected.size === 0 || add.isPending}
            onClick={submit}
          >
            {t("addSelected", { count: selected.size })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
