import { useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import { ClipboardList, Loader2 } from "lucide-react";
import SearchInput from "@/components/search-input";
import EmptyComponent from "@/components/empty-component";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useElementWidth } from "@/hooks/use-element-width";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import type { PoForGrn } from "@/types/purchase-order";
import { cmpStr } from "./review-model";
import { isDetailUsable, isPoUsable, usableLocations } from "../grn-po-usable";

const PO_CARDS_MAX_WIDTH = 900;

interface StepSelectPoProps {
  readonly poList: readonly PoForGrn[];
  readonly isLoading: boolean;
  readonly selected: ReadonlySet<string>;
  readonly onChange: (next: Set<string>) => void;
}

/** จำนวนบรรทัดของ PO ที่ใช้ได้และยังเหลือรับ (remain > 0) */
function countRemainingLines(po: PoForGrn): number {
  return po.po_detail.filter((d) => {
    if (!isDetailUsable(po, d)) return false;
    const locs = usableLocations(po, d);
    const remain = d.locations?.length
      ? locs.reduce((sum, l) => sum + (l.remain_qty ?? l.order_qty), 0)
      : d.order_qty - d.received_qty;
    return remain > 0;
  }).length;
}

/**
 * ขั้นเลือกใบสั่งซื้อ — เลือกที่ระดับหัวเอกสารอย่างเดียว (ไม่กางบรรทัด)
 * คีย์ที่เลือกคือ `po.id`
 */
export function StepSelectPo({
  poList,
  isLoading,
  selected,
  onChange,
}: StepSelectPoProps) {
  const t = useTranslations("procurement.goodsReceiveNote");
  const tfl = useTranslations("field");
  const { dateFormat } = useProfile();
  const [search, setSearch] = useState("");
  const [setBox, boxWidth] = useElementWidth();
  const asCards = boxWidth !== undefined && boxWidth < PO_CARDS_MAX_WIDTH;

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return poList
      .filter((po) => !q || po.po_no.toLowerCase().includes(q))
      .map((po) => ({
        po,
        lines: countRemainingLines(po),
        usable: isPoUsable(po),
      }))
      .sort(
        (a, b) =>
          cmpStr(a.po.delivery_date, b.po.delivery_date) ||
          cmpStr(a.po.order_date, b.po.order_date) ||
          cmpStr(a.po.po_no, b.po.po_no),
      );
  }, [poList, search]);

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next);
  };

  if (isLoading) {
    return (
      <div className="flex min-h-60 items-center justify-center">
        <Loader2 className="text-muted-foreground size-6 animate-spin" />
      </div>
    );
  }

  if (poList.length === 0) {
    return (
      <div className="rounded-lg border border-dashed py-12">
        <EmptyComponent
          icon={ClipboardList}
          title={t("noPo")}
          description={t("noPoDesc")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <SearchInput
          defaultValue={search}
          onSearch={setSearch}
          onInputChange={setSearch}
          placeholder={t("searchPoNo")}
          containerClassName="w-96 max-w-full"
          inputClassName="h-8 text-xs placeholder:text-xs"
        />
        {selected.size > 0 && (
          <Badge variant="primary-light" size="xs" className="tabular-nums">
            {t("nSelected", { count: selected.size })}
          </Badge>
        )}
      </div>

      <div ref={setBox} className="overflow-hidden rounded-lg border">
        {!asCards && (
          <div className="text-muted-foreground bg-secondary flex items-center gap-2.5 border-b px-4 py-2 text-xs font-semibold tracking-wide uppercase">
            <span className="w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">{tfl("poNo")}</span>
            <span className="w-28 shrink-0">{tfl("orderDate")}</span>
            <span className="w-28 shrink-0">{tfl("deliveryDate")}</span>
            <span className="w-24 shrink-0 text-right">{tfl("items")}</span>
            <span className="w-14 shrink-0 text-right">{tfl("currency")}</span>
          </div>
        )}

        <div className="max-h-[28rem] overflow-y-auto">
          {rows.map(({ po, lines, usable }) => {
            const checked = selected.has(po.id);
            const orderDate = formatDate(po.order_date, dateFormat);
            const deliveryDate = formatDate(po.delivery_date, dateFormat);
            return (
              <label
                key={po.id}
                title={usable ? undefined : t("poNotUsable")}
                className={cn(
                  "block border-b px-4 py-2.5 transition-colors last:border-b-0",
                  usable && "cursor-pointer",
                  checked && "bg-primary/5",
                  usable && !checked && "hover:bg-muted/20",
                )}
              >
                <div
                  className={cn(
                    "flex gap-2.5",
                    asCards ? "items-start" : "items-center",
                    !usable && "opacity-50",
                  )}
                >
                  <Checkbox
                    checked={checked}
                    disabled={!usable}
                    onCheckedChange={() => toggle(po.id)}
                    className={asCards ? "mt-0.5" : undefined}
                  />
                  {asCards ? (
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-foreground text-xs font-medium">
                          {po.po_no}
                        </span>
                        <span className="text-muted-foreground text-micro">
                          {po.currency_code}
                        </span>
                      </div>
                      <div className="text-muted-foreground text-micro flex flex-wrap gap-x-3 gap-y-0.5">
                        <span>
                          {tfl("orderDate")} {orderDate}
                        </span>
                        <span>
                          {tfl("deliveryDate")} {deliveryDate}
                        </span>
                      </div>
                      <div className="text-micro tabular-nums">
                        {t("poLineCount", { count: lines })}
                      </div>
                    </div>
                  ) : (
                    <>
                      <span className="text-foreground min-w-0 flex-1 truncate text-xs font-medium">
                        {po.po_no}
                      </span>
                      <span className="w-28 shrink-0 text-xs tabular-nums">
                        {orderDate}
                      </span>
                      <span className="w-28 shrink-0 text-xs tabular-nums">
                        {deliveryDate}
                      </span>
                      <span className="w-24 shrink-0 text-right text-xs tabular-nums">
                        {t("poLineCount", { count: lines })}
                      </span>
                      <span className="text-muted-foreground w-14 shrink-0 text-right text-xs">
                        {po.currency_code}
                      </span>
                    </>
                  )}
                </div>
                {!usable && (
                  <div className="text-warning-ink text-micro mt-1 ps-6.5">
                    {t("poNotUsable")}
                  </div>
                )}
              </label>
            );
          })}
          {rows.length === 0 && (
            <div className="text-muted-foreground px-4 py-8 text-center text-xs">
              {t("noPo")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
