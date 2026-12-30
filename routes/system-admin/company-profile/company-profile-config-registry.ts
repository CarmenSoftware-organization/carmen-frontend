import {
  DOC_AUDIT_SHOW_KEY,
  DOC_REVISION_SHOW_KEY,
} from "@/lib/doc-audit-visibility";
import { printFormConfigKey } from "@/lib/print-form-config";
import type { PrintDocumentType } from "@/lib/print-document";
import type { BusinessUnitConfigItem } from "@/types/business-unit";
import {
  BU_DEFAULT_SERVICE_RATE,
  BU_DEFAULT_SERVICE_RATE_KEY,
  BU_DEFAULT_VAT_RATE,
  BU_DEFAULT_VAT_RATE_KEY,
} from "@/lib/bu-price-rates";
import { QTY_MAX_DECIMALS } from "@/components/ui/input/qty-decimals";
import {
  UNIT_DEFAULT_DECIMAL_PLACE,
  UNIT_DEFAULT_DECIMAL_PLACE_KEY,
} from "@/lib/unit-default-decimal";

export interface ConfigOption {
  value: string;
  labelKey: string;
  visibleWhenCalcMethod?: string | readonly string[];
}

/**
 * รายการ config ที่ frontend "seed" — แสดงเสมอแม้ backend ยังไม่มีค่า
 * (default = defaultValue) พอ user เปิดแล้ว save ค่าจะถูกเขียนลง backend
 */
export interface SeededConfigItem {
  key: string;
  datatype: string;
  defaultValue: string;
  label: string;
  labelKey: string;
  /** i18n key ของคำอธิบายสั้นใต้ป้าย (ไม่มี = ไม่โชว์) */
  descKey?: string;
  /** รหัสเอกสารที่โชว์เป็นป้ายหน้าแถว (เช่น "PR") — ไม่มี = ใช้ชื่อ section */
  code?: string;
  options?: ConfigOption[];
  /**
   * สำหรับ enum ที่ options มาจาก report-template API (ไม่ใช่ static `options`)
   * ค่าคือ `report_group` ที่ใช้กรอง เช่น "PR" — ใช้พร้อม `options` ไม่ได้
   */
  optionsGroup?: string;
  /** สำหรับ datatype "number": ขอบเขตค่าที่รับได้ (รวมปลาย) — ตรวจใน form schema */
  min?: number;
  max?: number;
  /** สำหรับ datatype "number": รับเฉพาะจำนวนเต็ม (เช่น จำนวนตำแหน่งทศนิยม) — ตรวจใน form schema */
  integer?: boolean;
  /** สำหรับ datatype "number": หน่วยท้ายค่า เช่น "%" (ไม่แปล) */
  suffix?: string;
  /**
   * สำหรับ enum ที่ค่าตั้งต้น "" คือ "ยังไม่ตั้งค่า" (backend ปฏิเสธจนกว่าจะเลือก) —
   * i18n key ของป้าย option ว่างที่หน้าจอเติมไว้หัวรายการ
   */
  emptyLabelKey?: string;
}

export interface ConfigSection {
  id: string;
  titleKey: string;
  descKey: string;
  items: SeededConfigItem[];
}

/**
 * หมวดที่หน้า Default Setting ไม่แสดง — ค่าในหมวดนี้ตั้งที่หน้า Company Profile (หมวด Number Formats)
 * key แปลของหมวดนี้ (`titleKey` / `labelKey` / `descKey`) จึงอยู่ใต้ namespace `companyProfile`
 * ไม่ใช่ `defaultSetting` เหมือนหมวดอื่น
 */
export const UNIT_CONFIG_SECTION_ID = "unit";

export const CONFIG_SECTIONS: readonly ConfigSection[] = [
  {
    id: "pr",
    titleKey: "sections.pr",
    descKey: "sections.prDesc",
    items: [
      {
        key: "pr.allow-duplicate.product",
        datatype: "boolean",
        defaultValue: "false",
        label: "Allow selecting duplicate products",
        labelKey: "config.prAllowDuplicateProduct",
        descKey: "config.prAllowDuplicateProductDesc",
      },
    ],
  },
  {
    id: "si",
    titleKey: "sections.si",
    descKey: "sections.siDesc",
    items: [
      {
        key: "si.cost-from",
        datatype: "enum",
        defaultValue: "last_cost",
        label: "Default price for added items",
        labelKey: "config.siCostFrom",
        descKey: "config.siCostFromDesc",
        options: [
          {
            value: "average",
            labelKey: "config.siCostFromOptions.average",
            visibleWhenCalcMethod: ["average", "average_per_location"],
          },
          {
            value: "last_receiving",
            labelKey: "config.siCostFromOptions.lastReceiving",
          },
          {
            value: "last_cost",
            labelKey: "config.siCostFromOptions.lastCost",
          },
        ],
      },
    ],
  },
  {
    id: "po",
    titleKey: "sections.po",
    descKey: "sections.poDesc",
    items: [
      {
        key: "po.group-by-pr-comment",
        datatype: "boolean",
        defaultValue: "false",
        label: "Group by PR comment",
        labelKey: "config.poGroupByPrComment",
        descKey: "config.poGroupByPrCommentDesc",
      },
    ],
  },
  {
    id: "dimension",
    titleKey: "sections.dimension",
    descKey: "sections.dimensionDesc",
    items: [
      {
        key: "dimension.start-from",
        datatype: "enum",
        defaultValue: "none",
        label: "Show line dimensions from",
        labelKey: "config.dimensionStartFrom",
        descKey: "config.dimensionStartFromDesc",
        options: [
          { value: "none", labelKey: "config.dimensionStartFromOptions.none" },
          { value: "pr", labelKey: "config.dimensionStartFromOptions.pr" },
          { value: "po", labelKey: "config.dimensionStartFromOptions.po" },
          { value: "grn", labelKey: "config.dimensionStartFromOptions.grn" },
        ],
      },
      {
        key: "dimension.sr.enabled",
        datatype: "boolean",
        defaultValue: "false",
        label: "Line dimensions on Store Requisition",
        labelKey: "config.dimensionSrEnabled",
        descKey: "config.dimensionSrEnabledDesc",
      },
      {
        key: "dimension.ia.enabled",
        datatype: "boolean",
        defaultValue: "false",
        label: "Line dimensions on Inventory Adjustment",
        labelKey: "config.dimensionIaEnabled",
        descKey: "config.dimensionIaEnabledDesc",
      },
    ],
  },
  {
    id: "printForm",
    titleKey: "sections.printForm",
    descKey: "sections.printFormDesc",
    items: (
      [
        ["PR", "PR - Purchase Request", "config.printFormPr"],
        ["PO", "PO - Purchase Order", "config.printFormPo"],
        ["GRN", "GRN - Good Received Note", "config.printFormGrn"],
        ["SR", "SR - Store Requisition", "config.printFormSr"],
        ["CN", "CN - Credit Note", "config.printFormCn"],
        ["SI", "SI - Stock In", "config.printFormSi"],
        ["SO", "SO - Stock Out", "config.printFormSo"],
        ["IA", "IA - Inventory Adjustment", "config.printFormIa"],
        ["PC", "PC - Physical Count", "config.printFormPc"],
        ["SC", "SC - Spot Check", "config.printFormSc"],
        ["RFP", "RFP - Request For Pricing", "config.printFormRfp"],
        ["EOP", "EOP - End Of Period", "config.printFormEop"],
        // ปุ่ม Print หน้าสูตร — ตัวเลือกคือ template กลุ่ม Recipe ใน platform เหมือนแถวอื่น
        // (เดิมเป็น dropdown แนวกระดาษ/เนื้อหาของตัวเอง — เลิกแล้ว ทำเป็น template แยกแทน)
        ["RECIPE", "Recipe - Recipe Card", "config.printFormRecipe"],
        ["ASSET_REGISTER", "Asset Register", "config.printFormAssetRegister"],
        ["ASSET_DISPOSAL", "Asset Disposal", "config.printFormAssetDisposal"],
        ["ASSET_GROUP", "Asset Group Summary", "config.printFormAssetGroup"],
      ] as [PrintDocumentType, string, string][]
    ).map(([type, label, labelKey]) => ({
      key: printFormConfigKey(type),
      datatype: "enum",
      defaultValue: "",
      label,
      labelKey,
      code: type,
      optionsGroup: type,
    })),
  },
  {
    // ค่าตั้งต้นทั่วไปของ BU (หน้า Default Setting แสดงการ์ดนี้บนสุด — ลำดับใน array ไม่มีผล)
    // VAT/ค่าบริการ: หน้า Costing ของสูตรใช้บวกจากราคา net เป็น gross (lib/bu-price-rates.ts)
    // (VAT ของเอกสารจัดซื้อยังมาจาก Tax Profile ที่ผูกกับสินค้า/หมวด)
    id: "general",
    titleKey: "sections.general",
    descKey: "sections.generalDesc",
    items: [
      {
        key: BU_DEFAULT_VAT_RATE_KEY,
        datatype: "number",
        defaultValue: String(BU_DEFAULT_VAT_RATE),
        label: "Default VAT (%)",
        labelKey: "config.generalDefaultVatRate",
        descKey: "config.generalDefaultVatRateDesc",
        min: 0,
        max: 100,
        suffix: "%",
      },
      {
        key: BU_DEFAULT_SERVICE_RATE_KEY,
        datatype: "number",
        defaultValue: String(BU_DEFAULT_SERVICE_RATE),
        label: "Default service charge (%)",
        labelKey: "config.generalDefaultServiceRate",
        min: 0,
        max: 100,
        suffix: "%",
      },
      {
        // ตาราง audit ในการ์ดหัวเอกสาร (components/share/doc-audit-line.tsx)
        key: DOC_AUDIT_SHOW_KEY,
        datatype: "boolean",
        defaultValue: "true",
        label: "Show created/updated by on documents",
        labelKey: "config.generalShowDocAudit",
      },
      {
        key: DOC_REVISION_SHOW_KEY,
        datatype: "boolean",
        defaultValue: "true",
        label: "Show revision number (rev.) on documents",
        labelKey: "config.generalShowDocRevision",
      },
    ],
  },
  {
    id: "ap",
    titleKey: "sections.ap",
    descKey: "sections.apDesc",
    items: [
      {
        key: "ap.invoice.allow-creator-approve",
        datatype: "boolean",
        defaultValue: "false",
        label: "Allow the creator to approve their own AP invoice",
        labelKey: "config.apInvoiceAllowCreatorApprove",
      },
      {
        key: "ap.payment.allow-creator-approve",
        datatype: "boolean",
        defaultValue: "false",
        label: "Allow the creator to approve their own AP payment",
        labelKey: "config.apPaymentAllowCreatorApprove",
      },
    ],
  },
  {
    id: "ar",
    titleKey: "sections.ar",
    descKey: "sections.arDesc",
    items: [
      {
        key: "ar.invoice.allow-creator-approve",
        datatype: "boolean",
        defaultValue: "false",
        label: "Allow the creator to approve their own AR invoice",
        labelKey: "config.arInvoiceAllowCreatorApprove",
      },
      {
        key: "ar.receipt.allow-creator-approve",
        datatype: "boolean",
        defaultValue: "false",
        label: "Allow the creator to approve their own AR receipt",
        labelKey: "config.arReceiptAllowCreatorApprove",
      },
    ],
  },
  {
    id: "gl",
    titleKey: "sections.gl",
    descKey: "sections.glDesc",
    items: [
      {
        key: "gl.jv.allow-creator-approve",
        datatype: "boolean",
        defaultValue: "false",
        label: "Allow the creator to approve their own journal voucher",
        labelKey: "config.glJvAllowCreatorApprove",
      },
    ],
  },
  {
    id: "asset",
    titleKey: "sections.asset",
    descKey: "sections.assetDesc",
    items: [
      {
        // Auto = ออกเลขตาม running code ASSET-REGISTER · Manual = ผู้ใช้พิมพ์รหัสเอง (ลูกค้าที่ย้ายจาก Carmen4 ใช้เลขเดิมต่อ)
        key: "asset.register-number-format",
        datatype: "enum",
        defaultValue: "auto",
        label: "Asset register number format",
        labelKey: "config.assetRegisterNumberFormat",
        descKey: "config.assetRegisterNumberFormatDesc",
        options: [
          {
            value: "auto",
            labelKey: "config.assetRegisterNumberFormatOptions.auto",
          },
          {
            value: "manual",
            labelKey: "config.assetRegisterNumberFormatOptions.manual",
          },
        ],
      },
      {
        key: "asset.register.allow-creator-approve",
        datatype: "boolean",
        defaultValue: "false",
        label: "Allow the creator to approve their own asset register",
        labelKey: "config.assetRegisterAllowCreatorApprove",
      },
      {
        key: "asset.disposal.allow-creator-approve",
        datatype: "boolean",
        defaultValue: "false",
        label: "Allow the creator to approve their own asset disposal",
        labelKey: "config.assetDisposalAllowCreatorApprove",
      },
      {
        // ว่าง = ยังไม่ตั้งค่า → backend ตอบ ASSET_PRE_REGISTER_NOT_CONFIGURED ตอน Import
        key: "asset.pre_register.source",
        datatype: "enum",
        defaultValue: "",
        label: "Asset pre-register source",
        labelKey: "config.assetPreRegisterSource",
        descKey: "config.assetPreRegisterSourceDesc",
        emptyLabelKey: "config.assetPreRegisterNotSet",
        options: [
          {
            value: "ap_invoice",
            labelKey: "config.assetPreRegisterSourceOptions.ap_invoice",
          },
          {
            value: "grn",
            labelKey: "config.assetPreRegisterSourceOptions.grn",
          },
        ],
      },
      {
        // backend ยังไม่อ่านค่านี้ตอน Import (ไว้ใช้ตอนออกรหัสสินทรัพย์)
        key: "asset.pre_register.code_format",
        datatype: "enum",
        defaultValue: "CAT_DEPT",
        label: "Asset code format",
        labelKey: "config.assetPreRegisterCodeFormat",
        descKey: "config.assetPreRegisterCodeFormatDesc",
        options: [
          {
            value: "CAT_DEPT",
            labelKey: "config.assetPreRegisterCodeFormatOptions.CAT_DEPT",
          },
          {
            value: "CAT_ONLY",
            labelKey: "config.assetPreRegisterCodeFormatOptions.CAT_ONLY",
          },
        ],
      },
      {
        // string[] ของ id บัญชี เก็บเป็นสตริง JSON array — ว่าง = ยังไม่เลือก
        key: "asset.pre_register.asset_accounts",
        datatype: "account-list",
        defaultValue: "",
        label: "Asset pre-register asset accounts",
        labelKey: "config.assetPreRegisterAccounts",
        descKey: "config.assetPreRegisterAccountsDesc",
      },
    ],
  },
  {
    // ทศนิยมตั้งต้นของหน่วยนับใหม่ — อ่านที่ฟอร์มสร้างหน่วย (lib/unit-default-decimal.ts)
    // เรนเดอร์ที่หน้า Company Profile ดู UNIT_CONFIG_SECTION_ID
    id: UNIT_CONFIG_SECTION_ID,
    titleKey: "sections.numberFormats",
    descKey: "sections.numberFormatsDesc",
    items: [
      {
        key: UNIT_DEFAULT_DECIMAL_PLACE_KEY,
        datatype: "number",
        defaultValue: String(UNIT_DEFAULT_DECIMAL_PLACE),
        label: "Default unit decimal places",
        labelKey: "fields.unitDefaultDecimalPlace",
        descKey: "fields.unitDefaultDecimalPlaceDesc",
        min: 0,
        max: QTY_MAX_DECIMALS,
        integer: true,
      },
    ],
  },
];

export const SEEDED_ITEMS: readonly SeededConfigItem[] =
  CONFIG_SECTIONS.flatMap((s) => s.items);

export const SEEDED_KEYS: ReadonlySet<string> = new Set(
  SEEDED_ITEMS.map((i) => i.key),
);

export interface ConfigSectionEntry {
  item: BusinessUnitConfigItem;
  index: number;
  labelKey: string;
  descKey?: string;
  code?: string;
  options?: ConfigOption[];
  optionsGroup?: string;
  suffix?: string;
  emptyLabelKey?: string;
}

export interface ConfigOtherEntry {
  item: BusinessUnitConfigItem;
  index: number;
}

export interface ConfigRenderSection {
  id: string;
  titleKey: string;
  descKey: string;
  entries: ConfigSectionEntry[];
}

export interface ConfigRenderGroups {
  sections: ConfigRenderSection[];
  other: ConfigOtherEntry[];
}

/**
 * จัดกลุ่ม merged config items เพื่อ render
 *
 * คำนวณ absolute index ก่อน partition เพราะ RHF ผูกด้วย `config.${index}.value`
 * ที่ต้องอ้าง index ใน merged array (ไม่ใช่ index หลัง filter)
 *
 * @param items - merged config array (จาก mergeSeededConfig)
 * @returns กลุ่ม section (registry) + other (backend-only)
 */
export function groupConfigForRender(
  items: readonly BusinessUnitConfigItem[],
): ConfigRenderGroups {
  const indexed = items.map((item, index) => ({ item, index }));

  const sections: ConfigRenderSection[] = CONFIG_SECTIONS.map((section) => {
    const entries: ConfigSectionEntry[] = [];
    for (const seeded of section.items) {
      const found = indexed.find((e) => e.item.key === seeded.key);
      if (found) {
        entries.push({
          ...found,
          labelKey: seeded.labelKey,
          descKey: seeded.descKey,
          code: seeded.code,
          options: seeded.options,
          optionsGroup: seeded.optionsGroup,
          suffix: seeded.suffix,
          emptyLabelKey: seeded.emptyLabelKey,
        });
      }
    }
    return {
      id: section.id,
      titleKey: section.titleKey,
      descKey: section.descKey,
      entries,
    };
  }).filter((s) => s.entries.length > 0);

  const other: ConfigOtherEntry[] = indexed.filter(
    (e) => !SEEDED_KEYS.has(e.item.key),
  );

  return { sections, other };
}

/**
 * คืน options ที่ควรแสดงใน dropdown — ตัด option ที่มี visibleWhenCalcMethod
 * ไม่ตรงกับ calculationMethod ยกเว้น option ที่ value === currentValue
 * (คงค่าที่ backend เก็บไว้ ไม่ทำข้อมูลหาย) — visibleWhenCalcMethod รับได้ทั้ง
 * string เดี่ยว (ต้องตรงเป๊ะ) หรือ array (แสดงเมื่อ calculationMethod ตรงตัวใดตัวหนึ่ง)
 * ไม่มี visibleWhenCalcMethod เลย = แสดงเสมอ (ไม่มีเงื่อนไข)
 *
 * @param options - จาก registry (ConfigOption[])
 * @param calculationMethod - BU.calculation_method (อาจเป็น null)
 * @param currentValue - ค่าปัจจุบันของ config item
 */
export function resolveConfigOptions(
  options: readonly ConfigOption[],
  calculationMethod: string | null | undefined,
  currentValue: string,
): ConfigOption[] {
  return options.filter((o) => {
    if (!o.visibleWhenCalcMethod) return true;
    if (o.value === currentValue) return true;
    if (Array.isArray(o.visibleWhenCalcMethod)) {
      return (
        calculationMethod != null &&
        o.visibleWhenCalcMethod.includes(calculationMethod)
      );
    }
    return o.visibleWhenCalcMethod === calculationMethod;
  });
}
