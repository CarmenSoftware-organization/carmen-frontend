import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import { LookupCombobox } from "@/components/lookup/lookup-combobox";
import { Field, FieldLabel, FieldSelect } from "@/components/ui/field";
import { SelectContent, SelectItem } from "@/components/ui/select";
import {
  useAssetRegisterDocument,
  useAssetRegisters,
  type AssetRegisterRow,
  type AssetRegisterUnit,
} from "./use-asset-register";

/** ชิ้น/ล็อตที่ผู้ใช้เลือก — ฟอร์มนำไปตั้งค่าจำนวนและป้ายเอง */
export interface AssetDisposalChoice {
  registerId: string;
  assetId: string;
  assetLabel: string;
  trackingMode: "unit" | "lot";
  /** ล็อต: จำนวนทั้งใบ Register (เพดานสูงสุด — จำนวนคงเหลือจริงรู้จาก preview) */
  maxQuantity: number | null;
  quantity: number;
}

const registerLabel = (row: AssetRegisterRow) => `${row.code} · ${row.name}`;

/**
 * เลือกสินทรัพย์ที่จะจำหน่าย สองขั้น: ใบ Register ที่ post แล้ว → ชิ้น (Asset No.) ที่ยังไม่ถูกจำหน่าย
 *
 * backend ไม่มี endpoint รายการชิ้นสินทรัพย์ตรง ๆ — ชิ้นมาพร้อมใบ Register (`units` ของ get) จึงเลือกใบก่อน
 * ใบที่มีชิ้นเดียวที่จำหน่ายได้ เลือกให้อัตโนมัติ · ใช้เฉพาะโหมดแก้ไข (โหมดดูแสดงป้ายล้วน ๆ ที่ฟอร์ม)
 */
export function AssetDisposalAssetPicker({
  registerId,
  assetId,
  assetLabel,
  onChange,
}: {
  readonly registerId: string;
  readonly assetId: string;
  readonly assetLabel: string;
  readonly onChange: (choice: AssetDisposalChoice) => void;
}) {
  const t = useTranslations("accounting.assetDisposal");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const registers = useAssetRegisters(
    {
      perpage: 20,
      sort: "code:asc",
      search: search || undefined,
      filter: "doc_status|string:posted",
    },
    { enabled: open },
  );
  const register = useAssetRegisterDocument(registerId || undefined);
  const document = register.data;
  const items = useMemo(() => registers.data?.data ?? [], [registers.data]);
  // ชิ้นที่ถูกจำหน่ายครบแล้วเลือกไม่ได้ · ชิ้นที่ค่าเสื่อมครบแล้ว (fully_depreciated) ยังตัดจำหน่ายได้
  const units = useMemo(
    () => (document?.units ?? []).filter((unit) => unit.status !== "disposed"),
    [document],
  );

  const choice = (unit: AssetRegisterUnit): AssetDisposalChoice | null => {
    if (!document) return null;
    const lot = document.asset_category_tracking_mode === "lot";
    return {
      registerId: document.id,
      assetId: unit.id,
      assetLabel: `${unit.asset_no} · ${document.name}`,
      trackingMode: lot ? "lot" : "unit",
      maxQuantity: lot ? document.quantity : null,
      quantity: lot ? document.quantity : 1,
    };
  };
  const only = units.length === 1 ? units[0] : null;
  // เพิ่งเลือกใบที่มีชิ้นเดียว → เลือกชิ้นให้เลย (ไม่ต้องกดซ้ำ)
  useEffect(() => {
    const picked = only && !assetId ? choice(only) : null;
    if (picked) onChange(picked);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ยิงเมื่อใบ/ชิ้นเปลี่ยนเท่านั้น
  }, [only?.id, assetId]);

  const unitOptions = registerId
    ? units.map((unit) => ({
        id: unit.id,
        label: `${unit.asset_no}${document ? ` · ${document.name}` : ""}`,
      }))
    : assetId
      ? [{ id: assetId, label: assetLabel }]
      : [];

  return (
    <>
      <Field className="min-w-0">
        <FieldLabel htmlFor="asset-disposal-register" required>
          {t("register")}
        </FieldLabel>
        <LookupCombobox<AssetRegisterRow>
          id="asset-disposal-register"
          resizeKey="asset-disposal-register"
          value={registerId}
          onValueChange={(id) => {
            // เปลี่ยนใบ → ล้างชิ้นเดิม (ชิ้นของใบอื่นใช้ต่อไม่ได้)
            if (id && id !== registerId)
              onChange({ ...EMPTY_CHOICE, registerId: id });
          }}
          items={items}
          selectedItems={document ? [document] : undefined}
          getId={(row) => row.id}
          getLabel={registerLabel}
          getSearchValue={(row) => `${row.code} ${row.name}`}
          defaultLabel={registerId ? undefined : assetLabel || undefined}
          placeholder={t("registerPlaceholder")}
          isLoading={registers.isLoading}
          onOpenChange={setOpen}
          onSearchChange={setSearch}
          serverSideSearch
          allowDeselect={false}
          modal
        />
      </Field>
      <Field className="min-w-0">
        <FieldLabel htmlFor="asset-disposal-unit" required>
          {t("asset")}
        </FieldLabel>
        <FieldSelect
          id="asset-disposal-unit"
          value={assetId}
          placeholder={
            registerId && register.isPending
              ? t("loadingUnits")
              : t("assetPlaceholder")
          }
          onValueChange={(id) => {
            const picked = units.find((row) => row.id === id);
            const next = picked ? choice(picked) : null;
            if (next) onChange(next);
          }}
        >
          <SelectContent>
            {unitOptions.length === 0 && (
              <div className="text-muted-foreground px-2 py-1.5 text-xs">
                {registerId ? t("noDisposableUnits") : t("pickRegisterFirst")}
              </div>
            )}
            {unitOptions.map((option) => (
              <SelectItem key={option.id} value={option.id}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </FieldSelect>
      </Field>
    </>
  );
}

/** ใบถูกเลือกแล้วแต่ยังไม่ได้เลือกชิ้น */
const EMPTY_CHOICE: AssetDisposalChoice = {
  registerId: "",
  assetId: "",
  assetLabel: "",
  trackingMode: "unit",
  maxQuantity: null,
  quantity: 1,
};
