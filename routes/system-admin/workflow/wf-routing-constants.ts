import { WORKFLOW_TYPE, type ConditionField } from "@/types/workflows";

export const conditionFieldValues = [
  "total_amount",
  "department",
  "category",
  "net_book_value",
  "proceeds_amount",
  "cost_amount",
] as const satisfies readonly ConditionField[];

/**
 * field ที่เป็นยอดเงิน — ใช้ตัวดำเนินการเปรียบเทียบตัวเลข (รวม between) แทนการเลือกรายการ
 * ยอดของ Asset Disposal ต้องถูกส่งมาใน requestData ของเอกสารจริงด้วย ไม่งั้นเงื่อนไขเป็นเท็จเงียบ ๆ
 */
export const AMOUNT_CONDITION_FIELDS: ReadonlySet<string> = new Set([
  "total_amount",
  "net_book_value",
  "proceeds_amount",
  "cost_amount",
]);

export function isAmountConditionField(field: string | undefined): boolean {
  return !!field && AMOUNT_CONDITION_FIELDS.has(field);
}

export const operatorValues = [
  "eq",
  "gt",
  "lt",
  "gte",
  "lte",
  "between",
] as const;

export const conditionFieldKeys: Record<string, string> = {
  total_amount: "condTotalAmount",
  department: "condDepartment",
  category: "condCategory",
  net_book_value: "condNetBookValue",
  proceeds_amount: "condProceedsAmount",
  cost_amount: "condCostAmount",
};

/**
 * คีย์ i18n ของป้าย field ตามชนิด workflow — Asset Register ใช้ `total_amount` แต่เรียกว่าราคาทุน
 * @returns คีย์ i18n หรือ undefined ถ้าไม่รู้จัก field นี้ (workflow เก่าที่บันทึกค่าแปลก ๆ ไว้)
 */
export function conditionFieldLabelKey(
  workflowType: string | undefined,
  field: string,
): string | undefined {
  if (
    workflowType === WORKFLOW_TYPE.ASSET_REGISTER &&
    field === "total_amount"
  ) {
    return "condAcquisitionCost";
  }
  return conditionFieldKeys[field];
}

export const operatorKeys: Record<string, string> = {
  eq: "opEquals",
  gt: "opGreaterThan",
  lt: "opLessThan",
  gte: "opGreaterOrEqual",
  lte: "opLessOrEqual",
  between: "opBetween",
};
