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
  lineRemain,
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
 * คอลัมน์ของแถวคลัง — กว้างคงที่ตั้งแต่ `@xl` ทุกแถวในการ์ดจึงตรงกันเป็นคอลัมน์
 * (แคบกว่านั้นเป็นตาราง 2×2 กว้างตามเนื้อหา)
 *
 * หัวคอลัมน์ (`ColumnHeads`) กับกลุ่มช่องของแถวคลังต้องใช้ชุดนี้ทั้งคู่ — `qtyHead` ต้อง
 * กว้างเท่า `qtyRow` ทุกช่วง และ `unitHead` เท่า `unitRow` แก้เลขไหนแก้ทั้งคู่
 * รวมช่องไฟแล้วกลุ่มกว้าง 474px: การ์ด 672px (`@2xl`) จึงพอให้กลุ่มอยู่ข้างชื่อคลัง
 * (ชื่อคลังเหลือขั้นต่ำ `min-w-32`) — ขยายเลขชุดนี้ต้องคิดจุดสลับ `@2xl` ใหม่ด้วย
 */
const COL = {
  gap: "gap-x-3",
  qtyHead: "w-24 text-right @4xl:w-28",
  qtyRow: "@xl:w-24 @xl:items-end @4xl:w-28",
  input: "w-24",
  unitHead: "w-12",
  unitRow: "@xl:w-12",
} as const;

/**
 * ขั้นรายการของ wizard สร้างจาก PO — จัดตามสินค้า (หน่วยสั่งซื้อเดียวกัน)
 * ใต้กลุ่มคือบรรทัด PO และแถวคลังที่กรอกรับ/FOC
 *
 * แถวคลังมี 4 คอลัมน์: สั่งซื้อ · ค้างรับ · รับ · FOC — ป้ายอยู่ **เหนือ** ค่าทุกขนาด
 * ตัดสินจากความกว้างของการ์ดสินค้า (container query) ไม่ใช่ของจอ:
 * - `@2xl` ขึ้นไป: ป้ายเป็นหัวคอลัมน์ของบรรทัด PO ครั้งเดียวต่อบรรทัด กลุ่มช่องอยู่ข้าง
 *   ชื่อคลัง — หัวอยู่บรรทัดเดียวกับเลขที่ PO เมื่อพอ ไม่พอก็ลงมาเป็นบรรทัดของตัวเอง
 *   (flex-wrap ตัดสินเอง) ชิดขวาเท่ากันทั้งสองแบบ จึงตรงกับค่าข้างใต้เสมอ
 * - `@xl`–`@2xl`: กลุ่มช่องลงมาใต้ชื่อคลัง เรียงแถวเดียวชิดขวา ทุกช่องถือป้ายของตัวเอง
 * - แคบกว่า `@xl`: จัด 2×2 ใต้ชื่อคลัง (สั่งซื้อ·ค้างรับ / รับ·FOC) ป้ายของใครของมัน
 *
 * ป้ายของแต่ละช่องอยู่ใน DOM เสมอ (ตั้งแต่ `@2xl` เป็น `sr-only`) ช่องกรอกจึงมีชื่อให้
 * screen reader ทุกขนาด ส่วนแถวหัวคอลัมน์เป็นของตกแต่ง (`aria-hidden`)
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
          <section key={group.key} className="@container rounded-lg border">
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
      className={cn("h-8 text-right", COL.input)}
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

/** ป้ายเหนือค่าของช่อง — ตั้งแต่ `@2xl` ย้ายไปเป็นหัวคอลัมน์ เหลือไว้ให้ screen reader */
const CELL_LABEL =
  "text-muted-foreground text-micro tracking-wide uppercase @2xl:sr-only" as const;

/** ป้ายของช่องกรอก — ตั้งแต่ `@xl` ชิดขวาและจบตรงกับตัวเลขในช่อง (`pe-3` = padding ของช่อง) */
const INPUT_LABEL = cn(CELL_LABEL, "@xl:self-end @xl:pe-3");

/** ค่าอ่านอย่างเดียวหนึ่งช่อง (สั่งซื้อ / ค้างรับ) */
function QtyCell({
  label,
  children,
}: {
  readonly label: string;
  readonly children: React.ReactNode;
}) {
  return (
    <span className={cn("flex flex-col tabular-nums", COL.qtyRow)}>
      <span className={CELL_LABEL}>{label}</span>
      {/* สูงเท่าช่องกรอกเมื่ออยู่แถวเดียวกับมัน ค่าจึงอยู่ระดับเดียวกับตัวเลขในช่อง */}
      <span className="flex items-center @xl:h-8">{children}</span>
    </span>
  );
}

/**
 * หัวคอลัมน์ของแถวคลัง — มีตั้งแต่ `@2xl` วางชิดขวาบนแถวบรรทัด PO
 * โครงต้องเหมือนกลุ่มช่องของแถวคลังทุกชั้น (ช่องไฟ + FOC จับคู่กับหน่วย) ไม่งั้นหัวเลื่อน
 * `pe-3` = padding ขวาของช่องกรอก ป้ายจึงจบตรงกับตัวเลขในช่อง
 */
function ColumnHeads() {
  const t = useTranslations("procurement.goodsReceiveNote");
  return (
    <div
      aria-hidden="true"
      className={cn(
        "text-muted-foreground text-micro ms-auto hidden shrink-0 items-center tracking-wide uppercase @2xl:flex",
        COL.gap,
      )}
    >
      <span className={COL.qtyHead}>{t("colPoOriginal")}</span>
      <span className={COL.qtyHead}>{t("colPoRemaining")}</span>
      <span className={cn("pe-3 text-right", COL.input)}>
        {t("colReceiving")}
      </span>
      <span className="flex gap-x-1.5">
        <span className={cn("pe-3 text-right", COL.input)}>{t("colFoc")}</span>
        <span className={COL.unitHead} />
      </span>
    </div>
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
  const open = lineRemain(po, detail);

  return (
    <div className="border-t">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-0.5 px-4 pt-2 pb-1 text-xs">
        {/* min-w-64 = ที่ที่เลขที่ PO + วันที่ต้องการ — เหลือน้อยกว่านี้หัวคอลัมน์ลงบรรทัดใหม่ */}
        <div className="flex min-w-64 flex-1 flex-wrap items-center gap-x-4 gap-y-0.5">
          <span className="font-medium">{po.po_no}</span>
          <span className="text-muted-foreground">
            {po.delivery_date ? formatDate(po.delivery_date, dateFormat) : "-"}
          </span>
          <span className="text-muted-foreground tabular-nums">
            {t("colRemainTotal")} {formatQty(open)} {unit}
          </span>
        </div>
        <ColumnHeads />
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
        // บรรทัดที่ไม่มีคลังติดมา = ทั้งบรรทัด PO เป็นแถวเดียว
        const original = loc ? loc.order_qty : detail.order_qty;
        const remain = loc ? (loc.remain_qty ?? loc.order_qty) : open;
        const name = row.location_name || loc?.location_name || "";
        return (
          <div
            key={key}
            className="flex flex-wrap items-end gap-x-4 gap-y-1.5 border-t border-dashed py-1.5 pr-4 pl-8 text-xs @2xl:items-center"
          >
            <div className="flex min-w-32 flex-1 items-center gap-x-4">
              <Building
                className="text-muted-foreground size-3.5 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <NameWithSubtext
                  primary={name}
                  secondary={row.location_code || loc?.location_code || ""}
                />
              </div>
            </div>
            <div
              className={cn(
                "grid basis-full grid-cols-[auto_auto] justify-start gap-y-1.5 @xl:ms-auto @xl:flex @xl:shrink-0 @xl:basis-auto @xl:items-end @2xl:items-center",
                COL.gap,
              )}
            >
              <QtyCell label={t("colPoOriginal")}>
                {formatQty(original)}
              </QtyCell>
              <QtyCell label={t("colPoRemaining")}>{formatQty(remain)}</QtyCell>
              <label className="flex flex-col">
                <span className={INPUT_LABEL}>{t("colReceiving")}</span>
                <QtyField
                  value={row.received_qty}
                  onValueChange={(n) => onEdit(key, { received_qty: n })}
                />
              </label>
              <div className="flex items-end gap-x-1.5">
                <label className="flex flex-col">
                  <span className={INPUT_LABEL}>{t("colFoc")}</span>
                  <QtyField
                    value={row.foc_qty}
                    onValueChange={(n) => onEdit(key, { foc_qty: n })}
                  />
                </label>
                <span
                  className={cn(
                    "text-muted-foreground text-micro flex h-8 items-center",
                    COL.unitRow,
                  )}
                >
                  {row.received_unit_name || unit}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
