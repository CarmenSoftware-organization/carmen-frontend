"use no memo";

import type { ColumnDef } from "@tanstack/react-table";
import { useQueryClient } from "@tanstack/react-query";
import { Link2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import { LookupCombobox } from "@/components/lookup/lookup-combobox";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { ApDetailGrid } from "../accounts-payable/shared/ap-detail-grid";
import { ASSET_QUERY_KEYS } from "./asset-query-keys";
import {
  useAddAssetGroupMembers,
  useAssetGroups,
  type AssetGroup,
} from "./use-asset-group";
import type { AssetRegisterUnit } from "./use-asset-register";

/** ชิ้นที่ผูกกลุ่มจากหน้านี้ได้ — backend ตอบ 409 ถ้าชิ้นอยู่กลุ่มอื่นอยู่แล้ว (ต้องถอดจากหน้า Group ก่อน) */
const assignable = (unit: AssetRegisterUnit) =>
  !unit.asset_group && unit.status !== "disposed";

/** ชิ้น → กลุ่ม ของใบนี้ (ข้อมูลมากับ `units[]` ของ detail ไม่ยิง API เพิ่ม) */
export function AssetRegisterGroupTab({
  units,
  canAssign,
}: {
  readonly units: readonly AssetRegisterUnit[];
  /** สิทธิ์ `asset_group.update` (ครอบคลุมการเพิ่มสมาชิก) */
  readonly canAssign: boolean;
}) {
  const t = useTranslations("accounting.assetRegister");
  const [open, setOpen] = useState(false);
  const rows = useMemo(() => [...units], [units]);
  const free = useMemo(() => units.filter(assignable), [units]);
  const columns = useMemo<ColumnDef<AssetRegisterUnit>[]>(
    () => [
      { accessorKey: "unit_no", header: "#", size: 50 },
      { accessorKey: "asset_no", header: t("assetNo") },
      {
        id: "group",
        header: t("group.group"),
        cell: ({ row }) => {
          const group = row.original.asset_group;
          if (!group) return "—";
          return (
            <Link
              to={`/asset/group/${group.id}`}
              className="text-primary hover:underline"
            >
              {group.code} · {group.name}
            </Link>
          );
        },
      },
    ],
    [t],
  );
  return (
    <div className="space-y-2">
      {canAssign && free.length > 0 && (
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setOpen(true)}
          >
            <Link2 />
            {t("group.assign")}
          </Button>
        </div>
      )}
      <ApDetailGrid rows={rows} columns={columns} empty={t("group.empty")} />
      {open && (
        <AssignGroupDialog units={free} onClose={() => setOpen(false)} />
      )}
    </div>
  );
}

function AssignGroupDialog({
  units,
  onClose,
}: {
  readonly units: readonly AssetRegisterUnit[];
  readonly onClose: () => void;
}) {
  const t = useTranslations("accounting.assetRegister");
  const tc = useTranslations("common");
  const queryClient = useQueryClient();
  const add = useAddAssetGroupMembers();
  const [search, setSearch] = useState("");
  const [lookupOpen, setLookupOpen] = useState(false);
  const [group, setGroup] = useState<AssetGroup | null>(null);
  // ใบที่มีชิ้นเดียว ติ๊กไว้ให้เลย
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(units.length === 1 ? [units[0].id] : []),
  );
  const groups = useAssetGroups({
    perpage: 20,
    sort: "code:asc",
    search: search || undefined,
    filter: "status|string:active",
  });
  const items = useMemo(() => groups.data?.data ?? [], [groups.data]);
  const allOn = selected.size === units.length;

  function toggle(id: string, on: boolean) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function submit() {
    if (!group || selected.size === 0 || add.isPending) return;
    add.mutate(
      { id: group.id, asset_ids: [...selected] },
      {
        onSuccess: (response) => {
          // แท็บอ่าน `units[].asset_group` จาก detail ของใบ — ต้องโหลดใบใหม่ด้วย
          void queryClient.invalidateQueries({
            queryKey: [ASSET_QUERY_KEYS.register],
          });
          toast.success(
            t("group.assigned", {
              added: response.data.added,
              group: `${group.code} · ${group.name}`,
            }),
          );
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
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("group.assign")}</DialogTitle>
          <DialogDescription>{t("group.assignHint")}</DialogDescription>
        </DialogHeader>
        <Field className="min-w-0">
          <FieldLabel htmlFor="asset-register-assign-group" required>
            {t("group.group")}
          </FieldLabel>
          <LookupCombobox<AssetGroup>
            id="asset-register-assign-group"
            resizeKey="asset-register-assign-group"
            value={group?.id ?? ""}
            onValueChange={(id) =>
              setGroup(
                items.find((row) => row.id === id) ??
                  (group?.id === id ? group : null),
              )
            }
            items={items}
            selectedItems={group ? [group] : undefined}
            getId={(row) => row.id}
            getLabel={(row) => `${row.code} · ${row.name}`}
            getSearchValue={(row) => `${row.code} ${row.name}`}
            placeholder={t("group.pickGroup")}
            isLoading={groups.isLoading && lookupOpen}
            onOpenChange={setLookupOpen}
            onSearchChange={setSearch}
            serverSideSearch
            modal
          />
        </Field>
        <div className="space-y-1">
          <FieldLabel>{t("group.units")}</FieldLabel>
          <ul className="max-h-64 divide-y overflow-y-auto rounded-md border">
            {units.length > 1 && (
              <li className="bg-muted/40 flex items-center gap-2 px-3 py-1.5">
                <Checkbox
                  id="asset-register-assign-all"
                  checked={allOn}
                  onCheckedChange={(on) =>
                    setSelected(
                      new Set(on === true ? units.map((unit) => unit.id) : []),
                    )
                  }
                />
                <label htmlFor="asset-register-assign-all" className="text-sm">
                  {t("group.selectAll")}
                </label>
              </li>
            )}
            {units.map((unit) => (
              <li key={unit.id} className="flex items-center gap-2 px-3 py-1.5">
                <Checkbox
                  id={`asset-register-assign-${unit.id}`}
                  checked={selected.has(unit.id)}
                  onCheckedChange={(on) => toggle(unit.id, on === true)}
                />
                <label
                  htmlFor={`asset-register-assign-${unit.id}`}
                  className="text-sm tabular-nums"
                >
                  {unit.asset_no}
                </label>
              </li>
            ))}
          </ul>
        </div>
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
            disabled={!group || selected.size === 0 || add.isPending}
            onClick={submit}
          >
            {t("group.assignSelected", { count: selected.size })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
