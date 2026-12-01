import { useTranslations } from "use-intl";
import { ArrowRight, Package } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { StoreRequisitionTemplate } from "@/types/store-requisition";

interface Props {
  readonly template: StoreRequisitionTemplate;
  readonly onSelect: (template: StoreRequisitionTemplate) => void;
}

const PREVIEW_LIMIT = 3;

/**
 * การ์ดแม่แบบในหน้าเลือกแม่แบบ — ทรงเดียวกับการ์ดแม่แบบ PR บวกบรรทัดคลังต้นทาง → ปลายทาง
 * (ใบเบิกที่ได้ผูกคู่คลังนี้) · list อาจไม่แนบบรรทัดมา → ไม่มีตัวอย่างสินค้า/ป้ายจำนวน
 */
export default function TemplateCard({ template, onSelect }: Props) {
  const t = useTranslations("storeOperation.storeRequisition");
  const items = template.store_requisition_template_detail;
  const previewItems = items?.slice(0, PREVIEW_LIMIT) ?? [];
  const remaining = (items?.length ?? 0) - PREVIEW_LIMIT;
  const hasRoute = !!(template.from_location_name || template.to_location_name);

  return (
    <button
      type="button"
      onClick={() => onSelect(template)}
      className="group bg-card hover:border-primary/40 focus-visible:ring-primary/40 flex w-full min-w-0 items-start gap-3 rounded-xl border p-3 text-left transition-colors duration-200 focus:outline-none focus-visible:ring-2"
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-foreground truncate text-sm font-semibold">
              {template.name}
            </h3>
            {template.workflow_name && (
              <p className="text-muted-foreground text-micro mt-0.5 truncate">
                {template.workflow_name}
              </p>
            )}
          </div>
          {items && (
            <Badge
              variant="secondary"
              size="xs"
              className="shrink-0 tabular-nums"
            >
              {t("nItems", { count: items.length })}
            </Badge>
          )}
        </div>

        {hasRoute && (
          <p className="text-muted-foreground flex min-w-0 items-center gap-1 text-xs">
            <span className="min-w-0 truncate">
              {template.from_location_name ?? "—"}
            </span>
            <ArrowRight aria-hidden="true" className="size-3 shrink-0" />
            <span className="min-w-0 truncate">
              {template.to_location_name ?? "—"}
            </span>
          </p>
        )}

        {previewItems.length > 0 && (
          <div className="bg-muted/40 space-y-1 rounded-md border p-2">
            {previewItems.map((item) => (
              <div
                key={item.id}
                className="text-micro flex min-w-0 items-center gap-1.5"
              >
                <Package
                  aria-hidden="true"
                  className="text-muted-foreground size-3 shrink-0"
                />
                {item.product_code && (
                  <Badge
                    variant="outline"
                    size="xs"
                    className="text-micro-legal shrink-0"
                  >
                    {item.product_code}
                  </Badge>
                )}
                <span className="text-foreground min-w-0 flex-1 truncate">
                  {item.product_name}
                </span>
                <span className="text-muted-foreground shrink-0 tabular-nums">
                  {item.requested_qty} {item.inventory_unit_name}
                </span>
              </div>
            ))}
            {remaining > 0 && (
              <p className="text-muted-foreground/70 text-micro-legal pl-4.5">
                {t("nMore", { count: remaining })}
              </p>
            )}
          </div>
        )}
      </div>
    </button>
  );
}
