import { useState } from "react";
import { Printer } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { ApDetailGrid } from "../accounts-payable/shared/ap-detail-grid";
import { AssetQrPrintDialog } from "./asset-qr-print-dialog";
import type { AssetRegisterUnit } from "./use-asset-register";

const amount = (value: number | string) => Number(value ?? 0);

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
}: {
  readonly units: readonly AssetRegisterUnit[];
  /** สกุลเงินฐาน — ราคาทุนและค่าเสื่อมของชิ้นเก็บเป็นสกุลฐาน */
  readonly currency: string;
  /** ชื่อและที่ตั้งระดับใบ ใช้บนป้าย QR (ชิ้นไม่มีของตัวเอง) */
  readonly registerName: string;
  readonly locationLabel: string;
  readonly canPrintQr: boolean;
}) {
  const [qrOpen, setQrOpen] = useState(false);
  const t = useTranslations("accounting.assetRegister");
  const money = useAmountFormatter();
  const rows = units.map((unit) => ({
    ...unit,
    nbv: amount(unit.cost) - amount(unit.accum_dep),
  }));
  const statusChip = (status: AssetRegisterUnit["status"]) => (
    <StatusChip status={status} label={t(`unitStatuses.${status}`)} />
  );
  if (rows.length === 0)
    return <p className="text-muted-foreground text-xs">{t("noUnits")}</p>;
  return (
    <div className="@container/units">
      {canPrintQr && (
        <div className="mb-2 flex justify-end">
          <Button variant="outline" size="sm" onClick={() => setQrOpen(true)}>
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
        <ApDetailGrid
          rows={rows}
          empty={t("noUnits")}
          columns={[
            { accessorKey: "unit_no", header: "#", size: 50 },
            { accessorKey: "asset_no", header: t("assetNo") },
            {
              id: "cost",
              header: t("unitCostBase", { currency }),
              meta: {
                cellClassName: "text-right tabular-nums",
                headerClassName: "text-right",
              },
              cell: ({ row }) => money(amount(row.original.cost)),
            },
            {
              id: "accum",
              header: t("accumDep"),
              meta: {
                cellClassName: "text-right tabular-nums",
                headerClassName: "text-right",
              },
              cell: ({ row }) => money(amount(row.original.accum_dep)),
            },
            {
              id: "nbv",
              header: t("nbv"),
              meta: {
                cellClassName: "text-right tabular-nums",
                headerClassName: "text-right",
              },
              cell: ({ row }) => money(row.original.nbv),
            },
            {
              id: "status",
              header: t("unitStatus"),
              cell: ({ row }) => statusChip(row.original.status),
            },
          ]}
        />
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
          </li>
        ))}
      </ul>
    </div>
  );
}
