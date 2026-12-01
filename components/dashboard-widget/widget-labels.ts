import { useMemo } from "react";
import { useTranslations } from "use-intl";
import { useBaseCurrencyCode } from "@/hooks/use-base-currency-code";

/**
 * ป้ายของการ์ด widget ที่ไม่ผูกกับชนิดกราฟ — หัวคอลัมน์ ชื่อแกน หน่วย ชื่อหมวด และทศนิยม
 * อยู่ที่เดียว ให้ dataset เดียวกันอ่านเหมือนกันไม่ว่าจะสลับเป็นวงกลม แท่ง เส้น หรือตาราง
 *
 * ความหมายของแกนมาจาก backend (`meta.dimension` / `series_dimension` — token ชุดปิดใน
 * micro-data `service/dashboard/dimension.go`) เดิมไม่มีข้อมูลนี้ ตารางทุกใบจึงได้หัวกลาง
 * "รายการ | ค่า (items)" ไม่มี token (backend รุ่นเก่า / token ใหม่ที่ยังไม่มีคำแปล)
 * = พฤติกรรมเดิม
 */

/**
 * หน่วยเงินของ backend — เป็น token ไม่ใช่สัญลักษณ์: ยอดทุกตัวเป็น **สกุลหลักของ BU**
 * (micro-data `UnitCurrency`) จะเป็นสกุลไหนอยู่ที่ BU จึงพิมพ์รหัสสกุลของ BU เอง ห้ามล็อก ฿
 * `"฿"` = backend รุ่นก่อนเปลี่ยนเป็น token — รับไว้ให้ deploy หน้าบ้านก่อนได้
 */
export const CURRENCY_UNIT = "currency";
const LEGACY_CURRENCY_UNIT = "฿";

export function isCurrencyUnit(unit: string | undefined): boolean {
  return unit === CURRENCY_UNIT || unit === LEGACY_CURRENCY_UNIT;
}

/**
 * หน่วยสัดส่วน 0–100 ของ backend (micro-data `UnitPercent`) เช่น ส่งของตรงเวลา —
 * เกจของหน่วยนี้เต็มที่ 100 เสมอ และค่าที่ไม่มีฐานให้คิดมาเป็น `null` ไม่ใช่ 0
 */
export const PERCENT_UNIT = "percent";

export function isPercentUnit(unit: string | undefined): boolean {
  return unit === PERCENT_UNIT;
}

/**
 * token ที่มีคำแปลใน `dashboardWidget.dimension.*` — status / priority เป็นรหัส enum ที่ต้องแปล
 * (ดู `category`) ที่เหลือเป็นชื่อจริง (ผู้ขาย / คลัง / สินค้า) แสดงตามที่เก็บ
 */
const KNOWN_DIMENSIONS: ReadonlySet<string> = new Set([
  "status",
  "priority",
  "vendor",
  "department",
  "location",
  "product",
  "product_category",
  "item_group",
  "unit",
  "business_type",
  "reason",
  "tax_rate",
  "currency",
  "cuisine",
  "recipe_category",
  "recipe",
  "equipment_category",
  "document",
  "document_type",
  "period",
  "day",
  "month",
  "date",
]);

/** หน่วยของ backend → คีย์ i18n */
const UNIT_KEYS: Readonly<Record<string, string>> = {
  items: "items",
  [CURRENCY_UNIT]: "amount",
  [LEGACY_CURRENCY_UNIT]: "amount",
  days: "days",
  transactions: "transactions",
  qty: "qty",
  rate: "rate",
  [PERCENT_UNIT]: "percent",
};

/** หน่วยที่มีคำต่อท้ายตัวเลข (เงินต่อรหัสสกุลของ BU — ดู unitSuffix · ปริมาณ/อัตราไม่ต่อ) */
const SUFFIX_UNITS: ReadonlySet<string> = new Set([
  "items",
  "days",
  "transactions",
  PERCENT_UNIT,
]);

/**
 * ทศนิยมสูงสุดเริ่มต้นตามหน่วย — นับเป็นจำนวนเต็ม · เงินตามเดิม (0) · วันรออนุมัติ 1 ตำแหน่ง
 * (เดิมโชว์ 28.148) · อัตราแลกเปลี่ยน 4 ตำแหน่ง (สกุลอย่าง JPY ต่ำกว่า 1)
 */
const UNIT_DECIMALS: Readonly<Record<string, number>> = {
  items: 0,
  transactions: 0,
  [CURRENCY_UNIT]: 0,
  [LEGACY_CURRENCY_UNIT]: 0,
  days: 1,
  qty: 2,
  rate: 4,
  [PERCENT_UNIT]: 1,
};

/** `in_progress` → `In Progress` — ใช้เมื่อไม่รู้ว่าแกนคืออะไร (พฤติกรรมเดิมของวงกลม/ตาราง) */
export function humanizeLabel(label: string): string {
  return label.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * ตัวเลขตามหน่วย — `decimals` (ค่าที่ผู้ใช้ตั้งใน widget) ชนะและคงศูนย์ท้าย (2 ตำแหน่ง =
 * "31.00") ไม่ตั้ง = ทศนิยมเริ่มต้นของหน่วย · หน่วยที่ไม่รู้จัก = `toLocaleString()` เดิม
 *
 * @param value - ค่าดิบ
 * @param unit - `meta.unit`
 * @param decimals - `display.decimals`
 */
export function formatMetric(
  value: number,
  unit?: string,
  decimals?: number,
): string {
  const fixed =
    decimals === undefined ? undefined : Math.min(Math.max(decimals, 0), 4);
  const max = fixed ?? UNIT_DECIMALS[unit ?? ""];
  if (max === undefined) return value.toLocaleString();
  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits: fixed ?? 0,
    maximumFractionDigits: max,
  }).format(value);
}

interface Translator {
  (key: string, values?: Record<string, string | number>): string;
  has(key: string): boolean;
}

export interface WidgetLabels {
  /** ชื่อแกน/หัวคอลัมน์ของมิติ — ไม่มี token = หัวกลางเดิม ("รายการ") */
  dimension(token: string | undefined): string;
  /** หัวคอลัมน์ค่า — "จำนวน", "ยอดเงิน (THB)" · หน่วยที่ไม่รู้จัก = "ค่า (<หน่วย>)" เดิม */
  valueHeader(unit: string | undefined): string;
  /** ชื่อหมวดบนแกน/ในตาราง — สถานะ/ความสำคัญแปล · ชื่อจริงคงเดิม · ไม่รู้มิติ = humanize */
  category(dimension: string | undefined, raw: string): string;
  /** ตัวเลข + หน่วย — "1,200 THB" · "13 รายการ" · "28.1 วัน" */
  withUnit(value: number, unit: string | undefined, decimals?: number): string;
  /** คำต่อท้ายตัวเลขบน KPI/เกจ — เงิน = รหัสสกุลหลักของ BU · "" เมื่อไม่ต่อ (ปริมาณ อัตรา) */
  unitSuffix(unit: string | undefined): string;
}

/**
 * ตัวสร้างแบบไม่ผูก React — แยกไว้ให้เทสต์ป้อน translator เองได้
 *
 * @param t - translator ของ `dashboardWidget`
 * @param tStatus - translator ของ `status`
 * @param currencyCode - รหัสสกุลหลักของ BU (เช่น "THB") — ว่าง = ไม่ต่อหน่วยเงิน
 */
export function makeWidgetLabels(
  t: Translator,
  tStatus: Translator,
  currencyCode = "",
): WidgetLabels {
  const unitSuffix = (unit: string | undefined): string => {
    if (isCurrencyUnit(unit)) return currencyCode;
    if (!unit || !SUFFIX_UNITS.has(unit)) {
      // หน่วยที่ไม่รู้จักแสดงดิบเหมือนเดิม — ดีกว่าหายไปเฉย ๆ
      return unit && !UNIT_KEYS[unit] ? unit : "";
    }
    return t(`unitSuffix.${unit}`);
  };
  return {
    dimension: (token) =>
      token && KNOWN_DIMENSIONS.has(token)
        ? t(`dimension.${token}`)
        : t("tableCol.label"),
    valueHeader: (unit) => {
      const key = unit ? UNIT_KEYS[unit] : undefined;
      if (key === "amount")
        return currencyCode
          ? t("unitHeader.amount", { currency: currencyCode })
          : t("unitHeader.amountPlain");
      if (key) return t(`unitHeader.${key}`);
      return unit ? `${t("tableCol.value")} (${unit})` : t("tableCol.value");
    },
    category: (dimension, raw) => {
      if (raw === "unknown") return t("unknown");
      // PO ที่ไม่ได้มาจาก PR — ไม่มีแผนกให้หา (micro-data purchasing-by-department)
      if (raw === "no_pr") return t("noPr");
      if (dimension === "status")
        return tStatus.has(raw) ? tStatus(raw) : humanizeLabel(raw);
      if (dimension === "priority")
        return t.has(`priority.${raw}`)
          ? t(`priority.${raw}`)
          : humanizeLabel(raw);
      if (dimension && KNOWN_DIMENSIONS.has(dimension)) return raw;
      return humanizeLabel(raw);
    },
    withUnit: (value, unit, decimals) => {
      const n = formatMetric(value, unit, decimals);
      const suffix = unitSuffix(unit);
      return suffix ? `${n} ${suffix}` : n;
    },
    unitSuffix,
  };
}

/** ป้ายของการ์ดตาม locale ปัจจุบัน — identity คงที่ตราบที่ translator ไม่เปลี่ยน (use-intl memo ไว้) */
export function useWidgetLabels(): WidgetLabels {
  const t = useTranslations("dashboardWidget");
  const tStatus = useTranslations("status");
  const currencyCode = useBaseCurrencyCode();
  return useMemo(
    () =>
      makeWidgetLabels(t as Translator, tStatus as Translator, currencyCode),
    [t, tStatus, currencyCode],
  );
}
