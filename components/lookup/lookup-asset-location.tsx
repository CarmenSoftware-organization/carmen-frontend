import { useState } from "react";
import { LookupCombobox } from "@/components/lookup/lookup-combobox";
import { assetLocationCrud } from "@/hooks/use-asset-master";
import type { AssetLocationMaster } from "@/types/accounting-master";

interface LookupAssetLocationProps {
  readonly value: string | null;
  readonly onValueChange: (
    id: string | null,
    item?: AssetLocationMaster,
  ) => void;
  readonly defaultLabel?: string;
  readonly disabled?: boolean;
  readonly error?: string;
  readonly size?: "xs" | "sm" | "default";
  readonly modal?: boolean;
  readonly allowDeselect?: boolean;
  readonly id?: string;
  readonly ariaDescribedBy?: string;
}

/**
 * Lookup เลือกสถานที่สินทรัพย์ (Asset Location) — ใช้ในใบ Register / ชิ้นสินทรัพย์ (accounting) และหน้า config
 *
 * Lazy: ยิงรายการเมื่อเปิด popover หรือมีค่าอยู่แล้ว; แสดงเฉพาะที่ active
 * ค่าที่เลือกไว้แต่ inactive/อยู่เกิน 100 แรก ดึงชื่อตาม id ให้เอง
 */
export function LookupAssetLocation({
  value,
  onValueChange,
  defaultLabel,
  disabled,
  error,
  size,
  modal,
  allowDeselect,
  id,
  ariaDescribedBy,
}: LookupAssetLocationProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { data, isLoading } = assetLocationCrud.useList(
    {
      perpage: 100,
      sort: "code:asc",
      search: search || undefined,
      filter: "is_active|bool:true",
    },
    { enabled: open || !!value },
  );
  const items = data?.data ?? [];
  // ค่าที่บันทึกไว้อาจ inactive หรืออยู่เกิน 100 แรก → ดึงตาม id เพื่อทำ label
  const missing =
    !!value &&
    !defaultLabel &&
    !isLoading &&
    !items.some((c) => c.id === value);
  const { data: selected } = assetLocationCrud.useById(
    missing ? value : undefined,
  );

  return (
    <LookupCombobox<AssetLocationMaster>
      resizeKey="asset-location"
      value={value ?? ""}
      onValueChange={(id, item) => onValueChange(id || null, item)}
      items={items}
      selectedItems={selected ? [selected] : undefined}
      getId={(c) => c.id}
      getLabel={(c) => `${c.code} · ${c.name}`}
      getSearchValue={(c) => `${c.code} ${c.name}`}
      defaultLabel={defaultLabel}
      isLoading={isLoading}
      onOpenChange={setOpen}
      onSearchChange={setSearch}
      serverSideSearch
      disabled={disabled}
      error={error}
      size={size}
      modal={modal}
      allowDeselect={allowDeselect}
      id={id}
      ariaDescribedBy={ariaDescribedBy}
    />
  );
}
