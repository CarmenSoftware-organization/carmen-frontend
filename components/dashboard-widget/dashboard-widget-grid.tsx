import {
  CircleX,
  Clock,
  Info,
  TrendingDown,
  TrendingUp,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "use-intl";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useMemo, type ReactNode } from "react";
import { useWidgetTitle } from "./use-widget-title";
import {
  useReactTable,
  getCoreRowModel,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  DataGrid,
  DataGridContainer,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { AppTile, SubTile } from "@/components/icons/tiles";
import {
  StatusTile,
  WidgetParamsBadges,
} from "@/components/dashboard-widget/widget-status";
import { statusOf } from "@/components/dashboard-widget/status-meta";
import { lookupIcon } from "@/components/ui/status-icon-label";
import { cn } from "@/lib/utils";
import {
  Tooltip as UiTooltip,
  TooltipContent as UiTooltipContent,
  TooltipProvider as UiTooltipProvider,
  TooltipTrigger as UiTooltipTrigger,
} from "@/components/ui/tooltip";
import { useBuCode } from "@/hooks/use-bu-code";
import { Link, useNavigate } from "react-router";
import { useInViewport } from "@/hooks/use-in-viewport";
import {
  cellDocHref,
  docHref,
  idColumnKey,
} from "@/components/dashboard-widget/table-row-link";
import {
  applyDecimals,
  gaugeRange,
  gridClasses,
  thresholdColor,
  WIDGET_GRID_CLASS,
} from "@/components/dashboard-widget/widget-display";
import { dashboardDatasetDataQueryOptions } from "@/hooks/use-dashboard-dataset";
import {
  formatMetric,
  isCurrencyUnit,
  isPercentUnit,
  useWidgetLabels,
  type WidgetLabels,
} from "@/components/dashboard-widget/widget-labels";
import { TIME_DIMENSIONS } from "@/components/dashboard-widget/render-support";
import {
  isCategoricalData,
  isMatrixData,
  isScalarDeltaData,
  isNoValueScalar,
  isTableData,
  isTimeSeriesData,
  type CategoricalPoint,
  type CompositeWidgetItem,
  type DashboardDatasetDetail,
  type SystemWidgetConfigItem,
  type SystemWidgetConfigListResponse,
  type DatasetData,
  type DatasetMeta,
  type DatasetShape,
  type MatrixData,
  type TableColumn,
  type TableData,
  type TimeSeriesPoint,
  type WidgetDisplay,
  type WidgetParams,
} from "@/types/dashboard-widget";

export type ResolvedWidget = CompositeWidgetItem & {
  readonly meta: DatasetMeta;
  readonly data: DatasetData<DatasetShape>;
};

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

/** ป้ายบนแกน — ไม่ตั้ง fill แล้ว recharts ใช้ #666 ซึ่งจางเกินอ่านใน dark mode (~2.9:1) */
const AXIS_TICK = { fontSize: 10, fill: "var(--muted-foreground)" };

/**
 * กล่องข้อมูลตอนชี้กราฟ — ค่าตั้งต้นของ recharts เป็นพื้นขาวทั้งสองธีม แต่หัวกล่องรับสี
 * ตัวอักษรจากหน้า (อ่อนใน dark mode) จึงแทบมองไม่เห็น · ข้อความใช้สีกลาง ไม่ใช่สีของ series
 */
const TOOLTIP_STYLE = {
  contentStyle: {
    fontSize: "0.6875rem",
    color: "var(--popover-foreground)",
    backgroundColor: "var(--popover)",
    borderColor: "var(--border)",
    borderRadius: "var(--radius)",
  },
  itemStyle: { color: "var(--popover-foreground)" },
};

/** หมวดที่เกินชุดสี — เทาทั้งหมด ไม่วนสีเดิม (สีซ้ำ = อ่านว่าเป็นหมวดเดียวกัน) */
const REST_COLOR = "var(--muted-foreground)";

/**
 * สีของสถานะจากตารางเดียวกับ `StatusChip` · undefined = ไม่ใช่มิติสถานะ หรือสถานะที่ตาราง
 * ไม่รู้จัก — ให้ผู้เรียกใช้ชุดสีปกติ ห้ามคืนเทากลาง ๆ ไม่งั้นหลายสถานะจะเป็นสีเดียวกัน
 */
function statusColor(
  dimension: string | undefined,
  label: string,
): string | undefined {
  return dimension === "status" ? lookupIcon(label)?.color : undefined;
}

/** สีของชิ้นวงกลม: สถานะใช้สีเดียวกับชิปสถานะทั้งแอป ที่เหลือไล่ตามชุดสี เกินแล้วเป็นเทา */
function sliceColor(
  dimension: string | undefined,
  label: string,
  index: number,
): string {
  return statusColor(dimension, label) ?? CHART_COLORS[index] ?? REST_COLOR;
}

/**
 * สีของแท่ง: ชื่อแท่งอยู่บนแกนแล้ว สีต่อแท่งจึงไม่บอกอะไรเพิ่ม — ใช้สีเดียว
 * ยกเว้นสถานะ ซึ่งสีมีความหมายทั้งแอป
 */
function barColor(dimension: string | undefined, label: string): string {
  return statusColor(dimension, label) ?? CHART_COLORS[0];
}

/** สัดส่วนที่ปัดแล้วเป็น 0 แต่มีค่าจริง แสดง "<1%" — "0%" ข้างยอดหลักแสนอ่านว่าไม่มี */
function shareText(value: number, total: number): string {
  if (total <= 0) return "0%";
  const pct = (value / total) * 100;
  return pct > 0 && pct < 0.5 ? "<1%" : `${Math.round(pct)}%`;
}

const WIDGET_TYPE_ORDER: Record<string, number> = {
  kpi: 0,
  gauge: 0,
  sparkline: 1,
  pie: 2,
  bar: 3,
  line: 4,
  area: 4,
  table: 5,
  heatmap: 6,
};

export interface DashboardWidgetGridProps {
  readonly title: string;
  readonly description: string;
  readonly moduleName: string;
  readonly subTileFor: (datasetId: string) => string;
  readonly query: UseQueryResult<SystemWidgetConfigListResponse>;
  readonly hiddenDatasets?: ReadonlySet<string>;
}

export function DashboardWidgetGrid({
  title,
  description,
  moduleName,
  subTileFor,
  query,
  hiddenDatasets,
}: DashboardWidgetGridProps) {
  const t = useTranslations("dashboardWidget");
  const { data, isLoading, isError, error } = query;

  const widgets = (data?.items ?? [])
    .filter((w) => !hiddenDatasets?.has(w.dataset_id))
    // ชนิดที่ยังไม่มี card รองรับ (gauge/sparkline/heatmap) เดิมก็ render ไม่ออกอยู่แล้ว
    // — คัดออกตรงนี้เพื่อไม่ให้กินช่องกริดเปล่าและไม่ยิง dataset ทิ้ง
    .filter((w) => RENDERABLE_TYPES.has(w.widget_type))
    .sort((a, b) => {
      const groupDiff =
        WIDGET_TYPE_ORDER[a.widget_type] - WIDGET_TYPE_ORDER[b.widget_type];
      if (groupDiff !== 0) return groupDiff;
      return a.order_index - b.order_index;
    });

  return (
    <div className="@container space-y-4 p-3">
      <header className="flex items-center gap-3">
        <AppTile name={moduleName} size={40} />
        <div className="min-w-0">
          <h1 className="text-lg leading-tight font-semibold tracking-tight">
            {title}
          </h1>
          <p className="text-muted-foreground text-sm leading-snug">
            {description}
          </p>
        </div>
      </header>

      {isError && (
        <div
          role="alert"
          className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border p-3 text-sm"
        >
          {t("loadError", { message: error?.message ?? "Unknown error" })}
        </div>
      )}

      <section
        aria-busy={isLoading}
        aria-live="polite"
        className={WIDGET_GRID_CLASS}
      >
        {isLoading ? (
          <WidgetSkeletonCards />
        ) : (
          widgets.map((w) => (
            <LazyWidgetCard
              key={w.dataset_id}
              config={w}
              moduleName={moduleName}
              subTileFor={subTileFor}
            />
          ))
        )}

        {!isLoading && !isError && widgets.length === 0 && (
          <p className="bg-muted/30 text-muted-foreground col-span-full rounded-lg border border-dashed p-6 text-center text-sm">
            {t("empty")}
          </p>
        )}
      </section>
    </div>
  );
}

interface WidgetCardProps {
  readonly widget: ResolvedWidget;
  readonly moduleName: string;
  readonly subTileFor: (datasetId: string) => string;
}

function skeletonVariantFor(widgetType: string): "kpi" | "bar" | "pie" {
  if (widgetType === "pie") return "pie";
  if (widgetType === "kpi" || widgetType === "gauge") return "kpi";
  return "bar";
}

const RENDERABLE_TYPES = new Set([
  "kpi",
  "gauge",
  "pie",
  "bar",
  "line",
  "area",
  "table",
]);

function resolveWidget(
  config: SystemWidgetConfigItem,
  detail: DashboardDatasetDetail | undefined,
): ResolvedWidget | undefined {
  const base = {
    // system widget ไม่มีแถวใน DB — ใช้ dataset_id เป็น identity
    id: config.id ?? config.dataset_id,
    dataset_id: config.dataset_id,
    widget_type: config.widget_type,
    title: config.title,
    title_i18n: config.title_i18n,
    order_index: config.order_index,
    params: config.params,
  };
  if (config.meta && config.data)
    return { ...base, meta: config.meta, data: config.data };
  if (detail) return { ...base, meta: detail.meta, data: detail.data };
  return undefined;
}

/**
 * widget 1 ใบ = 1 query ของตัวเอง ยิงตอนเลื่อนเข้าใกล้ viewport แล้วส่ง payload
 * ที่ resolve แล้วให้ `children` วาด (ผู้เรียกเลือกการ์ดเองได้ เช่นหน้าที่จัดกลุ่ม
 * เป็น section)
 *
 * เดิมทั้งหน้าใช้ response ก้อนเดียวที่ gateway exec dataset ให้ครบทุกตัวก่อน จึง
 * เห็นข้อมูลพร้อมกันหลังตัวช้าสุด ตอนนี้ใบที่เสร็จก่อนขึ้นก่อน และใบที่ dataset พัง
 * ก็หายไปแค่ใบเดียว (เท่าพฤติกรรมเดิมที่ item มี `error` แล้วไม่ถูก render)
 *
 * config ที่พ่วง `meta`/`data` มาแล้ว (mock dashboard) จะไม่ยิง query เลย
 *
 * @param config - config ของ widget ใบนี้
 * @param className - class ของ wrapper — ผู้เรียกคุม col-span เอง
 * @param children - ฟังก์ชันวาดการ์ดจาก widget ที่ resolve แล้ว
 */
export function LazyWidget({
  config,
  className,
  children,
}: {
  readonly config: SystemWidgetConfigItem;
  readonly className?: string;
  readonly children: (widget: ResolvedWidget) => ReactNode;
}) {
  const buCode = useBuCode();
  const { ref, inView } = useInViewport<HTMLDivElement>();
  const preResolved = !!config.meta && !!config.data;
  const { data: detail, isError } = useQuery(
    dashboardDatasetDataQueryOptions(
      buCode,
      config.dataset_id,
      inView && !preResolved,
    ),
  );

  if (isError) return null;

  const resolved = resolveWidget(config, detail);

  return (
    <div ref={ref} className={cn("h-full", className)}>
      {resolved ? (
        children(resolved)
      ) : (
        <WidgetSkeleton variant={skeletonVariantFor(config.widget_type)} />
      )}
    </div>
  );
}

function LazyWidgetCard({
  config,
  moduleName,
  subTileFor,
}: {
  readonly config: SystemWidgetConfigItem;
  readonly moduleName: string;
  readonly subTileFor: (datasetId: string) => string;
}) {
  return (
    <LazyWidget
      config={config}
      className={gridClasses(config.widget_type, config.display)}
    >
      {(widget) => (
        <WidgetRouter
          widget={widget}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      )}
    </LazyWidget>
  );
}

/**
 * เลือกการ์ดตาม `widget_type` — **ตัวเดียวในระบบ** ทั้งกริดของ module dashboard,
 * การ์ดบน personal dashboard และ preview ในหน้าตั้งค่าใช้ตัวนี้ร่วมกัน
 *
 * เคยมี switch ตัวที่สองอยู่ใน `components/dashboard-widget/sortable-widget-item.tsx` แล้วตอนเพิ่มการ์ด gauge
 * ใส่ case ไว้ที่นี่ที่เดียว อีกตัวตกไปเข้า `default: return null` — widget หายทั้งใบ
 * โดยไม่มี error ให้เห็น รวมเหลือตัวเดียวเพื่อไม่ให้พลาดซ้ำ
 *
 * @param widget - widget ที่ resolve ข้อมูลแล้ว
 * @param moduleName - ชื่อ module สำหรับเลือกไอคอน
 * @param subTileFor - map dataset_id → ชื่อ sub-tile
 * @returns การ์ดของชนิดนั้น หรือ null เมื่อยังไม่มีการ์ดรองรับ
 */
export function WidgetRouter({
  widget,
  moduleName,
  subTileFor,
}: {
  readonly widget: CompositeWidgetItem;
  readonly moduleName: string;
  readonly subTileFor: (datasetId: string) => string;
}) {
  if (!widget.meta || !widget.data) return null;
  const resolved = widget as ResolvedWidget;
  // เส้น/พื้นที่ของ matrix ที่แกน x ไม่ใช่เวลา (สถานะ / คลัง) ไม่มีให้เลือกแล้ว
  // (`availableRenders`) — widget ที่บันทึกไว้ก่อนหน้าวาดเป็นแท่งแทนเส้นที่สื่อผิด
  const lineOverCategories =
    (widget.widget_type === "line" || widget.widget_type === "area") &&
    widget.meta.shape === "matrix" &&
    !!widget.meta.dimension &&
    !TIME_DIMENSIONS.has(widget.meta.dimension);
  if (lineOverCategories) {
    return (
      <MatrixBarCard
        widget={resolved}
        moduleName={moduleName}
        subTileFor={subTileFor}
      />
    );
  }
  switch (widget.widget_type) {
    case "kpi":
      return (
        <KpiCard
          widget={resolved}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      );
    case "gauge":
      return (
        <GaugeCard
          widget={resolved}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      );
    case "pie":
      return (
        <PieCard
          widget={resolved}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      );
    case "bar":
      return widget.meta.shape === "matrix" ? (
        <MatrixBarCard
          widget={resolved}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      ) : (
        <BarCard
          widget={resolved}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      );
    case "line":
    case "area":
      return widget.meta.shape === "matrix" ? (
        <MatrixLineCard
          widget={resolved}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      ) : (
        <LineCard
          widget={resolved}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      );
    case "table":
      return (
        <TableCard
          widget={resolved}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      );
    default:
      return null;
  }
}

function WidgetHeader({ widget, moduleName, subTileFor }: WidgetCardProps) {
  const t = useTranslations("dashboardWidget");
  const titleOf = useWidgetTitle();
  // widget กลุ่ม document.* ที่กรอง status → ไอคอนหลักเปลี่ยนตาม workflow status
  // ที่เหลือ (by-status / series / dataset ทั่วไป) → SubTile รูป doc-type เดิม
  const status = statusOf(widget.params);
  // document.* ตรงตัวอยู่แล้ว (ชื่อ + badge สื่อความหมายครบ) → ไม่ต้องมี description
  const isDocumentWidget = widget.dataset_id.startsWith("document.");
  // กราฟ/ตารางยอดเงิน: ตัวเลขบนแท่งเป็นเลขล้วน จึงบอกสกุลหลักของ BU ไว้ข้างชื่อการ์ด
  // (อยู่บรรทัดเดียวกับชื่อ — ไม่เพิ่มแถว) · KPI/เกจมีรหัสสกุลต่อท้ายตัวเลขอยู่แล้ว
  const labels = useWidgetLabels();
  const shape = widget.meta.shape;
  const currency =
    shape !== "scalar" && shape !== "scalar_delta"
      ? labels.unitSuffix(
          isCurrencyUnit(widget.meta.unit) ? widget.meta.unit : undefined,
        )
      : "";
  return (
    <div className="flex items-center gap-3">
      <span className="flex shrink-0">
        {status ? (
          <StatusTile status={status} size={32} />
        ) : (
          <SubTile
            name={subTileFor(widget.dataset_id)}
            parentName={moduleName}
            size={32}
          />
        )}
      </span>
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-start gap-1">
          <CardTitle className="text-sm leading-snug font-semibold">
            {titleOf(widget, widget.meta.name)}
          </CardTitle>
          {/* คำอธิบายของ dataset เขียนไว้ให้คนตั้งค่า ("capped by the selected row count",
              "(proxy)") ไม่ใช่ให้คนอ่านตัวเลขทุกเช้า — เก็บไว้หลังไอคอน ⓘ แทนการกินที่
              ใต้หัวการ์ดทุกใบ ซึ่งเคยดันกราฟจนรายการสีของโดนัทล้นขึ้นไปทับหัวการ์ด */}
          {!isDocumentWidget && widget.meta.description && (
            <UiTooltipProvider>
              <UiTooltip delayDuration={100}>
                <UiTooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={t("aboutWidget")}
                    className="text-muted-foreground hover:text-foreground focus-visible:ring-ring mt-px shrink-0 rounded-sm focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <Info className="size-3.5" aria-hidden="true" />
                  </button>
                </UiTooltipTrigger>
                <UiTooltipContent className="max-w-64 text-xs">
                  {widget.meta.description}
                </UiTooltipContent>
              </UiTooltip>
            </UiTooltipProvider>
          )}
          {currency && (
            <span className="text-muted-foreground bg-muted text-micro-legal mt-px shrink-0 rounded-md px-1.5 py-0.5 font-medium">
              {currency}
            </span>
          )}
        </div>
        <WidgetParamsBadges params={widget.params} />
      </div>
    </div>
  );
}

/**
 * การ์ดตัวเลขที่ backend ส่ง `{ value: null }` มา (ไม่มีฐานให้คิด เช่น ไม่มี PO ถึงกำหนด)
 * — ขึ้นหัวการ์ดตามปกติกับ "ไม่มีข้อมูล" แทนที่จะเป็น 0 หรือหายไปทั้งใบ
 */
function NoValueCard({ widget, moduleName, subTileFor }: WidgetCardProps) {
  const t = useTranslations("dashboardWidget");
  return (
    <Card className="h-full min-h-0 gap-2 overflow-hidden py-4">
      <CardHeader className="px-4">
        <WidgetHeader
          widget={widget}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      </CardHeader>
      <CardContent className="min-h-0 flex-1 px-4">
        <p className="text-muted-foreground py-6 text-center text-xs">
          {t("noData")}
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * ทศนิยมเริ่มต้นของตัวเลขเดียวเมื่อผู้ใช้ยังไม่ได้ตั้งเอง — ยอดเงิน 2 ตำแหน่ง (ยอดจาก backend
 * เป็นเลขทศนิยมยาว 51213.8927558 และ toLocaleString ตัดที่ 3 ซึ่งไม่ใช่รูปแบบยอดเงิน) ·
 * สัดส่วน (%) 1 ตำแหน่ง · ค่าที่ผู้ใช้ตั้งเองชนะเสมอ
 */
function withDefaultDecimals(
  widget: ResolvedWidget,
  forCurrency: boolean,
): ResolvedWidget["display"] {
  if (widget.display?.decimals != null) return widget.display;
  if (forCurrency && isCurrencyUnit(widget.meta.unit))
    return { ...widget.display, decimals: 2 };
  if (isPercentUnit(widget.meta.unit))
    return { ...widget.display, decimals: 1 };
  return widget.display;
}

export function KpiCard({ widget, moduleName, subTileFor }: WidgetCardProps) {
  const labels = useWidgetLabels();
  if (isNoValueScalar(widget.data))
    return (
      <NoValueCard
        widget={widget}
        moduleName={moduleName}
        subTileFor={subTileFor}
      />
    );
  if (!isScalarDeltaData(widget.data)) return null;
  const { value: raw, prev } = widget.data;
  const display = withDefaultDecimals(widget, true);
  const value = applyDecimals(raw, display);
  const hasDelta = widget.meta.shape === "scalar_delta" && prev !== undefined;
  const suffix = labels.unitSuffix(widget.meta.unit);
  const shareCaption = SHARE_BAR_CAPTION[widget.dataset_id];

  return (
    <Card className="h-full min-h-0 gap-2 overflow-hidden py-4">
      <CardHeader className="px-4">
        <WidgetHeader
          widget={widget}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      </CardHeader>
      <CardContent className="min-h-0 flex-1 px-4">
        {shareCaption ? (
          <ShareBar
            raw={raw}
            shown={value.toLocaleString()}
            caption={shareCaption}
          />
        ) : (
          <>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-bold tabular-nums">
                {value.toLocaleString()}
              </span>
              {suffix && (
                <span className="text-muted-foreground text-xs">{suffix}</span>
              )}
            </div>
            {hasDelta && (
              <DeltaIndicator
                value={raw}
                prev={prev}
                kind={widget.meta.delta_kind}
                params={widget.params}
                display={display}
              />
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * dataset ที่เป็น "ใช้ไปแล้วกี่ % ของทั้งก้อน" — การ์ด KPI วาดเป็นแถบแนวนอน + คำบรรยาย
 * ตาม mock Procurement Overview แทนตัวเลขใหญ่ · ค่า = คีย์คำบรรยายใน `dashboardWidget`
 */
const SHARE_BAR_CAPTION: Readonly<Record<string, "budgetUsed">> = {
  "procurement.spend-vs-budget": "budgetUsed",
};

/**
 * แถบสัดส่วน 0–100% · เกิน 100% (ใช้เกินงบ) แถบเต็มเป็นสีแดง ตัวเลขบอกว่าเกินเท่าไร
 * (ส่งค่าเกินให้ Progress ตรง ๆ แถบจะเลื่อนหลุดกรอบจนว่าง จึงบีบก่อน)
 */
function ShareBar({
  raw,
  shown,
  caption,
}: {
  readonly raw: number;
  readonly shown: string;
  readonly caption: "budgetUsed";
}) {
  const t = useTranslations("dashboardWidget");
  const text = t(caption, { value: shown });
  const over = raw > 100;
  return (
    <div className="flex h-full min-h-0 flex-col justify-center gap-1.5">
      <span
        className={cn(
          "shrink-0 self-end text-base font-semibold tabular-nums",
          over && "text-negative-ink",
        )}
      >
        {shown}%
      </span>
      <Progress
        value={Math.min(Math.max(raw, 0), 100)}
        variant={over ? "destructive" : "primary"}
        className="h-2.5 shrink-0"
        aria-label={text}
      />
      <p className="text-muted-foreground shrink-0 text-sm">{text}</p>
    </div>
  );
}

/**
 * Gauge — ค่าเดียวเทียบกับช่วงที่ตั้งไว้ (`display.min`/`max`)
 *
 * วาดเป็นครึ่งวงกลมด้วย SVG ไม่ใช่ recharts เพราะ RadialBarChart ต้องแปลงข้อมูล
 * เป็น series ก่อนทั้งที่ตรงนี้มีค่าเดียว และคุมมุม/ความหนาได้ตรงกว่า
 *
 * ผู้ใช้ที่ยังไม่ตั้ง `max` จะได้สเกลที่เดาให้ (ปัดขึ้นเป็นเลขกลม) พร้อมป้ายบอกว่า
 * เป็นค่าประมาณ — gauge ที่ไม่รู้ปลายทางอ่านความหมายไม่ได้ ต้องบอกให้รู้ตัว
 */
export function GaugeCard({ widget, moduleName, subTileFor }: WidgetCardProps) {
  const t = useTranslations("dashboardWidget");
  const labels = useWidgetLabels();
  if (isNoValueScalar(widget.data))
    return (
      <NoValueCard
        widget={widget}
        moduleName={moduleName}
        subTileFor={subTileFor}
      />
    );
  if (!isScalarDeltaData(widget.data)) return null;
  const suffix = labels.unitSuffix(widget.meta.unit);
  const raw = widget.data.value;
  const value = applyDecimals(raw, withDefaultDecimals(widget, false));
  const { min, max, isEstimated } = gaugeRange(
    raw,
    widget.display,
    widget.meta.unit,
  );
  const ratio = Math.min(Math.max((raw - min) / (max - min), 0), 1);
  const color = thresholdColor(raw, widget.display, "var(--chart-1)");

  // ครึ่งวงกลม: เส้นรอบวง = π × r ใช้ dasharray ตัดตามสัดส่วน
  const r = 52;
  const circumference = Math.PI * r;

  return (
    <Card className="h-full min-h-0 gap-2 overflow-hidden py-4">
      <CardHeader className="px-4">
        <WidgetHeader
          widget={widget}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      </CardHeader>
      <CardContent className="min-h-0 flex-1 px-4">
        {/* จัดให้พอดีกล่อง: การ์ดสูงเท่าที่ประกาศแล้ว svg ที่กว้างเต็มจะดันบรรทัด
            min/max ตกขอบ (การ์ดเป็น overflow-hidden) ให้ svg ย่อตามที่เหลือแทน */}
        <div className="flex h-full min-h-0 flex-col items-center justify-center">
          <svg
            viewBox="0 0 128 72"
            preserveAspectRatio="xMidYMid meet"
            className="max-h-full min-h-0 w-full max-w-[12rem] flex-1"
            role="img"
            aria-label={`${value} / ${max}`}
          >
            <path
              d={`M 12 64 A ${r} ${r} 0 0 1 116 64`}
              fill="none"
              stroke="var(--muted)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d={`M 12 64 A ${r} ${r} 0 0 1 116 64`}
              fill="none"
              stroke={color}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${ratio * circumference} ${circumference}`}
            />
          </svg>
          <div className="-mt-6 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tabular-nums" style={{ color }}>
              {value.toLocaleString()}
            </span>
            {suffix && (
              <span className="text-muted-foreground text-xs">{suffix}</span>
            )}
          </div>
          <div className="text-muted-foreground text-micro mt-1 flex w-full max-w-[12rem] justify-between tabular-nums">
            <span>{min.toLocaleString()}</span>
            <span>
              {max.toLocaleString()}
              {isEstimated ? ` ${t("gaugeEstimated")}` : ""}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function PieCard({ widget, moduleName, subTileFor }: WidgetCardProps) {
  const t = useTranslations("dashboardWidget");
  const labels = useWidgetLabels();
  if (!isCategoricalData(widget.data)) return null;
  const data = widget.data as readonly CategoricalPoint[];
  const total = data.reduce((acc, d) => acc + d.value, 0);
  const { unit, dimension } = widget.meta;
  const chartData = data.map((d, i) => ({
    name: labels.category(dimension, d.label),
    value: d.value,
    color: sliceColor(dimension, d.label, i),
  }));

  return (
    <Card className="h-full min-h-0 gap-2 overflow-hidden py-4">
      <CardHeader className="px-4">
        <WidgetHeader
          widget={widget}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      </CardHeader>
      <CardContent className="min-h-0 flex-1 px-4">
        {chartData.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-xs">
            {t("noData")}
          </p>
        ) : (
          // แถวต้อง h-full ด้วย: กล่องวงกลมกว้างตามความสูงตัวเอง (aspect-square)
          // ถ้าแถวสูงตามเนื้อหา ความสูงจะเป็น 0 แล้ววงกลมหายทั้งวง เหลือแต่ legend
          <div className="flex h-full items-center gap-3">
            <div className="aspect-square h-full shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    // รัศมีเป็น % ไม่ใช่ px คงที่: ขนาดการ์ดปรับได้แล้ว เลข px เดิม
                    // (38/64 ที่ทำไว้ตอนกล่องคงที่ 160px) จะโดนตัดขอบเมื่อการ์ดเล็กลง
                    innerRadius="55%"
                    outerRadius="85%"
                    dataKey="value"
                    labelLine={false}
                    // ค่าตั้งต้นของ recharts เป็นขาว — dark mode ได้เส้นขาวจ้ารอบทุกชิ้น
                    stroke="var(--card)"
                    isAnimationActive={false}
                  >
                    {chartData.map((item) => (
                      <Cell key={item.name} style={{ fill: item.color }} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: number, name: string) => [
                      labels.withUnit(v, unit),
                      name,
                    ]}
                    {...TOOLTIP_STYLE}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            {/* รายการสีต้องเลื่อนได้ในกล่องตัวเอง: เดิม ul ถูกจัดกลางแนวตั้ง (items-center)
                เมื่อรายการยาวกว่ากล่อง ครึ่งบนจึงล้นขึ้นไปทับหัวการ์ด */}
            <div className="h-full min-h-0 min-w-0 flex-1 overflow-y-auto">
              {/* กว้างตามเนื้อหา ไม่ยืดเต็มการ์ด — การ์ดกว้างเคยดันตัวเลขไปชิดขอบขวา ห่างจากชื่อ
                  ของมันครึ่งการ์ด ชื่อยาวยังถูกตัดเมื่อการ์ดแคบ (max-w-full) */}
              <ul className="grid min-h-full w-fit max-w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] content-center items-center gap-y-1.5">
                {chartData.map((item) => {
                  return (
                    <li
                      key={item.name}
                      className="col-span-full grid grid-cols-subgrid items-center"
                    >
                      <span
                        aria-hidden="true"
                        className="mr-1.5 size-2 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span
                        className="text-micro min-w-0 truncate leading-tight"
                        title={item.name}
                      >
                        {item.name}
                      </span>
                      <span className="text-micro pl-3 text-right font-semibold tabular-nums">
                        {formatMetric(item.value, unit)}
                      </span>
                      <span className="text-muted-foreground text-micro w-9 text-right tabular-nums">
                        {shareText(item.value, total)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function BarCard({ widget, moduleName, subTileFor }: WidgetCardProps) {
  const t = useTranslations("dashboardWidget");
  const labels = useWidgetLabels();
  // time_series วาดเป็นแท่งได้ (backend ประกาศไว้) — แกนเป็นวันที่ จึงต้องคงลำดับเวลา
  // ไม่ใช่เรียงตามค่าเหมือน categorical
  const isSeries = widget.meta.shape === "time_series";
  if (!isSeries && !isCategoricalData(widget.data)) return null;
  if (isSeries && !isTimeSeriesData(widget.data)) return null;

  const { unit, dimension } = widget.meta;
  const sorted = isSeries
    ? (widget.data as readonly TimeSeriesPoint[]).map((d) => ({
        name: d.date,
        value: d.value,
        color: CHART_COLORS[0],
      }))
    : (widget.data as readonly CategoricalPoint[])
        .slice()
        .sort((a, b) => b.value - a.value)
        .map((d) => ({
          name: labels.category(dimension, d.label),
          value: d.value,
          color: barColor(dimension, d.label),
        }));
  // แท่งบางเกินไปเมื่อบีบให้พอดีกล่อง — คงความสูงต่อแท่งไว้แล้วให้กล่องเลื่อนแทน
  const chartHeight = Math.max(120, sorted.length * 26);

  return (
    <Card className="h-full min-h-0 gap-2 overflow-hidden py-4">
      <CardHeader className="px-4">
        <WidgetHeader
          widget={widget}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      </CardHeader>
      <CardContent className="min-h-0 flex-1 px-4">
        {sorted.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-xs">
            {t("noData")}
          </p>
        ) : (
          <div className="h-full min-h-0 overflow-y-auto">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <BarChart
                layout="vertical"
                data={sorted}
                margin={{ top: 0, right: 60, bottom: 0, left: 0 }}
                barCategoryGap="20%"
              >
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={<SingleLineTick width={BAR_LABEL_WIDTH} />}
                  tickLine={false}
                  axisLine={false}
                  width={BAR_LABEL_WIDTH}
                  interval={0}
                />
                <Tooltip
                  // ชุดเดียว ไม่มีชื่อ series — ตัด ":" ที่ recharts คั่นไว้ออก
                  separator=""
                  formatter={(v: number) => [labels.withUnit(v, unit), ""]}
                  {...TOOLTIP_STYLE}
                  cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                />
                <Bar
                  dataKey="value"
                  radius={[0, 3, 3, 0]}
                  // แท่งเดียว (เช่น My pending PRs ที่มี PR ใบเดียว) เคยหนาเต็มกล่อง
                  maxBarSize={18}
                  isAnimationActive={false}
                >
                  {sorted.map((item) => (
                    <Cell key={item.name} style={{ fill: item.color }} />
                  ))}
                  <LabelList
                    dataKey="value"
                    position="right"
                    // ตัวเลขล้วน — หน่วย (รวมรหัสสกุลเงินของ BU) อยู่ใน tooltip
                    formatter={(v: number) => formatMetric(v, unit)}
                    style={{ fontSize: 10, fill: "var(--foreground)" }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * ระบายใต้เส้นของ area — โปร่งพอให้เส้นตาราง/เส้นอื่นยังเห็น (matrix หลาย series ไม่ stack:
 * ค่าแต่ละงวดคือยอดของงวดนั้น ไม่ใช่ส่วนหนึ่งของยอดรวม)
 */
const AREA_FILL_OPACITY = 0.18;

export function LineCard({ widget, moduleName, subTileFor }: WidgetCardProps) {
  const t = useTranslations("dashboardWidget");
  const labels = useWidgetLabels();
  if (!isTimeSeriesData(widget.data)) return null;
  const data = widget.data as readonly TimeSeriesPoint[];
  const points = data.map((p) => ({ date: p.date, value: p.value }));
  const unit = widget.meta.unit;
  // line กับ area เคยวาดเป็นเส้นเหมือนกันเป๊ะ — ปุ่ม Area ไม่มีผลอะไรเลย
  const isArea = widget.widget_type === "area";
  const Chart = isArea ? AreaChart : LineChart;
  const allIntegers = points.every((p) => Number.isInteger(p.value));
  const yAxisWidth = lineAxisWidth(points.map((p) => p.value));

  return (
    <Card className="h-full min-h-0 gap-2 overflow-hidden py-4">
      <CardHeader className="px-4">
        <WidgetHeader
          widget={widget}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      </CardHeader>
      <CardContent className="min-h-0 flex-1 px-4">
        {points.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-xs">
            {t("noData")}
          </p>
        ) : (
          <div className="relative h-full min-h-0">
            <ResponsiveContainer
              width="100%"
              height="100%"
              className="absolute inset-0"
            >
              <Chart
                data={points}
                margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  // เดิม width 40 + margin ซ้าย -16 เหลือที่ให้ป้ายแค่ ~24px ป้าย "0.75" จึงถูกตัด
                  // เหลือ ".75" — ให้กว้างตามป้ายที่ยาวที่สุด และนับจำนวนนับไม่ให้มีทศนิยม
                  width={yAxisWidth}
                  allowDecimals={!allIntegers}
                />
                <Tooltip
                  // ชุดเดียว ไม่มีชื่อ series — ตัด ":" ที่ recharts คั่นไว้ออก
                  separator=""
                  formatter={(v: number) => [labels.withUnit(v, unit), ""]}
                  {...TOOLTIP_STYLE}
                  cursor={{ stroke: "var(--muted)", strokeWidth: 1 }}
                />
                {isArea ? (
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="var(--chart-1)"
                    fill="var(--chart-1)"
                    fillOpacity={AREA_FILL_OPACITY}
                    strokeWidth={2}
                    dot={{ r: 2, fill: "var(--chart-1)" }}
                    activeDot={{ r: 4 }}
                    isAnimationActive={false}
                  />
                ) : (
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="var(--chart-1)"
                    strokeWidth={2}
                    dot={{ r: 2, fill: "var(--chart-1)" }}
                    activeDot={{ r: 4 }}
                    isAnimationActive={false}
                  />
                )}
              </Chart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface MatrixSeries {
  readonly key: string;
  readonly name: string;
  readonly color: string;
  /** เกินจำนวนสีในชุด — วนสีเดิมแต่จางลง ให้ยังแยกจากรอบแรกได้ */
  readonly faded: boolean;
}

/**
 * matrix → ข้อมูลของ recharts: 1 จุดต่อคอลัมน์ (แกน x) ที่มีคีย์ `s<i>` ต่อ series
 * (แถวของ matrix) — ใช้คีย์ลำดับแทนชื่อ series เพราะชื่อเช่นรหัสงวด "2026-05" หรือ
 * ชื่อ location ที่มีจุด recharts จะอ่านเป็น path ของ object
 *
 * ชื่อ series และชื่อบนแกนผ่าน `labels.category` — สถานะแปลแล้ว (เดิมโชว์รหัสดิบ
 * `in_progress` ทั้งที่วงกลมโชว์ "In Progress")
 *
 * @param m - matrix จาก backend
 * @param meta - meta ของ dataset (มิติของแถว/คอลัมน์)
 * @param labels - ป้ายตาม locale
 * @returns series (ชื่อ + สี) กับจุดข้อมูล
 */
function matrixChartData(
  m: MatrixData,
  meta: DatasetMeta,
  labels: WidgetLabels,
) {
  const series: MatrixSeries[] = m.rows.map((name, i) => ({
    key: `s${i}`,
    name: labels.category(meta.series_dimension, name),
    color: CHART_COLORS[i % CHART_COLORS.length],
    faded: i >= CHART_COLORS.length,
  }));
  const points = m.cols.map((col, ci) => {
    const point: Record<string, string | number> = {
      name: labels.category(meta.dimension, col),
    };
    m.rows.forEach((_, ri) => {
      point[`s${ri}`] = m.values[ri]?.[ci] ?? 0;
    });
    return point;
  });
  return { series, points };
}

/** รายการสีของ series เหนือกราฟ — ห่อบรรทัดได้ ไม่กินความสูงของกราฟแบบ <Legend> */
function SeriesLegend({
  series,
}: {
  readonly series: readonly MatrixSeries[];
}) {
  return (
    <ul className="text-micro-legal text-muted-foreground flex flex-wrap gap-x-3 gap-y-0.5">
      {series.map((s) => (
        <li key={s.key} className="flex min-w-0 items-center gap-1">
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-sm"
            style={{ backgroundColor: s.color, opacity: s.faded ? 0.55 : 1 }}
          />
          <span className="truncate">{s.name}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * กลุ่มแท่งเกินนี้ถือว่าแน่น — ป้าย "0" ใต้ทุกกลุ่ม (เช่นรายวัน 31 กลุ่ม × 2 งวด) กลบตัวเลข
 * ที่มีความหมาย ส่วนรายการสั้น (สถานะ 5 ตัว) ยังโชว์ 0 ให้รู้ว่า "ไม่มี" ไม่ใช่ "หาย"
 */
const DENSE_BAR_GROUPS = 12;

/**
 * แท่งจัดกลุ่มของ matrix — แกนตั้งเป็นกลุ่ม (location / สถานะ) แต่ละกลุ่มมี 1 แท่งต่อ
 * series (งวด) เรียงแนวนอนแบบเดียวกับ `BarCard` ป้ายชื่อยาว ๆ จึงไม่ทับกัน
 */
export function MatrixBarCard({
  widget,
  moduleName,
  subTileFor,
}: WidgetCardProps) {
  const t = useTranslations("dashboardWidget");
  const labels = useWidgetLabels();
  if (!isMatrixData(widget.data)) return null;
  const { series, points } = matrixChartData(
    widget.data as MatrixData,
    widget.meta,
    labels,
  );
  const unit = widget.meta.unit;
  const fmt = (v: number) => labels.withUnit(v, unit);
  const dense = points.length > DENSE_BAR_GROUPS;
  // คงความหนาต่อแท่งแล้วให้กล่องเลื่อนแทนการบีบ เหมือน BarCard
  const chartHeight = Math.max(
    120,
    points.length * Math.max(26, series.length * 12 + 10),
  );

  return (
    <Card className="h-full min-h-0 gap-2 overflow-hidden py-4">
      <CardHeader className="px-4">
        <WidgetHeader
          widget={widget}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-1 px-4">
        {points.length === 0 || series.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-xs">
            {t("noData")}
          </p>
        ) : (
          <>
            <SeriesLegend series={series} />
            <div className="min-h-0 flex-1 overflow-y-auto">
              <ResponsiveContainer width="100%" height={chartHeight}>
                <BarChart
                  layout="vertical"
                  data={points}
                  margin={{ top: 0, right: 60, bottom: 0, left: 0 }}
                  barCategoryGap="20%"
                  barGap={1}
                >
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={<SingleLineTick width={BAR_LABEL_WIDTH} />}
                    tickLine={false}
                    axisLine={false}
                    width={BAR_LABEL_WIDTH}
                    interval={0}
                  />
                  <Tooltip
                    formatter={(v: number, name: string) => [fmt(v), name]}
                    {...TOOLTIP_STYLE}
                    cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                  />
                  {series.map((s) => (
                    <Bar
                      key={s.key}
                      dataKey={s.key}
                      name={s.name}
                      fill={s.color}
                      fillOpacity={s.faded ? 0.55 : 1}
                      radius={[0, 3, 3, 0]}
                      maxBarSize={14}
                      isAnimationActive={false}
                    >
                      {/* ค่าปลายแท่ง — งวดที่เป็น 0 ไม่มีแท่งให้เห็น ตัวเลขบอกว่า "ไม่มี" ไม่ใช่ "หาย"
                          ยกเว้นกราฟแน่น (DENSE_BAR_GROUPS) ที่ 0 เต็มจอจนอ่านค่าจริงไม่ออก */}
                      <LabelList
                        dataKey={s.key}
                        position="right"
                        // ตัวเลขล้วน (หน่วยอยู่ใน tooltip) — ต่อหน่วยแล้วป้ายตัดบรรทัดทับแท่งข้างล่าง
                        formatter={(v: number) =>
                          dense && v === 0 ? "" : formatMetric(v, unit)
                        }
                        style={{ fontSize: 9, fill: "var(--muted-foreground)" }}
                      />
                    </Bar>
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * หลายเส้นของ matrix — 1 เส้นต่อ series (งวด / vendor) บนแกน x เดียวกัน เช่นวันที่
 * 01–31 ของงวด ซ้อนกันให้เห็นจังหวะของแต่ละงวด
 */
export function MatrixLineCard({
  widget,
  moduleName,
  subTileFor,
}: WidgetCardProps) {
  const t = useTranslations("dashboardWidget");
  const labels = useWidgetLabels();
  if (!isMatrixData(widget.data)) return null;
  const m = widget.data as MatrixData;
  const { series, points } = matrixChartData(m, widget.meta, labels);
  const unit = widget.meta.unit;
  const fmt = (v: number) => labels.withUnit(v, unit);
  const isArea = widget.widget_type === "area";
  const Chart = isArea ? AreaChart : LineChart;
  const all = m.values.flat();
  const allIntegers = all.every((v) => Number.isInteger(v));
  const yAxisWidth = lineAxisWidth(all);
  // แกน x เป็นวันที่เต็มก็ตัดปีออกเหมือน LineCard · วันของงวด (01) / เดือน (2026-06) คงไว้
  const tickOf = (v: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.slice(5) : v;

  return (
    <Card className="h-full min-h-0 gap-2 overflow-hidden py-4">
      <CardHeader className="px-4">
        <WidgetHeader
          widget={widget}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-1 px-4">
        {points.length === 0 || series.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-xs">
            {t("noData")}
          </p>
        ) : (
          <>
            <SeriesLegend series={series} />
            <div className="relative min-h-0 flex-1">
              <ResponsiveContainer
                width="100%"
                height="100%"
                className="absolute inset-0"
              >
                <Chart
                  data={points}
                  margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={AXIS_TICK}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={tickOf}
                  />
                  <YAxis
                    tick={AXIS_TICK}
                    tickLine={false}
                    axisLine={false}
                    width={yAxisWidth}
                    allowDecimals={!allIntegers}
                  />
                  <Tooltip
                    formatter={(v: number, name: string) => [fmt(v), name]}
                    {...TOOLTIP_STYLE}
                    cursor={{ stroke: "var(--muted)", strokeWidth: 1 }}
                  />
                  {series.map((s) =>
                    isArea ? (
                      <Area
                        key={s.key}
                        type="monotone"
                        dataKey={s.key}
                        name={s.name}
                        stroke={s.color}
                        strokeOpacity={s.faded ? 0.55 : 1}
                        fill={s.color}
                        fillOpacity={AREA_FILL_OPACITY}
                        strokeWidth={2}
                        dot={{ r: 2, fill: s.color }}
                        activeDot={{ r: 4 }}
                        isAnimationActive={false}
                      />
                    ) : (
                      <Line
                        key={s.key}
                        type="monotone"
                        dataKey={s.key}
                        name={s.name}
                        stroke={s.color}
                        strokeOpacity={s.faded ? 0.55 : 1}
                        strokeWidth={2}
                        dot={{ r: 2, fill: s.color }}
                        activeDot={{ r: 4 }}
                        isAnimationActive={false}
                      />
                    ),
                  )}
                </Chart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

type TableRow = Record<string, unknown>;

const TABLE_ICONS: Record<string, LucideIcon> = {
  "undo-2": Undo2,
  "circle-x": CircleX,
};

function isNumericColumn(type?: TableColumn["type"]): boolean {
  return type === "number" || type === "currency";
}

/**
 * คอลัมน์ยอดเงินของตาราง (backend ประกาศ type `currency`) — 2 ตำแหน่งเท่ากันทุกแถว
 * เดิมใช้ `toLocaleString()` คอลัมน์เดียวกันจึงขึ้นทั้ง "9,994" และ "4,719.513"
 */
const MONEY_CELL = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatTableCell(
  value: unknown,
  type?: TableColumn["type"],
  unit?: string,
): string {
  if (value === null || value === undefined || value === "") return "—";
  if (type === "currency" && typeof value === "number") {
    return MONEY_CELL.format(value);
  }
  if (isNumericColumn(type) && typeof value === "number") {
    const n = unit ? formatMetric(value, unit) : value.toLocaleString();
    // สกุลเงินอยู่ที่หัวคอลัมน์ — เป็นสกุลหลักของ BU ไม่ใช่บาทเสมอไป
    return n;
  }
  return String(value);
}

function renderTableCell(
  value: unknown,
  type?: TableColumn["type"],
  unit?: string,
): ReactNode {
  if (type === "icon") {
    const Icon = typeof value === "string" ? TABLE_ICONS[value] : undefined;
    return Icon ? (
      <Icon className="text-muted-foreground size-4" aria-hidden="true" />
    ) : null;
  }
  return formatTableCell(value, type, unit);
}

/**
 * ข้อมูลของ widget ในรูปตาราง — ตัวที่เป็น `table` อยู่แล้วส่งต่อตรง ๆ ส่วน
 * categorical/ranked สร้างคอลัมน์ให้เอง
 *
 * backend ประกาศไว้แล้วว่า categorical กับ ranked วาดเป็นตารางได้ (`supported_renders`)
 * แต่ payload เป็น `[{label, value}]` ไม่ใช่ `{columns, rows}` ที่ `TableCard` ต้องการ
 * ตัวแปลงนี้คือส่วนที่ขาด — ไม่ต้องแตะ dataset หรือ SQL เลย
 *
 * รับค่าดิบ (ไม่ใช่ทั้ง widget) เพราะฝั่งผู้เรียกต้อง memo ผลลัพธ์ให้ได้ — `widget`
 * ถูกสร้างใหม่ทุก render ที่ `buildFullWidget` ถ้าเอามาเป็น dependency ตรง ๆ
 * `useReactTable` จะได้ data/columns ชุดใหม่ทุกรอบแล้ววนไม่จบ
 *
 * หัวคอลัมน์มาจาก `meta.dimension` / `unit` ("สถานะ | จำนวน") แทนหัวกลาง "รายการ | ค่า (items)"
 * ที่เคยได้ทุกตาราง และชื่อในแถวผ่าน `labels.category` (สถานะแปล ชื่อจริงคงเดิม)
 *
 * @param raw - `widget.data` ดิบ
 * @param meta - meta ของ dataset (มิติ + หน่วย)
 * @param labels - ป้ายตาม locale
 * @param rankHeader - หัวคอลัมน์อันดับของ ranked
 * @returns TableData หรือ null เมื่อรูปข้อมูลใช้ไม่ได้
 */
function asTableData(
  raw: unknown,
  meta: Pick<DatasetMeta, "unit" | "dimension" | "series_dimension">,
  labels: WidgetLabels,
  rankHeader: string,
): TableData | null {
  if (isTableData(raw)) return raw as TableData;
  const { unit, dimension } = meta;
  if (isMatrixData(raw)) return matrixAsTable(raw as MatrixData, meta, labels);
  if (!isCategoricalData(raw)) return null;

  const points = raw as readonly CategoricalPoint[];
  // ranked พ่วง `rank` มาด้วย — โชว์เป็นคอลัมน์แรกเพื่อไม่ให้ลำดับหายไปตอนเป็นตาราง
  const isRanked =
    points.length > 0 &&
    typeof (points[0] as { rank?: number }).rank === "number";
  // ranked ของเอกสารพก id มาใน extras — ยกขึ้นเป็นคอลัมน์ `id` ให้แถวคลิกได้
  // เหมือนตารางตระกูล document.* (คอลัมน์ชนิดนี้ไม่ถูกวาด ดู TableCard)
  const extraId = (p: CategoricalPoint): string | undefined => {
    const v = (p as { extras?: Record<string, unknown> }).extras?.id;
    return typeof v === "string" && v.length > 0 ? v : undefined;
  };
  const hasId = points.some((p) => extraId(p) !== undefined);

  const columns: TableColumn[] = [
    ...(hasId ? [{ key: "id", label: "", type: "id" as const }] : []),
    ...(isRanked
      ? [{ key: "rank", label: rankHeader, type: "number" as const }]
      : []),
    { key: "label", label: labels.dimension(dimension), type: "text" },
    {
      key: "value",
      label: labels.valueHeader(unit),
      type: "number",
      unit,
    },
  ];

  return {
    columns,
    rows: points.map((p, i) => ({
      ...(hasId ? { id: extraId(p) ?? "" } : {}),
      ...(isRanked ? { rank: (p as { rank?: number }).rank ?? i + 1 } : {}),
      label: labels.category(dimension, p.label),
      value: p.value,
    })),
  };
}

/**
 * matrix เป็นตาราง — ด้านที่มีหลายค่าเป็นแถว อีกด้านเป็นคอลัมน์ ตารางจึงยาวลงไม่กว้างออก
 *
 * เดิมสมมติว่า series มีไม่กี่ตัว (งวด) แล้ววาง series เป็นคอลัมน์เสมอ ใช้ได้กับชุดเทียบงวด
 * (2 งวด × สถานะ/วัน) แต่ vendor × เดือน / location × เดือน มี series 10 ตัวกับเดือนเดียว
 * กลายเป็นตารางกว้าง 10 คอลัมน์ 1 แถว · เท่ากัน = แบบเดิม (cols เป็นแถว)
 */
function matrixAsTable(
  m: MatrixData,
  meta: Pick<DatasetMeta, "unit" | "dimension" | "series_dimension">,
  labels: WidgetLabels,
): TableData {
  const seriesAsRows = m.rows.length > m.cols.length;
  const rowNames = seriesAsRows ? m.rows : m.cols;
  const colNames = seriesAsRows ? m.cols : m.rows;
  const rowDim = seriesAsRows ? meta.series_dimension : meta.dimension;
  const colDim = seriesAsRows ? meta.dimension : meta.series_dimension;
  const valueAt = (ri: number, ci: number) =>
    (seriesAsRows ? m.values[ri]?.[ci] : m.values[ci]?.[ri]) ?? 0;
  return {
    columns: [
      { key: "label", label: labels.dimension(rowDim), type: "text" },
      ...colNames.map((name, ci) => ({
        key: `c${ci}`,
        label: labels.category(colDim, name),
        type: "number" as const,
        unit: meta.unit,
      })),
    ],
    rows: rowNames.map((name, ri) => ({
      label: labels.category(rowDim, name),
      ...Object.fromEntries(
        colNames.map((_, ci) => [`c${ci}`, valueAt(ri, ci)]),
      ),
    })),
  };
}

export function TableCard({ widget, moduleName, subTileFor }: WidgetCardProps) {
  "use no memo";
  const t = useTranslations("dashboardWidget");
  const labels = useWidgetLabels();
  const colRank = t("tableCol.rank");
  const { unit, dimension, series_dimension } = widget.meta;
  // ต้อง memo: categorical/ranked ถูกแปลงเป็นตารางใหม่ทุก render ถ้าไม่ตรึงไว้
  // `useReactTable` จะเห็น data/columns เป็นของใหม่ทุกรอบ แล้ว set state วนจนหน้าค้าง
  // (`labels` คงที่เพราะ use-intl memo translator ไว้ — เทสต์ที่ mock ต้องคืน t ตัวเดิม)
  const data = useMemo(
    () =>
      asTableData(
        widget.data,
        { unit, dimension, series_dimension },
        labels,
        colRank,
      ),
    [widget.data, unit, dimension, series_dimension, labels, colRank],
  );

  const columns = useMemo<ColumnDef<TableRow>[]>(
    () =>
      // คอลัมน์ id มีไว้ทำลิงก์ ไม่ใช่ข้อมูลที่คนอ่าน — ข้ามไม่วาดเป็นคอลัมน์
      (data?.columns ?? [])
        .filter((col) => col.type !== "id")
        .map((col) => ({
          id: col.key,
          accessorFn: (row: TableRow) => row[col.key],
          header: col.label,
          cell: ({ getValue, row }) => {
            const value = getValue();
            // รหัสสถานะ → ชื่อสถานะตาม locale (เหมือนแกนสถานะของกราฟ)
            const content =
              col.type === "status" && typeof value === "string"
                ? labels.category("status", value)
                : renderTableCell(value, col.type, col.unit);
            const href = col.link ? cellDocHref(row.original, col.link) : null;
            if (!col.link || !href) return content;
            const title = col.link.title
              ? row.original[col.link.title]
              : undefined;
            return (
              <Link
                to={href}
                title={typeof title === "string" && title ? title : undefined}
                onClick={(e) => e.stopPropagation()}
                className="text-primary font-medium hover:underline"
              >
                {content}
              </Link>
            );
          },
          meta: isNumericColumn(col.type)
            ? {
                headerClassName: "text-right",
                cellClassName: "text-right tabular-nums",
              }
            : undefined,
        })),
    [data?.columns, labels],
  );

  const rows = useMemo<TableRow[]>(() => [...(data?.rows ?? [])], [data?.rows]);

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  // แถวคลิกได้เฉพาะ dataset ที่รู้ปลายทาง และแถวที่มี id จริง — ไม่งั้น
  // `DataGridTable` จะทำให้ทุกแถวดูกดได้ (cursor + focus ring) ทั้งที่กดแล้วไม่ไปไหน
  const navigate = useNavigate();
  const idKey = idColumnKey(data);
  const canLink =
    idKey !== null && rows.some((r) => docHref(widget.dataset_id, r, idKey));
  const onRowClick = canLink
    ? (row: TableRow) => {
        const href = docHref(widget.dataset_id, row, idKey);
        if (href) navigate(href);
      }
    : undefined;

  return (
    <Card className="h-full min-h-0 gap-2 overflow-hidden py-4">
      <CardHeader className="px-4">
        <WidgetHeader
          widget={widget}
          moduleName={moduleName}
          subTileFor={subTileFor}
        />
      </CardHeader>
      <CardContent className="min-h-0 flex-1 px-4">
        {!data || columns.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-xs">
            {t("noData")}
          </p>
        ) : (
          <DataGrid
            table={table}
            recordCount={rows.length}
            onRowClick={onRowClick}
            tableLayout={{ dense: true, headerSticky: true, width: "auto" }}
            emptyMessage={
              <p className="text-muted-foreground py-6 text-center text-xs">
                {t("noData")}
              </p>
            }
          >
            {/* สูงตามการ์ด — ค่าคงที่ (max-h-72) สูงกว่าที่ว่างจริง แถวท้ายจึงโดนตัดและเลื่อนไม่ถึง */}
            <DataGridContainer border={false} className="max-h-full text-xs">
              <DataGridTable />
            </DataGridContainer>
          </DataGrid>
        )}
      </CardContent>
    </Card>
  );
}

type WidgetSkeletonVariant = "kpi" | "bar" | "pie";

export function WidgetSkeleton({
  variant = "kpi",
  className,
}: {
  readonly variant?: WidgetSkeletonVariant;
  readonly className?: string;
}) {
  return (
    <Card
      className={cn("h-full min-h-0 gap-2 overflow-hidden py-4", className)}
    >
      <CardHeader className="px-4">
        <div className="flex items-start gap-3">
          <Skeleton className="size-8 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-40" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 px-4">
        {variant === "kpi" && (
          <div className="space-y-2">
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-3 w-28" />
          </div>
        )}
        {variant === "bar" && (
          <div className="flex h-24 items-end gap-2">
            <Skeleton className="h-1/2 w-full" />
            <Skeleton className="h-4/5 w-full" />
            <Skeleton className="h-3/5 w-full" />
            <Skeleton className="h-full w-full" />
            <Skeleton className="h-2/5 w-full" />
          </div>
        )}
        {variant === "pie" && (
          <div className="flex items-center gap-4">
            <Skeleton className="size-20 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
              <Skeleton className="h-3 w-3/5" />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function WidgetSkeletonCards() {
  return (
    <>
      <WidgetSkeleton variant="kpi" className={gridClasses("kpi")} />
      <WidgetSkeleton variant="kpi" className={gridClasses("kpi")} />
      <WidgetSkeleton
        variant="pie"
        className={gridClasses("bar", { width: 6, height: 3 })}
      />
      <WidgetSkeleton
        variant="bar"
        className={gridClasses("bar", { width: 6, height: 3 })}
      />
      <WidgetSkeleton variant="kpi" className={gridClasses("kpi")} />
      <WidgetSkeleton variant="kpi" className={gridClasses("kpi")} />
    </>
  );
}

/** ความกว้างคอลัมน์ป้ายของกราฟแท่งแนวนอน */
const BAR_LABEL_WIDTH = 120;

/**
 * ป้ายแกน Y ของกราฟแท่งแบบบรรทัดเดียว — recharts ห่อป้ายยาวเป็นหลายบรรทัดซ้อนกัน
 * ชื่อ vendor ภาษาไทยยาว ๆ จึงทับแถวข้างเคียงจนอ่านไม่ได้ ตัดด้วย … แล้วให้ชื่อเต็ม
 * อยู่ใน <title> (เบราว์เซอร์โชว์เมื่อ hover)
 */
function SingleLineTick({
  x,
  y,
  payload,
  width,
}: {
  readonly x?: number;
  readonly y?: number;
  readonly payload?: { value: string };
  readonly width: number;
}) {
  const full = String(payload?.value ?? "");
  // ~6px ต่อตัวอักษรที่ 10px — ประมาณแบบเผื่อไว้ เพราะ SVG text ไม่มี ellipsis ให้
  const maxChars = Math.max(4, Math.floor((width - 8) / 6));
  const shown =
    full.length > maxChars ? `${full.slice(0, maxChars - 1)}…` : full;
  return (
    <text
      x={x}
      y={y}
      dy={3}
      textAnchor="end"
      fontSize={10}
      fill="var(--muted-foreground)"
    >
      <title>{full}</title>
      {shown}
    </text>
  );
}

/** ความกว้างแกน Y ของกราฟเส้นตามป้ายที่ยาวที่สุด (~6px ต่อตัวอักษรที่ 10px) */
function lineAxisWidth(values: readonly number[]): number {
  const longest = values.reduce(
    (n, v) => Math.max(n, v.toLocaleString().length),
    1,
  );
  return Math.min(72, Math.max(28, longest * 6 + 10));
}

/** ป้ายของงวดที่เทียบ — token แปล ("งวดที่แล้ว") · รหัสงวดแสดงตามจริง */
function comparePeriodLabel(
  raw: unknown,
  tRange: ReturnType<typeof useTranslations>,
): string {
  const v = typeof raw === "string" && raw ? raw : "@previous_period";
  const key = v.replace(/^@/, "");
  return v.startsWith("@") && tRange.has(key) ? tRange(key) : v;
}

/**
 * บรรทัดใต้ตัวเลข KPI — `prev` ของ backend มี 3 ความหมาย (`meta.delta_kind`, micro-data
 * `service/dashboard/delta.go`) คำบรรยายต้องตรงกับที่คำนวณจริง:
 *  - `aged` (การ์ดเอกสารค้าง): prev = จำนวนใน `value` ที่ค้างเกิน N วัน — เป็น **ส่วนหนึ่ง**
 *    ของตัวเลข ไม่ใช่ค่าก่อนหน้า เดิมเอามาลบกันแล้วเขียน "เทียบรอบก่อน" (ค้าง 10 เกิน 7 วัน 3
 *    กลายเป็น "+7 (233%)") — ตอนนี้บอกตรง ๆ "ค้างเกิน 7 วัน 3"
 *  - `previous_window`: เทียบช่วงก่อนหน้าที่ยาวเท่ากัน
 *  - `compare_period`: เทียบกับงวดที่เลือกใน compare_to
 *  - ไม่มี (backend รุ่นเก่า): ข้อความกลางเดิม
 */
function DeltaIndicator({
  value,
  prev,
  kind,
  params,
  display,
}: {
  readonly value: number;
  readonly prev: number;
  readonly kind?: string;
  readonly params?: WidgetParams | null;
  /** ทศนิยมชุดเดียวกับตัวเลขหลักของการ์ด — ผลต่างต้องปัดเท่ากัน */
  readonly display?: WidgetDisplay | null;
}) {
  const t = useTranslations("dashboardWidget");
  const tRange = useTranslations("dashboard.savedWidget.timeRange");

  if (kind === "aged") {
    // ไม่มีใบไหนค้างนาน = ไม่ต้องพูด (หลักเดียวกับ diff 0 ด้านล่าง)
    if (prev <= 0) return null;
    const days = Number(params?.aging_days) || 7;
    return (
      <p className="text-warning-ink mt-1 flex h-4 flex-wrap items-center gap-x-1 overflow-hidden text-xs whitespace-nowrap">
        <Clock className="size-3 shrink-0" aria-hidden="true" />
        <span>{t("deltaAged", { days, count: prev.toLocaleString() })}</span>
      </p>
    );
  }

  const diff = value - prev;
  const pct = prev === 0 ? null : Math.round((diff / Math.abs(prev)) * 100);

  // ตัวเลขที่ไม่ขยับไม่ต้องพูด: บรรทัด "Unchanged from previous period" ซ้ำ 3 ใน 4 การ์ด
  // ทำให้การ์ดที่ขยับจริงไม่เด่น บรรทัดนี้จึงขึ้นเฉพาะตอนมีการเปลี่ยนแปลง
  if (diff === 0) return null;

  const isUp = diff > 0;
  const Icon = isUp ? TrendingUp : TrendingDown;
  const tone = isUp ? "text-positive-ink" : "text-negative-ink";
  const sign = isUp ? "+" : "";
  let caption = t("deltaCompare");
  if (kind === "previous_window") caption = t("deltaPreviousWindow");
  else if (kind === "compare_period")
    caption = t("deltaVsPeriod", {
      period: comparePeriodLabel(params?.compare_to, tRange),
    });

  return (
    // บรรทัดเดียวเสมอ (h-4 + overflow-hidden): การ์ดสูงตายตัว ถ้าบรรทัดนี้ห่อเป็นสองบรรทัดบนการ์ดแคบ
    // ขอบล่างจะตัดมัน — คำบรรยายที่ไม่พอที่จึงตกไปบรรทัดสองแล้วถูกซ่อนทั้งคำ
    // ตัวเลขยังอยู่ครบ (ไม่ใช้ truncate: ตัดเหลือ "vs. pr…" อ่านไม่รู้เรื่อง)
    <p
      className={cn(
        "mt-1 flex h-4 flex-wrap items-center gap-x-1 overflow-hidden text-xs whitespace-nowrap",
        tone,
      )}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      <span className="tabular-nums">
        {sign}
        {applyDecimals(diff, display).toLocaleString()}
        {pct !== null && ` (${sign}${pct}%)`}
      </span>
      <span className="text-muted-foreground">{caption}</span>
    </p>
  );
}
