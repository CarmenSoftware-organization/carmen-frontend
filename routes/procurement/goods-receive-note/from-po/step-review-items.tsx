import { useState } from "react";
import { useTranslations } from "use-intl";
import { Building, Plus, ScanText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputQty } from "@/components/ui/input/input-qty";
import { QTY_MAX_DECIMALS } from "@/components/ui/input/qty-decimals";
import { NameWithSubtext } from "@/components/share/name-with-sub-text";
import { cn } from "@/lib/utils";
import { useProfile } from "@/hooks/use-profile";
import { useQuantityFormatter } from "@/hooks/use-number-formatter";
import { formatDate } from "@/lib/date-utils";
import { formatCurrency } from "@/lib/currency-utils";
import type { PoForGrn } from "@/types/purchase-order";
import { OcrLineBadges } from "../grn-po-select-list";
import { ocrRowKey } from "./apply-ocr-result";
import { AddPoLineDialog } from "./add-po-line-dialog";
import type { OcrMatchResponse } from "./grn-ocr.types";
import { OcrResultBanner } from "./ocr-result-banner";
import {
  addCandidates,
  fillShortfall,
  type Edits,
  type ProductGroup,
  type ReviewLine,
  type RowEdit,
} from "./review-model";

interface StepReviewItemsProps {
  readonly groups: readonly ProductGroup[];
  readonly ocr: OcrMatchResponse | null;
  readonly vendorName?: string;
  readonly canScan: boolean;
  readonly onScan: () => void;
  readonly onEdit: (rowKey: string, edit: RowEdit) => void;
  readonly onAddLine: (line: ReviewLine, prefill: Edits) => void;
  readonly allPos: readonly PoForGrn[];
  readonly detailIds: ReadonlySet<string>;
}

/** ค่าที่พิมพ์ → ตัวเลข ≥ 0 (ว่าง/ติดลบ/ไม่ใช่ตัวเลข = 0) */
const parseQty = (raw: string): number => {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * ขั้นรายการของ wizard สร้างจาก PO — จัดตามสินค้า (หน่วยสั่งซื้อเดียวกัน)
 * ใต้กลุ่มคือบรรทัด PO และแถวคลังที่กรอกรับ/FOC
 *
 * เลย์เอาต์เป็น flex-wrap ล้วน ไม่ใช่ตารางและไม่มีสวิตช์ตามความกว้าง —
 * แถวคลังหนึ่งแถวมีแค่ ชื่อ · ค้าง · ช่อง 2 ช่อง จึงพับลงบรรทัดใหม่เองบนจอแคบ
 */
export function StepReviewItems({
  groups,
  ocr,
  vendorName,
  canScan,
  onScan,
  onEdit,
  onAddLine,
  allPos,
  detailIds,
}: StepReviewItemsProps) {
  const t = useTranslations("procurement.goodsReceiveNote");
  const { dateFormat } = useProfile();
  const formatQty = useQuantityFormatter(QTY_MAX_DECIMALS);
  const [addKey, setAddKey] = useState<string | null>(null);

  const addGroup = groups.find((g) => g.key === addKey) ?? null;
  const candidates = addGroup ? addCandidates(allPos, detailIds, addGroup) : [];

  return (
    <div className="space-y-3">
      {(canScan || ocr) && (
        <div className="space-y-2">
          {canScan && (
            <Button type="button" variant="outline" size="sm" onClick={onScan}>
              <ScanText aria-hidden="true" />
              {t("aiScan")}
            </Button>
          )}
          {ocr && <OcrResultBanner ocr={ocr} vendorName={vendorName} />}
        </div>
      )}

      {groups.map((group) => {
        const canAdd = addCandidates(allPos, detailIds, group).length > 0;
        return (
          <section key={group.key} className="rounded-lg border">
            <div className="bg-muted/30 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5">
              <div className="min-w-48 flex-1 text-xs">
                <NameWithSubtext
                  primary={group.productName}
                  secondary={group.orderUnitName}
                />
              </div>
              <Stat label={t("colRemainTotal")}>
                {formatQty(group.remainTotal)}
              </Stat>
              {group.docQty !== null && (
                <Stat label={t("colDocQty")}>{formatQty(group.docQty)}</Stat>
              )}
              <Stat label={t("colReceivedTotal")}>
                {formatQty(group.receivedTotal)}
              </Stat>
              {group.diff !== null && (
                <Stat
                  label={t("colDiff")}
                  className={cn(
                    group.diff > 0 && "text-warning-ink",
                    group.diff === 0 && "text-success-ink",
                  )}
                >
                  {formatQty(group.diff)}
                </Stat>
              )}
              {canAdd && (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setAddKey(group.key)}
                >
                  <Plus aria-hidden="true" />
                  {t("addPoLine")}
                </Button>
              )}
            </div>

            {group.lines.map((line) => (
              <LineBlock
                key={line.detail.id}
                line={line}
                ocr={ocr}
                dateFormat={dateFormat}
                unit={group.orderUnitName}
                onEdit={onEdit}
              />
            ))}
          </section>
        );
      })}

      {ocr && ocr.unmatched_doc_lines.length > 0 && (
        <section className="rounded-lg border">
          <div className="bg-muted/30 px-4 py-2.5">
            <h3 className="text-xs font-semibold">{t("unmatchedTitle")}</h3>
            <p className="text-muted-foreground text-micro">
              {t("unmatchedHint")}
            </p>
          </div>
          <ul className="divide-y">
            {ocr.unmatched_doc_lines.map((u, i) => (
              <li
                key={i}
                className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-0.5 px-4 py-1.5 text-xs"
              >
                <span className="min-w-40 flex-1 break-words">
                  {u.raw?.text ?? "-"}
                </span>
                <span className="tabular-nums">
                  {u.raw?.qty != null ? formatQty(u.raw.qty) : "-"}{" "}
                  {u.raw?.unit ?? ""}
                </span>
                <span className="w-24 text-right tabular-nums">
                  {u.raw?.unit_price != null
                    ? formatCurrency(u.raw.unit_price)
                    : "-"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AddPoLineDialog
        open={addGroup !== null}
        onOpenChange={(o) => {
          if (!o) setAddKey(null);
        }}
        group={addGroup}
        candidates={candidates}
        onPick={(line) =>
          onAddLine(
            line,
            addGroup?.diff && addGroup.diff > 0
              ? fillShortfall(line, addGroup.diff)
              : {},
          )
        }
      />
    </div>
  );
}

function Stat({
  label,
  className,
  children,
}: {
  readonly label: string;
  readonly className?: string;
  readonly children: React.ReactNode;
}) {
  return (
    <span className={cn("shrink-0 text-xs tabular-nums", className)}>
      <span className="text-muted-foreground text-micro me-1 tracking-wide uppercase">
        {label}
      </span>
      <span className="font-semibold">{children}</span>
    </span>
  );
}

/**
 * ช่องจำนวนที่ถือ draft เป็นสตริง — พิมพ์ "0" / "0.05" ได้โดยกล่องไม่ถูกล้าง
 * ส่งค่าตัวเลขให้ parent ทุกครั้ง (ว่าง = 0) · sync จาก prop เฉพาะเมื่อค่าต่างจาก
 * draft เชิงตัวเลข (เช่นหลังสแกน/เทยอดใหม่)
 */
function QtyField({
  value,
  onValueChange,
}: {
  readonly value: number;
  readonly onValueChange: (n: number) => void;
}) {
  const [draft, setDraft] = useState(value ? String(value) : "");
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    if (value !== parseQty(draft)) setDraft(value ? String(value) : "");
  }
  return (
    <InputQty
      className="h-8 w-24 text-right"
      decimals={QTY_MAX_DECIMALS}
      min={0}
      value={draft}
      onChange={(e) => {
        const raw = e.currentTarget.value;
        setDraft(raw);
        onValueChange(parseQty(raw));
      }}
    />
  );
}

interface LineBlockProps {
  readonly line: ReviewLine;
  readonly ocr: OcrMatchResponse | null;
  readonly dateFormat: string;
  readonly unit: string;
  readonly onEdit: (rowKey: string, edit: RowEdit) => void;
}

function LineBlock({ line, ocr, dateFormat, unit, onEdit }: LineBlockProps) {
  const t = useTranslations("procurement.goodsReceiveNote");
  const formatQty = useQuantityFormatter(QTY_MAX_DECIMALS);
  const { po, detail } = line;
  const open = detail.order_qty - detail.received_qty;

  return (
    <div className="border-t">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 px-4 pt-2 text-xs">
        <span className="font-medium">{po.po_no}</span>
        <span className="text-muted-foreground">
          {po.delivery_date ? formatDate(po.delivery_date, dateFormat) : "-"}
        </span>
        <span className="text-muted-foreground tabular-nums">
          {t("colRemainTotal")} {formatQty(open)} {unit}
        </span>
      </div>
      {ocr && (
        <div className="-mt-1 [&>div]:pl-4">
          <OcrLineBadges
            line={line.ocr}
            open={open}
            poPrice={detail.price}
            unit={unit}
          />
        </div>
      )}
      {line.rows.map((row) => {
        const key = ocrRowKey(detail.id, row.location_id ?? null);
        const loc = detail.locations?.find(
          (l) => l.location_id === row.location_id,
        );
        const remain = loc ? (loc.remain_qty ?? loc.order_qty) : open;
        const name = row.location_name || loc?.location_name || "";
        return (
          <div
            key={key}
            className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-dashed py-1.5 pr-4 pl-8 text-xs"
          >
            <Building
              className="text-muted-foreground size-3.5 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-32 flex-1">
              <NameWithSubtext
                primary={name}
                secondary={row.location_code || loc?.location_code || ""}
              />
            </div>
            <span className="text-muted-foreground shrink-0 tabular-nums">
              {t("colRemainTotal")} {formatQty(remain)}
            </span>
            <label className="flex shrink-0 items-center gap-1.5">
              <span className="text-muted-foreground text-micro uppercase">
                {t("colReceive")}
              </span>
              <QtyField
                value={row.received_qty}
                onValueChange={(n) => onEdit(key, { received_qty: n })}
              />
            </label>
            <label className="flex shrink-0 items-center gap-1.5">
              <span className="text-muted-foreground text-micro uppercase">
                {t("colFoc")}
              </span>
              <QtyField
                value={row.foc_qty}
                onValueChange={(n) => onEdit(key, { foc_qty: n })}
              />
            </label>
            <span className="text-muted-foreground text-micro w-12 shrink-0">
              {row.received_unit_name || unit}
            </span>
          </div>
        );
      })}
    </div>
  );
}
