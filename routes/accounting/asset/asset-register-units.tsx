"use no memo";

import type { ColumnDef } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { Check, Printer } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusChip } from "@/components/ui/status-chip";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { ApDetailGrid } from "../accounts-payable/shared/ap-detail-grid";
import { AssetQrPrintDialog } from "./asset-qr-print-dialog";
import {
  ASSET_SERIAL_MAX_LENGTH,
  useUpdateAssetUnitSerial,
  type AssetRegisterUnit,
} from "./use-asset-register";

const RIGHT = {
  cellClassName: "text-right tabular-nums",
  headerClassName: "text-right",
};
const amount = (value: number | string) => Number(value ?? 0);

type UnitRow = AssetRegisterUnit & { nbv: number };

/** Serial No. ต่อแถว: โหมดดู = ข้อความ · โหมดแก้ = ช่องกรอก + ปุ่มบันทึกของแถวนั้น */
function SerialCell({
  registerId,
  unit,
  editable,
}: {
  readonly registerId: string;
  readonly unit: AssetRegisterUnit;
  readonly editable: boolean;
}) {
  const t = useTranslations("accounting.assetRegister");
  const update = useUpdateAssetUnitSerial();
  const saved = unit.serial_no ?? "";
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? saved;
  if (!editable) return <span className="break-all">{saved || "—"}</span>;
  const dirty = value.trim() !== saved;
  const save = () =>
    update.mutate(
      {
        registerId,
        assetId: unit.id,
        serial_no: value.trim() === "" ? null : value.trim(),
      },
      {
        onSuccess: () => {
          setDraft(null);
          toast.success(t("serial.saved"));
        },
      },
    );
  return (
    <div className="flex items-center gap-1">
      <Input
        value={value}
        maxLength={ASSET_SERIAL_MAX_LENGTH}
        aria-label={t("serial.label", { assetNo: unit.asset_no })}
        className="h-7 min-w-32 text-xs"
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          // อยู่ใน <form> ของใบ Register — กัน Enter ส่งฟอร์มหลัก
          event.preventDefault();
          if (dirty && !update.isPending) save();
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        disabled={!dirty || update.isPending}
        title={t("serial.save")}
        aria-label={t("serial.save")}
        onClick={save}
      >
        <Check />
      </Button>
    </div>
  );
}

function GroupCell({ unit }: { readonly unit: AssetRegisterUnit }) {
  const group = unit.asset_group;
  if (!group) return <span>—</span>;
  return (
    <Link
      to={`/asset/group/${group.id}`}
      className="text-primary hover:underline"
    >
      {group.code}
    </Link>
  );
}

/**
 * ชิ้นสินทรัพย์ (Asset No.) ของใบที่ post แล้ว — ตารางเมื่อกล่องกว้างตั้งแต่ 900px
 * แคบกว่านั้นเป็นการ์ด (ตามความกว้างกล่อง ไม่ใช่จอ: sidebar กาง/พับแล้วยังถูก)
 */
export function AssetRegisterUnits({
  units,
  currency,
  registerName,
  locationLabel,
  canPrintQr,
  registerId,
  canEditSerial,
}: {
  readonly units: readonly AssetRegisterUnit[];
  /** สกุลเงินฐาน — ราคาทุนและค่าเสื่อมของชิ้นเก็บเป็นสกุลฐาน */
  readonly currency: string;
  /** ชื่อและที่ตั้งระดับใบ ใช้บนป้าย QR (ชิ้นไม่มีของตัวเอง) */
  readonly registerName: string;
  readonly locationLabel: string;
  readonly canPrintQr: boolean;
  readonly registerId: string;
  /** สิทธิ์ accounting.asset.update และใบไม่ void — false = โหมดดู */
  readonly canEditSerial: boolean;
}) {
  const [qrOpen, setQrOpen] = useState(false);
  const t = useTranslations("accounting.assetRegister");
  const money = useAmountFormatter();
  const rows = useMemo<UnitRow[]>(
    () =>
      units.map((unit) => ({
        ...unit,
        nbv: amount(unit.cost) - amount(unit.accum_dep),
      })),
    [units],
  );
  const columns = useMemo<ColumnDef<UnitRow>[]>(
    () => [
      { accessorKey: "unit_no", header: "#", size: 50 },
      { accessorKey: "asset_no", header: t("assetNo") },
      {
        id: "serial",
        header: t("serial.header"),
        cell: ({ row }) => (
          <SerialCell
            registerId={registerId}
            unit={row.original}
            editable={canEditSerial}
          />
        ),
      },
      {
        id: "group",
        header: t("group.group"),
        cell: ({ row }) => <GroupCell unit={row.original} />,
      },
      {
        id: "cost",
        header: t("unitCostBase", { currency }),
        meta: RIGHT,
        cell: ({ row }) => money(amount(row.original.cost)),
      },
      {
        id: "accum",
        header: t("accumDep"),
        meta: RIGHT,
        cell: ({ row }) => money(amount(row.original.accum_dep)),
      },
      {
        id: "nbv",
        header: t("nbv"),
        meta: RIGHT,
        cell: ({ row }) => money(row.original.nbv),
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
    ],
    [t, money, currency, registerId, canEditSerial],
  );
  const statusChip = (status: AssetRegisterUnit["status"]) => (
    <StatusChip status={status} label={t(`unitStatuses.${status}`)} />
  );
  if (rows.length === 0)
    return <p className="text-muted-foreground text-xs">{t("noUnits")}</p>;
  return (
    <div className="@container/units">
      {canPrintQr && (
        <div className="mb-2 flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setQrOpen(true)}
          >
            <Printer />
            {t("qr.open")}
          </Button>
          <AssetQrPrintDialog
            open={qrOpen}
            onOpenChange={setQrOpen}
            units={units}
            registerName={registerName}
            locationLabel={locationLabel}
          />
        </div>
      )}
      <div className="hidden @min-[900px]/units:block">
        <ApDetailGrid rows={rows} empty={t("noUnits")} columns={columns} />
      </div>
      <ul className="grid gap-3 @min-[900px]/units:hidden @md/units:grid-cols-2">
        {rows.map((unit) => (
          <li
            key={unit.id}
            className="bg-card space-y-2 rounded-lg border p-3 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold break-all">{unit.asset_no}</span>
              {statusChip(unit.status)}
            </div>
            <dl className="grid grid-cols-3 gap-2">
              {(
                [
                  ["unitCostBase", amount(unit.cost)],
                  ["accumDep", amount(unit.accum_dep)],
                  ["nbv", unit.nbv],
                ] as const
              ).map(([key, value]) => (
                <div key={key} className="min-w-0">
                  <dt className="text-muted-foreground">
                    {t(key, { currency })}
                  </dt>
                  <dd className="font-medium tabular-nums">{money(value)}</dd>
                </div>
              ))}
            </dl>
            <dl className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <dt className="text-muted-foreground">{t("serial.header")}</dt>
                <dd>
                  <SerialCell
                    registerId={registerId}
                    unit={unit}
                    editable={canEditSerial}
                  />
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground">{t("group.group")}</dt>
                <dd>
                  <GroupCell unit={unit} />
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
