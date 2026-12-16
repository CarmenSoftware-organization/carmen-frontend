/**
 * pageKey ของ saved list views — เป็น identity ถาวรต่อหน้า
 * ห้ามผูกกับ route path / i18n namespace (rename ได้โดย view ผู้ใช้ไม่หาย)
 * ห้ามเปลี่ยนค่าที่ ship แล้ว — จะทำให้ view ที่บันทึกไว้หายทั้งลูกค้า
 */
export const LIST_PAGE_KEYS = {
  // accounting
  AP_INVOICE: "ap_invoice",
  AP_DEPOSIT: "ap_deposit",
  AP_DEBIT_NOTE: "ap_debit_note",
  AP_CREDIT_NOTE: "ap_credit_note",
  AR_ADVANCE_DEPOSIT: "ar_advance_deposit",
  CHEQUE_RECONCILIATION: "cheque_reconciliation",
  OUTPUT_TAX: "output_tax",
  AP_PAYMENT: "ap_payment",
  AP_PAYMENT_APPROVALS: "ap_payment_approvals",
  AR_INVOICE: "ar_invoice",
  AR_RECEIPT: "ar_receipt",
  ASSET_REGISTER: "asset_register",
  ASSET_DISPOSAL: "asset_disposal",
  GL_FINANCIAL_REPORTS: "gl_financial_reports",
  AR_PROFILE: "ar_profile",
  AR_CONTRACT: "ar_contract",
  AR_FOLIO: "ar_folio",
  JOURNAL_VOUCHER: "journal_voucher",
  JV_PREFIX: "jv_prefix",
  JV_TEMPLATE: "jv_template",
  JV_TEMPLATE_RECURRING: "jv_template_recurring",
  JV_TEMPLATE_ALLOCATION: "jv_template_allocation",
  GL_BUDGET: "gl_budget",
  // config
  ADJUSTMENT_TYPE: "adjustment_type",
  BUSINESS_TYPE: "business_type",
  CERTIFICATION: "certification",
  CREDIT_NOTE_REASON: "credit_note_reason",
  CHART_OF_ACCOUNT: "chart_of_account",
  CHART_OF_ACCOUNT_MAPPING: "chart_of_account_mapping",
  COST_CENTER: "cost_center",
  COST_CENTER_GROUP: "cost_center_group",
  CREDIT_TERM: "credit_term",
  CURRENCY: "currency",
  DELIVERY_POINT: "delivery_point",
  DEPARTMENT: "department",
  DIMENSION: "dimension",
  ECO: "eco",
  EXCHANGE_RATE: "exchange_rate",
  EXTRA_COST: "extra_cost",
  LOCATION: "location",
  SHELF: "shelf",
  TAX_PROFILE: "tax_profile",
  PAYMENT_TYPE: "payment_type",
  WHT_FORM: "wht_form",
  WHT_SERVICE_TYPE: "wht_service_type",
  UNIT: "unit",
  // inventory-management
  INVENTORY_ADJUSTMENT: "inventory_adjustment",
  PHYSICAL_COUNT: "physical_count",
  SPOT_CHECK: "spot_check",
  INVENTORY_TRANSACTION: "inventory_transaction",
  // operation-plan
  RECIPE: "recipe",
  RECIPE_CATEGORY: "recipe_category",
  CUISINE: "cuisine",
  EQUIPMENT: "equipment",
  EQUIPMENT_CATEGORY: "equipment_category",
  RECIPE_EQUIPMENT_CATEGORY: "recipe_equipment_category",
  // procurement
  PURCHASE_REQUEST: "pr",
  PURCHASE_ORDER: "po",
  GOODS_RECEIVE_NOTE: "grn",
  CREDIT_NOTE: "cn",
  PURCHASE_REQUEST_TEMPLATE: "prt",
  APPROVAL: "approval",
  // product-management
  PRODUCT: "product",
  // report
  REPORT_LIST: "report_list",
  REPORT_HISTORY: "report_history",
  // store-operation
  STORE_REQUISITION: "sr",
  // system-admin
  USER: "user",
  ROLE: "role",
  WORKFLOW: "workflow",
  DOCUMENT: "document",
  PERIOD: "period",
  RUNNING_CODE: "running_code",
  NOTIFICATION_TEMPLATE: "notification_template",
  ACTIVITY_LOG: "activity_log",
  USER_ACTIVITY: "user_activity",
  // vendor-management
  VENDOR: "vendor",
  PRICE_LIST: "price_list",
  PRICE_LIST_TEMPLATE: "price_list_template",
  REQUEST_PRICE_LIST: "rfp",
} as const;

export type ListPageKey = (typeof LIST_PAGE_KEYS)[keyof typeof LIST_PAGE_KEYS];
