import type { ReviewTransactionKey } from "@/types/period-end";

/**
 * แปลงค่า (เช่น id) ให้เป็น URL path segment ที่ปลอดภัย ก่อน interpolate ลงใน endpoint
 *
 * ป้องกัน path-injection / traversal เมื่อค่ามาจาก input ที่ผู้ใช้ควบคุมได้:
 * - throw เมื่อค่าว่าง, มี delimiter ของ path/query/fragment (`/ ? # \`),
 *   มี `..` (encodeURIComponent ไม่ encode จุด จึงต้องบล็อกเอง),
 *   หรือมี encoded form ของอักขระเหล่านั้น (`%2f`, `%5c`, `%2e`)
 * - encodeURIComponent ค่าที่เหลือเพื่อ neutralize อักขระพิเศษอื่นๆ
 *
 * @param value - ค่าดิบที่จะใส่ลงใน path
 * @returns segment ที่ encode แล้ว
 * @throws {Error} เมื่อค่าไม่ปลอดภัยต่อการใช้เป็น path segment
 */
const toSafePathSegment = (value: string): string => {
  const normalized = value.trim();
  if (
    !normalized ||
    /[/?#\\]/.test(normalized) ||
    normalized.includes("..") ||
    /%2f|%5c|%2e/i.test(normalized)
  ) {
    throw new Error("Invalid path parameter");
  }
  return encodeURIComponent(normalized);
};

/** `?at_date=…` เมื่อมีวันที่ของเอกสาร — ไม่มีก็ไม่ต่อท้ายอะไร (endpoint ทำงานแบบเดิม) */
const atDateQuery = (atDate?: string) =>
  atDate ? `?at_date=${encodeURIComponent(atDate)}` : "";

export const API_ENDPOINTS = {
  PAYMENT_TYPES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/payment-types`,
  WHT_FORMS: (buCode: string) => `/api/proxy/api/config/${buCode}/wht-forms`,
  WHT_SERVICE_TYPES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/wht-service-types`,
  ASK_AI_PROVIDERS: (buCode: string) =>
    `/api/proxy/api/${buCode}/ask-ai/providers`,
  ASK_AI_CONFIG: (buCode: string) => `/api/proxy/api/config/${buCode}/ask-ai`,
  ACCOUNT_MAPPING: (buCode: string) =>
    `/api/proxy/api/${buCode}/account-mapping`,
  ACTIVITY_LOGS: (buCode: string) => `/api/proxy/api/${buCode}/activity-logs`,
  ACTIVITY_LOGS_BY_RECORD: (buCode: string, entityId: string) =>
    `/api/proxy/api/${buCode}/activity-logs/record/${entityId}`,
  ACTIVITY_LOG_DETAIL: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/activity-logs/${id}/detail`,
  ADJUSTMENT_TYPES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/adjustment-types`,
  ATTACHMENT_POLICY: (buCode: string) =>
    `/api/proxy/api/${buCode}/attachment-policy`,
  ANALYTICS_EVENTS: "/api/proxy/api/analytics-events",
  APPLICATION_ROLES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/application-roles`,
  // รายการรวม PR/PO/SR จาก view sys_v_my_pending — คืน list แบนชุดเดียวที่เรียงและ
  // แบ่งหน้ามาจาก SQL แล้ว ต่างจาก /api/my-approve เดิมที่คืนสามกลุ่มแยกและแบ่งหน้าแยกกัน
  APPROVAL_PENDING: "/api/proxy/api/my-pending",
  APPROVAL_PENDING_SUMMARY: "/api/proxy/api/my-approve/pending",
  APP_CONFIGS: (buCode: string) => `/api/proxy/api/config/${buCode}/app-config`,
  APP_CONFIG_BY_KEY: (buCode: string, key: string) =>
    `/api/proxy/api/config/${buCode}/app-config/${key}`,
  BU_API_KEY: (buCode: string) => `/api/proxy/api/config/${buCode}/bu-api-key`,
  APP_CONFIG_TEST_EMAIL: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/app-config/test-email`,
  APP_CONFIG_TEST_EMAIL_PROFILE: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/app-config/test-email-profile`,
  APP_CONFIG_EMAIL_PROFILE_OAUTH_START: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/app-config/email-profile/oauth/start`,
  APP_CONFIG_EMAIL_PROFILE_OAUTH_POLL: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/app-config/email-profile/oauth/poll`,
  APP_USER_CONFIG_BY_KEY: (buCode: string, key: string) =>
    `/api/proxy/api/config/${buCode}/app-user-config/${key}`,
  EMAIL_SENDERS: (buCode: string) => `/api/proxy/api/${buCode}/email-senders`,
  EMAIL_MESSAGES: (buCode: string) => `/api/proxy/api/${buCode}/email-messages`,
  BUSINESS_UNIT: "/api/proxy/api/business-units",
  BUSINESS_UNIT_AVATAR: (id: string) =>
    `/api/proxy/api-system/business-units/${id}/avatar`,
  BUSINESS_UNIT_LOGO: (id: string) =>
    `/api/proxy/api-system/business-units/${id}/logo`,
  CHART_OF_ACCOUNTS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/chart-of-accounts`,
  /**
   * ดึงผังบัญชีจาก Carmen 4 ตามคอนฟิก `interface_accounting_carmen_gl`
   * — backend เขียนแบบ all-or-nothing และตัดสินเรื่องรหัสซ้ำ/รหัสที่มีเฉพาะฝั่งเรา
   * จาก `sync_policy` ในคอนฟิกนั้น ไม่ใช่จาก payload ของคำขอ
   */
  CHART_OF_ACCOUNTS_IMPORT_CARMEN_GL: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/chart-of-accounts/import-from-interface/carmen-gl`,
  CN_REASONS: (buCode: string) =>
    `/api/proxy/api/${buCode}/credit-note-reasons`,
  CN_REASONS_CONFIG: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/credit-note-reasons`,
  CONFIG_USER_BY_ID: (buCode: string, userId: string) =>
    `/api/proxy/api/config/${buCode}/users/${userId}`,
  CREDIT_NOTE: (buCode: string) => `/api/proxy/api/${buCode}/credit-notes`,
  CREDIT_NOTE_STOCK_MOVEMENTS: (buCode: string, cnId: string) =>
    `/api/proxy/api/${buCode}/credit-notes/${cnId}/stock-movements`,
  CREDIT_NOTE_COMMENT: (buCode: string, cnId?: string) =>
    cnId
      ? `/api/proxy/api/${buCode}/credit-note-comments/${cnId}`
      : `/api/proxy/api/${buCode}/credit-note-comments`,
  CREDIT_NOTE_COMMENT_ATTACHMENT: (buCode: string, cnId: string) =>
    `/api/proxy/api/${buCode}/credit-note-comments/${cnId}/attachment`,
  CREDIT_TERMS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/credit-terms`,
  CUISINES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/recipe-cuisines`,
  CURRENCIES: (buCode: string) => `/api/proxy/api/config/${buCode}/currencies`,
  CUSTOMERS: (buCode: string) => `/api/proxy/api/config/${buCode}/customers`,
  // widget ระดับ BU (ทุกคนใน BU เห็น) — คนละความหมายกับ DASHBOARD_WIDGETS(buCode, "bu")
  DASHBOARD_BU_WIDGETS: (buCode: string, module?: string) =>
    `/api/proxy/api/${buCode}/dashboard-widgets/bu${module ? `?module=${encodeURIComponent(module)}` : ""}`,
  DASHBOARD_BU_WIDGET_BY_ID: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/dashboard-widgets/bu/${id}`,
  DASHBOARD_BU_WIDGET_REORDER: (buCode: string) =>
    `/api/proxy/api/${buCode}/dashboard-widgets/bu/reorder`,
  DASHBOARD_DATASETS: (buCode: string) => `/api/proxy/api/${buCode}/datasets`,
  DASHBOARD_DATASET_BY_ID: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/datasets/${id}`,
  DASHBOARD_LAB_BU_WIDGET_DATA: (buCode: string, widgetId: string) =>
    `/api/proxy/api/${buCode}/dashboard-lab/widgets/${widgetId}/data?scope=bu`,
  DASHBOARD_LAB_DATASETS: (buCode: string) =>
    `/api/proxy/api/${buCode}/dashboard-lab/datasets`,
  DASHBOARD_LAB_DATASET_EXEC: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/dashboard-lab/datasets/${id}`,
  DASHBOARD_LAB_WIDGET_DATA: (buCode: string, widgetId: string) =>
    `/api/proxy/api/${buCode}/dashboard-lab/widgets/${widgetId}/data?scope=personal`,
  DASHBOARD_WIDGETS: (buCode: string, module: string) =>
    `/api/proxy/api/${buCode}/dashboard-widgets/${module}`,
  // config อย่างเดียว (ไม่ exec dataset) — คู่กับ DASHBOARD_DATASET_BY_ID ที่ยิงค่า
  // ของแต่ละ widget แยกใบ ดู `useDashboardWidgetConfigs`
  DASHBOARD_WIDGET_CONFIGS: (buCode: string, module: string) =>
    `/api/proxy/api/${buCode}/dashboard-widgets/${module}/config`,
  DELIVERY_POINTS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/delivery-points`,
  DEPARTMENTS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/departments`,
  DOCUMENTS: (buCode: string) => `/api/proxy/api/${buCode}/documents`,
  DOCUMENTS_SUMMARY: (buCode: string) =>
    `/api/proxy/api/${buCode}/documents/summary`,
  DOCUMENTS_BULK_DELETE: (buCode: string) =>
    `/api/proxy/api/${buCode}/documents/bulk-delete`,
  STORAGE_USAGE: (buCode: string) => `/api/proxy/api/${buCode}/storage-usage`,
  STORAGE_USAGE_MEASURE: (buCode: string) =>
    `/api/proxy/api/${buCode}/storage-usage/measure`,
  EQUIPMENT_CATEGORIES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/recipe-equipment-categories`,
  EXCHANGE_RATES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/exchange-rates`,
  EXTRA_COST_TYPES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/extra-cost-types`,
  GOODS_RECEIVE_NOTE: (buCode: string) =>
    `/api/proxy/api/${buCode}/good-received-notes`,
  GRN_POST_TO_AP: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/good-received-notes/${toSafePathSegment(id)}/post-to-ap`,
  JOURNAL_VOUCHERS: (buCode: string) => `/api/proxy/api/${buCode}/gl-jv`,
  JOURNAL_VOUCHER: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/gl-jv/${toSafePathSegment(id)}`,
  JOURNAL_VOUCHER_ACTION: (buCode: string, id: string, action: string) =>
    `/api/proxy/api/${buCode}/gl-jv/${toSafePathSegment(id)}/${toSafePathSegment(action)}`,
  AP_INVOICE_LIST: (buCode: string) => `/api/proxy/api/${buCode}/ap-invoice`,
  AP_INVOICE_DETAIL: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/ap-invoice/${toSafePathSegment(id)}`,
  AP_INVOICE_ACTION: (buCode: string, id: string, command: string) =>
    `/api/proxy/api/${buCode}/ap-invoice/${toSafePathSegment(id)}/${toSafePathSegment(command)}`,
  AP_INVOICE_PREVIOUS_STAGES: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/ap-invoice/${toSafePathSegment(id)}/previous-stages`,
  AP_PAYMENT_LIST: (buCode: string) => `/api/proxy/api/${buCode}/ap-payment`,
  AP_PAYMENT_PREVIOUS_STAGES: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/ap-payment/${toSafePathSegment(id)}/previous-stages`,
  AR_INVOICE_LIST: (buCode: string) => `/api/proxy/api/${buCode}/ar-invoice`,
  AR_INVOICE_PREVIOUS_STAGES: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/ar-invoice/${toSafePathSegment(id)}/previous-stages`,
  AP_PAYMENT_DETAIL: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/ap-payment/${toSafePathSegment(id)}`,
  AP_PAYMENT_ACTION: (buCode: string, id: string, command: string) =>
    `/api/proxy/api/${buCode}/ap-payment/${toSafePathSegment(id)}/${toSafePathSegment(command)}`,
  AP_PAYMENT_OUTSTANDING: (buCode: string) =>
    `/api/proxy/api/${buCode}/ap-payment/outstanding-documents`,
  AP_PAYMENT_WHT_PREVIEW: (buCode: string) =>
    `/api/proxy/api/${buCode}/ap-payment/wht-preview`,
  AR_RECEIPT_LIST: (buCode: string) => `/api/proxy/api/${buCode}/ar-receipt`,
  AR_RECEIPT_OUTSTANDING_INVOICES: (buCode: string) =>
    `/api/proxy/api/${buCode}/ar-receipt/outstanding-invoices`,
  AR_RECEIPT_PREVIOUS_STAGES: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/ar-receipt/${toSafePathSegment(id)}/previous-stages`,
  GL_JV_LIST: (buCode: string) => `/api/proxy/api/${buCode}/gl-jv`,
  GL_JV_DETAIL: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/gl-jv/${toSafePathSegment(id)}`,
  GL_JV_SUBMIT: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/gl-jv/${toSafePathSegment(id)}/submit`,
  GL_JV_APPROVE: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/gl-jv/${toSafePathSegment(id)}/approve`,
  GL_JV_REJECT: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/gl-jv/${toSafePathSegment(id)}/reject`,
  GL_JV_PREVIOUS_STAGES: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/gl-jv/${toSafePathSegment(id)}/previous-stages`,
  GL_POSTING_POST: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/gl-posting/${toSafePathSegment(id)}/post`,
  GL_POSTING_VOID: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/gl-posting/${toSafePathSegment(id)}/void`,
  GL_POSTING_REVERSE: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/gl-posting/${toSafePathSegment(id)}/reverse`,
  GL_JV_TEMPLATES: (buCode: string) =>
    `/api/proxy/api/${buCode}/gl-jv-templates`,
  GL_BUDGETS: (buCode: string) => `/api/proxy/api/${buCode}/gl-budgets`,
  GL_BANK_ACCOUNTS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/bank-accounts`,
  ASSET_CATEGORIES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/asset-categories`,
  ASSET_LOCATIONS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/asset-locations`,
  ASSET_DEPARTMENTS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/asset-departments`,
  ASSET_REGISTER_LIST: (buCode: string) =>
    `/api/proxy/api/${buCode}/asset-register`,
  ASSET_DEPRECIATION: (buCode: string) =>
    `/api/proxy/api/${buCode}/asset-depreciation`,
  ASSET_PRE_REGISTER: (buCode: string) =>
    `/api/proxy/api/${buCode}/asset-pre-register`,
  ASSET_DISPOSAL: (buCode: string) => `/api/proxy/api/${buCode}/asset-disposal`,
  ASSET_GROUP: (buCode: string) => `/api/proxy/api/${buCode}/asset-group`,
  ASSET_COUNT: (buCode: string) => `/api/proxy/api/${buCode}/asset-count`,
  ASSET_DISPOSAL_PREVIOUS_STAGES: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/asset-disposal/${toSafePathSegment(id)}/previous-stages`,
  ASSET_REGISTER_PREVIOUS_STAGES: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/asset-register/${toSafePathSegment(id)}/previous-stages`,
  GL_PERIODS: (buCode: string) => `/api/proxy/api/config/${buCode}/gl-periods`,
  GL_PERIOD_MODULE_ACTION: (
    buCode: string,
    id: string,
    module: "ap" | "ar" | "asset",
    action: "close" | "reopen",
  ) =>
    `/api/proxy/api/config/${buCode}/gl-periods/${toSafePathSegment(id)}/modules/${module}/${action}`,
  GL_JV_PREFIXES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/gl-jv-prefixes`,
  GL_COST_CENTERS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/cost-centers`,
  /**
   * ดึงศูนย์ต้นทุน (แผนก) จาก Carmen 4 ตามคอนฟิก `interface_accounting_carmen_gl`
   * — backend เขียนแบบ all-or-nothing และตัดสินเรื่องรหัสซ้ำ/รหัสที่มีเฉพาะฝั่งเรา
   * จาก `sync_policy` ในคอนฟิกนั้น ไม่ใช่จาก payload ของคำขอ
   */
  GL_COST_CENTERS_IMPORT_CARMEN_GL: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/cost-centers/import-from-interface/carmen-gl`,
  GL_COST_CENTER_GROUPS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/cost-center-groups`,
  DIMENSIONS: (buCode: string) => `/api/proxy/api/config/${buCode}/dimensions`,
  ACCOUNT_DIMENSION_RULES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/account-dimension-rules`,
  LINE_DIMENSION_RULES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/line-dimension-rules`,
  DIMENSION_VALUES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/dimension-values`,
  GL_ACCOUNT_GROUPS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/gl-account-groups`,
  GOODS_RECEIVE_NOTE_STOCK_MOVEMENTS: (buCode: string, grnId: string) =>
    `/api/proxy/api/${buCode}/good-received-notes/${grnId}/stock-movements`,
  GOODS_RECEIVE_NOTE_BUDGET: (buCode: string, grnId: string) =>
    `/api/proxy/api/${buCode}/good-received-notes/${grnId}/budget`,
  GOODS_RECEIVE_NOTE_BY_VENDOR: (buCode: string, vendorId: string) =>
    `/api/proxy/api/${buCode}/good-received-notes/vendor/${vendorId}`,
  GOODS_RECEIVE_NOTE_OCR_MATCH: (buCode: string) =>
    `/api/proxy/api/${buCode}/good-received-notes/ocr-match`,
  GOODS_RECEIVE_NOTE_BY_VENDOR_FOR_CN: (buCode: string, vendorId: string) =>
    `/api/proxy/api/${buCode}/good-received-notes/vendor/${vendorId}/cn`,
  GOODS_RECEIVE_NOTE_REF: (buCode: string, grnId: string) =>
    `/api/proxy/api/${buCode}/good-received-notes/${grnId}/ref`,
  GOODS_RECEIVE_NOTE_COMMENT: (buCode: string, grnId?: string) =>
    grnId
      ? `/api/proxy/api/${buCode}/good-received-note-comments/${grnId}`
      : `/api/proxy/api/${buCode}/good-received-note-comments`,
  GOODS_RECEIVE_NOTE_COMMENT_ATTACHMENT: (buCode: string, grnId: string) =>
    `/api/proxy/api/${buCode}/good-received-note-comments/${grnId}/attachment`,
  GOODS_RECEIVE_NOTE_LOCATIONS: (buCode: string, grnId: string) =>
    `/api/proxy/api/${buCode}/good-received-notes/${grnId}/location`,
  GOODS_RECEIVE_NOTE_LOCATION_PRODUCTS: (
    buCode: string,
    grnId: string,
    locationId: string,
  ) =>
    `/api/proxy/api/${buCode}/good-received-notes/${grnId}/location/${locationId}/product`,
  GOODS_RECEIVE_NOTE_PRODUCTS: (buCode: string, grnId: string) =>
    `/api/proxy/api/${buCode}/good-received-notes/${grnId}/product`,
  GOODS_RECEIVE_NOTE_PRODUCT_LOCATIONS: (
    buCode: string,
    grnId: string,
    productId: string,
  ) =>
    `/api/proxy/api/${buCode}/good-received-notes/${grnId}/product/${productId}/location`,
  INVENTORY_ADJUSTMENTS: (buCode: string) =>
    `/api/proxy/api/${buCode}/inventory-adjustments`,
  LICENSE: "/api/proxy/api/license",
  LOCATIONS: (buCode: string) => `/api/proxy/api/config/${buCode}/locations`,
  LOCATIONS_BY_PRODUCT: (buCode: string, productId: string) =>
    `/api/proxy/api/${buCode}/user-locations/product/${productId}`,
  LOCATIONS_BY_WORKFLOW_PRODUCT: (
    buCode: string,
    workflowId: string,
    productId: string,
  ) =>
    `/api/proxy/api/config/${buCode}/workflows/${workflowId}/products/${productId}/locations`,
  LOCATIONS_WITH_ANY_MOVEMENT: (buCode: string) =>
    `/api/proxy/api/${buCode}/products/movement/locations`,
  LOCATIONS_WITH_MOVEMENT: (buCode: string, productId: string) =>
    `/api/proxy/api/${buCode}/products/${productId}/locations-with-movement`,
  /**
   * สินค้าที่มีทั้งคลังต้นทางและปลายทาง **และอยู่ในรายการที่ workflow เลือกไว้**
   * (`tb_workflow.data.products`) — แทน `location-products/products/:from/:to` เดิม
   * ที่กรองด้วยคลังอย่างเดียว ไม่มี workflow เป็นเงื่อนไข
   */
  LOCATION_WORKFLOW_PRODUCTS: (
    buCode: string,
    fromLocationId: string,
    toLocationId: string,
    workflowId: string,
  ) =>
    `/api/proxy/api/config/${buCode}/products-location-workflow/${fromLocationId}/${toLocationId}/${workflowId}`,
  LOGIN: "/api/auth/login",
  LOGOUT: "/api/auth/logout",
  MY_DASHBOARD_WIDGETS: (buCode: string) =>
    `/api/proxy/api/me/dashboard-widgets?bu_code=${buCode}`,
  MY_DASHBOARD_WIDGET_BY_ID: (buCode: string, id: string) =>
    `/api/proxy/api/me/dashboard-widgets/${id}?bu_code=${buCode}`,
  MY_PENDING_PURCHASE_ORDERS: "/api/proxy/api/my-pending/purchase-orders",
  MY_PENDING_PURCHASE_ORDERS_COUNT:
    "/api/proxy/api/my-pending/purchase-orders/pending",
  MY_PENDING_PURCHASE_REQUESTS: "/api/proxy/api/my-pending/purchase-requests",
  MY_PENDING_PURCHASE_REQUESTS_COUNT:
    "/api/proxy/api/my-pending/purchase-requests/pending",
  MY_PENDING_STORE_REQUISITIONS: "/api/proxy/api/my-pending/store-requisitions",
  MY_PENDING_STORE_REQUISITIONS_COUNT:
    "/api/proxy/api/my-pending/store-requisitions/pending",
  NOTIFICATIONS: "/api/proxy/api/notifications",
  NOTIFICATIONS_MARK_ALL_READ: "/api/proxy/api/notifications/mark-all-read",
  NOTIFICATIONS_UNREAD: "/api/proxy/api/notifications/unread",
  NOTIFICATION_BY_ID: (id: string) =>
    `/api/proxy/api/notifications/${toSafePathSegment(id)}`,
  NOTIFICATION_MARK_READ: (id: string) =>
    `/api/proxy/api/notifications/${toSafePathSegment(id)}/read`,
  NOTIFICATION_TEMPLATES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/notification-templates`,
  INVENTORY_PERIODS: (buCode: string) =>
    `/api/proxy/api/${buCode}/inventory-periods`,
  // root ของ gateway ไม่ใช่ `/api/...` — endpoint นี้สาธารณะ ไม่ผูก BU ไม่ต้อง auth
  BACKEND_VERSION: "/api/proxy/version",
  // สถานะการให้บริการของแอป (x-app-id) — gateway ตอบได้แม้แอปปิดปรับปรุง/ปิดใช้งาน
  // ไม่ต้องมี token (มีก็ใช้คำนวณ `bypass`)
  APP_STATUS: "/api/proxy/api/app-status",
  PERIOD_ENDS: (buCode: string) => `/api/proxy/api/${buCode}/period-ends`,
  PERIOD_END_CURRENT: (buCode: string) =>
    `/api/proxy/api/${buCode}/period-ends/current`,
  PERIOD_END_REVIEW: (buCode: string) =>
    `/api/proxy/api/${buCode}/period-ends/review`,
  PERIOD_END_REVIEW_DOCUMENTS: (buCode: string, module: ReviewTransactionKey) =>
    `/api/proxy/api/${buCode}/period-ends/review/${module}/documents`,
  PERIOD_END_START_COUNTING: (buCode: string) =>
    `/api/proxy/api/${buCode}/period-ends/start-counting`,
  INVENTORY_PERIOD_NEXT: (buCode: string) =>
    `/api/proxy/api/${buCode}/inventory-periods/next`,
  PERMISSIONS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/permissions`,
  PHYSICAL_COUNT: (buCode: string) =>
    `/api/proxy/api/${buCode}/physical-counts`,
  PHYSICAL_COUNT_DETAILS: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/physical-counts/${id}/details`,
  PHYSICAL_COUNT_DETAIL_COMMENT: (buCode: string, detailId: string) =>
    `/api/proxy/api/${buCode}/physical-count-detail-comments/${detailId}`,
  PHYSICAL_COUNT_PERIODS: (buCode: string) =>
    `/api/proxy/api/${buCode}/physical-count-periods`,
  PHYSICAL_COUNT_PERIOD_CURRENT: (buCode: string) =>
    `/api/proxy/api/${buCode}/physical-count-periods/current`,
  PHYSICAL_COUNT_PERIOD_DETAIL: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/physical-count-periods/${id}`,
  PHYSICAL_COUNT_REFRESH: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/physical-counts/${id}/refresh`,
  PHYSICAL_COUNT_REVIEW: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/physical-counts/${id}/review`,
  PHYSICAL_COUNT_SAVE: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/physical-counts/${id}/save`,
  PHYSICAL_COUNT_SUBMIT: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/physical-counts/${id}/submit`,
  POS_SALE_IMPORTS: (buCode: string) =>
    `/api/proxy/api/${buCode}/pos-sales/imports`,
  POS_SALE_IMPORT_SIMPHONY: (buCode: string) =>
    `/api/proxy/api/${buCode}/pos-sales/imports/simphony`,
  POS_SALE_IMPORT_MICROS3700_CHECK: (buCode: string) =>
    `/api/proxy/api/${buCode}/pos-sales/imports/micros3700/check`,
  POS_SALE_IMPORT_MICROS3700: (buCode: string) =>
    `/api/proxy/api/${buCode}/pos-sales/imports/micros3700`,
  POS_SALE_IMPORT: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/pos-sales/imports/${encodeURIComponent(id)}`,
  POS_SALE_IMPORT_CANCEL: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/pos-sales/imports/${encodeURIComponent(id)}/cancel`,
  POS_SALE_SFTP_PULL_LATEST: (buCode: string) =>
    `/api/proxy/api/${buCode}/pos-sales/sftp-pulls/latest`,
  POS_SALE_STORES: (buCode: string) =>
    `/api/proxy/api/${buCode}/pos-sales/stores`,
  POS_SALE_OUTLETS: (buCode: string) =>
    `/api/proxy/api/${buCode}/pos-sales/outlets`,
  POS_SALE_OUTLET: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/pos-sales/outlets/${encodeURIComponent(id)}`,
  POS_SALE_ITEMS: (buCode: string) =>
    `/api/proxy/api/${buCode}/pos-sales/items`,
  POS_SALE_ITEM: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/pos-sales/items/${encodeURIComponent(id)}`,
  POS_SALE_STATUS: (buCode: string) =>
    `/api/proxy/api/${buCode}/pos-sales/status`,
  SALES_CONSUMPTIONS: (buCode: string) =>
    `/api/proxy/api/${buCode}/pos-sales/sales-consumptions`,
  SALES_CONSUMPTION_CALENDAR: (buCode: string) =>
    `/api/proxy/api/${buCode}/pos-sales/sales-consumptions/calendar`,
  SALES_CONSUMPTION: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/pos-sales/sales-consumptions/${encodeURIComponent(id)}`,
  SALES_CONSUMPTION_LINES: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/pos-sales/sales-consumptions/${encodeURIComponent(id)}/lines`,
  SALES_CONSUMPTION_VERIFY: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/pos-sales/sales-consumptions/${encodeURIComponent(id)}/verify-onhand`,
  SALES_CONSUMPTION_POST: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/pos-sales/sales-consumptions/${encodeURIComponent(id)}/post`,
  SALES_CONSUMPTION_VOID: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/pos-sales/sales-consumptions/${encodeURIComponent(id)}/void`,
  PRICE_LISTS: (buCode: string) => `/api/proxy/api/config/${buCode}/pricelists`,
  PRICE_LIST_COMMENT: (buCode: string, priceListId?: string) =>
    priceListId
      ? `/api/proxy/api/${buCode}/pricelist-comments/${priceListId}`
      : `/api/proxy/api/${buCode}/pricelist-comments`,
  PRICE_LIST_VOID: (buCode: string, id: string) =>
    `/api/proxy/api/config/${buCode}/pricelists/${id}/void`,
  PRICE_LIST_RESTORE: (buCode: string, id: string) =>
    `/api/proxy/api/config/${buCode}/pricelists/${id}/restore`,
  PRICE_LIST_ACTIVE_BY_VENDOR: (
    buCode: string,
    vendorId: string,
    date: string,
  ) => `/api/proxy/api/${buCode}/pricelists/active/${vendorId}/${date}`,
  PRICE_LIST_ACTIVE_VENDORS: (buCode: string, date: string) =>
    `/api/proxy/api/${buCode}/pricelists/active-vendors/${date}`,
  PRICE_LIST_COMPARE: (buCode: string) =>
    `/api/proxy/api/${buCode}/pricelists/price-compare`,
  PRICE_LIST_EXTERNAL: (urlToken: string) =>
    `/api/external/api/pricelist-external/${toSafePathSegment(urlToken)}`,
  PRICE_LIST_EXTERNAL_CHECK: (urlToken: string) =>
    `/api/external/api/check-pricelist/${toSafePathSegment(urlToken)}`,
  PRICE_LIST_EXTERNAL_TAX_PROFILES: (urlToken: string) =>
    `/api/external/api/check-pricelist/${toSafePathSegment(urlToken)}/tax-profiles`,
  PRICE_LIST_TEMPLATE_COMMENT: (buCode: string, templateId?: string) =>
    templateId
      ? `/api/proxy/api/${buCode}/pricelist-template-comments/${templateId}`
      : `/api/proxy/api/${buCode}/pricelist-template-comments`,
  PRICE_LIST_TEMPLATES: (buCode: string) =>
    `/api/proxy/api/${buCode}/pricelist-templates`,
  PRODUCTS: (buCode: string) => `/api/proxy/api/config/${buCode}/products`,
  PRODUCT_COMMENT: (buCode: string, productId?: string) =>
    productId
      ? `/api/proxy/api/config/${buCode}/product-comments/${productId}`
      : `/api/proxy/api/config/${buCode}/product-comments`,
  PRODUCT_IMAGES: (buCode: string, productId: string) =>
    `/api/proxy/api/config/${buCode}/products/${productId}/images`,
  PRODUCT_IMAGE: (buCode: string, productId: string, imageId: string) =>
    `/api/proxy/api/config/${buCode}/products/${productId}/images/${imageId}`,
  PRODUCT_IMAGES_ORDER: (buCode: string, productId: string) =>
    `/api/proxy/api/config/${buCode}/products/${productId}/images/order`,
  PRODUCTS_BY_LOCATION: (buCode: string, locationId: string) =>
    `/api/proxy/api/${buCode}/products/locations/${locationId}`,
  PRODUCTS_BY_LOCATION_WORKFLOW: (
    buCode: string,
    locationId: string,
    workflowId: string,
  ) =>
    `/api/proxy/api/config/${buCode}/products-location-workflow/${locationId}/${workflowId}`,
  PRODUCTS_WITH_MOVEMENT: (buCode: string) =>
    `/api/proxy/api/${buCode}/products/with-movement`,
  PRODUCTS_WITH_MOVEMENT_AT_LOCATION: (buCode: string, locationId: string) =>
    `/api/proxy/api/${buCode}/products/movement/locations/${locationId}/products`,
  PRODUCT_CATEGORIES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/product-categories`,
  PRODUCT_MASTER_ECO_LABELS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/product-master-eco-labels`,
  PRODUCT_ECO_LABELS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/product-eco-labels`,
  PRODUCT_ECO_LABELS_BY_PRODUCT: (buCode: string, productId: string) =>
    `/api/proxy/api/config/${buCode}/product-eco-labels/product/${productId}`,
  PRODUCT_COST_BY_LOCATION_QTY: (
    buCode: string,
    productId: string,
    locationId: string,
    qty: number | string,
    // วันที่ของเอกสาร — ตีราคาจากของที่มีอยู่ในวันนั้น (ไม่หยิบล็อตที่รับเข้าหลังวันนั้น)
    atDate?: string,
  ) =>
    `/api/proxy/api/${buCode}/cost/products/${productId}/location/${locationId}/qty/${qty}${atDateQuery(atDate)}`,
  // ราคาตั้งต้นของบรรทัดใบรับเข้า ตามค่า "Default price for added items" (si.cost-from) ของ BU
  STOCK_IN_DEFAULT_COST: (
    buCode: string,
    productId: string,
    locationId: string,
    atDate?: string,
  ) =>
    `/api/proxy/api/${buCode}/cost/products/${productId}/location/${locationId}/stock-in${atDateQuery(atDate)}`,
  PRODUCT_INVENTORY: (
    buCode: string,
    locationId: string,
    productId: string,
    // วันที่ของเอกสาร — on_hand_qty เป็นยอด ณ สิ้นวันนั้น และได้ available_qty (ยอดที่ตัดได้) มาด้วย
    atDate?: string,
  ) =>
    `/api/proxy/api/${buCode}/inventory-info/${productId}/${locationId}${atDateQuery(atDate)}`,
  PRODUCT_DOCUMENT_HISTORY: (buCode: string, productId: string) =>
    `/api/proxy/api/${buCode}/products/${productId}/document-history`,
  PRODUCT_INVENTORY_MOVEMENT: (buCode: string, productId: string) =>
    `/api/proxy/api/${buCode}/products/${productId}/inventory-movement`,
  PRODUCT_ITEM_GROUPS: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/product-item-groups`,
  PRODUCT_LAST_RECEIVING: (buCode: string, productId: string) =>
    `/api/proxy/api/${buCode}/cost/product/${productId}/last-receiving`,
  PRODUCT_LAST_RECEIVING_BY_UNIT: (
    buCode: string,
    productId: string,
    unitId: string,
  ) =>
    `/api/proxy/api/${buCode}/cost/products/${productId}/last-receiving/unit/${unitId}`,
  PRODUCT_ON_HAND: (buCode: string, productId: string) =>
    `/api/proxy/api/${buCode}/products/${productId}/on-hand`,
  PRODUCT_ON_ORDER: (buCode: string, productId: string) =>
    `/api/proxy/api/${buCode}/products/${productId}/on-order`,
  PRODUCT_SUB_CATEGORIES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/product-sub-categories`,
  PRODUCT_UNITS_AVAILABLE: (buCode: string, productId: string) =>
    `/api/proxy/api/${buCode}/units/available/product/${productId}`,
  PRODUCT_UNITS_FOR_ORDER: (buCode: string, productId: string) =>
    `/api/proxy/api/${buCode}/units/order/product/${productId}`,
  PRODUCT_INGREDIENT_UNITS: (buCode: string, productId: string) =>
    `/api/proxy/api/${buCode}/units/ingredient/product/${productId}`,
  PROFILE: "/api/proxy/api/user/profile",
  PROFILE_AVATAR: "/api/proxy/api/user/profile/avatar",
  PROFILE_SIGNATURE: "/api/proxy/api/user/profile/signature",
  PROFILE_CHANGE_PASSWORD: "/api/proxy/api/auth/change-password",
  PROFILE_UPDATE: "/api/proxy/api/user/profile",
  MCP_TOKENS: "/api/proxy/api/user/mcp-tokens",
  MCP_TOKEN_REVOKE: (id: string, docVersion: number) =>
    `/api/proxy/api/user/mcp-tokens/${toSafePathSegment(id)}?doc_version=${docVersion}`,
  // ลบ (soft-delete) ได้เฉพาะใบที่เพิกถอน/หมดอายุแล้ว — คนละ route กับ revoke ที่ใช้ DELETE /:id อยู่
  MCP_TOKEN_DELETE: (id: string, docVersion: number) =>
    `/api/proxy/api/user/mcp-tokens/inactive/${toSafePathSegment(id)}?doc_version=${docVersion}`,
  MCP_TOKENS_DELETE_INACTIVE: "/api/proxy/api/user/mcp-tokens/inactive",
  PURCHASE_ORDER: (buCode: string) =>
    `/api/proxy/api/${buCode}/purchase-orders`,
  PURCHASE_ORDER_COMMENT: (buCode: string, poId?: string) =>
    poId
      ? `/api/proxy/api/${buCode}/purchase-order-comments/${poId}`
      : `/api/proxy/api/${buCode}/purchase-order-comments`,
  PURCHASE_ORDER_COMMENT_ATTACHMENT: (buCode: string, poId: string) =>
    `/api/proxy/api/${buCode}/purchase-order-comments/${poId}/attachment`,
  PURCHASE_ORDER_CONFIRM_PR: (buCode: string) =>
    `/api/proxy/api/${buCode}/purchase-orders/confirm-pr`,
  PURCHASE_ORDER_GRN: (buCode: string) =>
    `/api/proxy/api/${buCode}/purchase-orders/grn`,
  PURCHASE_ORDER_GRN_VENDOR: (buCode: string, vendorId: string) =>
    `/api/proxy/api/${buCode}/purchase-orders/grn/vendor/${vendorId}`,
  PURCHASE_ORDER_GRN_VENDORS: (buCode: string) =>
    `/api/proxy/api/${buCode}/purchase-orders/grn/vendor`,
  PURCHASE_ORDER_GROUP_PR: (buCode: string) =>
    `/api/proxy/api/${buCode}/purchase-orders/group-pr`,
  PURCHASE_ORDER_SEND_EMAIL: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/purchase-orders/${id}/send-email`,
  PURCHASE_ORDER_MARK_SENT: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/purchase-orders/${id}/mark-sent`,
  PURCHASE_ORDER_WORKFLOW_STAGES: (buCode: string) =>
    `/api/proxy/api/${buCode}/purchase-orders/workflow-stages`,
  PURCHASE_REQUEST: (buCode: string) =>
    `/api/proxy/api/${buCode}/purchase-requests`,
  PURCHASE_REQUESTS: "/api/proxy/api/purchase-requests",
  PURCHASE_REQUEST_COMMENT: (buCode: string, prId?: string) =>
    prId
      ? `/api/proxy/api/${buCode}/purchase-request-comments/${prId}`
      : `/api/proxy/api/${buCode}/purchase-request-comments`,
  PURCHASE_REQUEST_COMMENT_ATTACHMENT: (buCode: string, prId: string) =>
    `/api/proxy/api/${buCode}/purchase-request-comments/${prId}/attachment`,
  PURCHASE_REQUEST_FOR_PO: (buCode: string) =>
    `/api/proxy/api/${buCode}/purchase-requests/for-po`,
  PURCHASE_REQUEST_PREVIOUS_STAGES: (buCode: string, prId: string) =>
    `/api/proxy/api/${buCode}/purchase-requests/${prId}/previous-stages`,
  PURCHASE_REQUEST_BUDGET: (buCode: string, prId: string) =>
    `/api/proxy/api/${buCode}/purchase-requests/${prId}/budget`,
  PURCHASE_ORDER_BUDGET: (buCode: string, poId: string) =>
    `/api/proxy/api/${buCode}/purchase-orders/${poId}/budget`,
  PURCHASE_REQUEST_BATCH: (buCode: string) =>
    `/api/proxy/api/${buCode}/purchase-requests/batch`,
  PURCHASE_REQUEST_SWIPE_APPROVE: (buCode: string) =>
    `/api/proxy/api/${buCode}/purchase-requests/swipe-approve`,
  PURCHASE_REQUEST_SWIPE_REJECT: (buCode: string) =>
    `/api/proxy/api/${buCode}/purchase-requests/swipe-reject`,
  PURCHASE_REQUEST_TEMPLATES: (buCode: string) =>
    `/api/proxy/api/${buCode}/purchase-request-templates`,
  PURCHASE_REQUEST_WORKFLOW_STAGES: (buCode: string) =>
    `/api/proxy/api/${buCode}/purchase-requests/workflow-stages`,
  RECIPES: (buCode: string) => `/api/proxy/api/config/${buCode}/recipes`,
  RECIPE_PREPARATION_STEPS: (buCode: string, recipeId: string) =>
    `/api/proxy/api/config/${buCode}/recipes/${recipeId}/preparation-steps`,
  RECIPE_STEP_IMAGES: (buCode: string, recipeId: string, stepId: string) =>
    `/api/proxy/api/config/${buCode}/recipes/${recipeId}/preparation-steps/${stepId}/images`,
  RECIPE_INGREDIENTS: (buCode: string, recipeId: string) =>
    `/api/proxy/api/config/${buCode}/recipes/${recipeId}/ingredients`,
  RECIPE_COMMENT: (buCode: string, recipeId?: string) =>
    recipeId
      ? `/api/proxy/api/config/${buCode}/recipe-comments/${recipeId}`
      : `/api/proxy/api/config/${buCode}/recipe-comments`,
  RECIPE_CATEGORY_COMMENT: (buCode: string, recipeCategoryId?: string) =>
    recipeCategoryId
      ? `/api/proxy/api/config/${buCode}/recipe-category-comments/${recipeCategoryId}`
      : `/api/proxy/api/config/${buCode}/recipe-category-comments`,
  RECIPE_CUISINE_COMMENT: (buCode: string, recipeCuisineId?: string) =>
    recipeCuisineId
      ? `/api/proxy/api/config/${buCode}/recipe-cuisine-comments/${recipeCuisineId}`
      : `/api/proxy/api/config/${buCode}/recipe-cuisine-comments`,
  RECIPE_EQUIPMENT_COMMENT: (buCode: string, recipeEquipmentId?: string) =>
    recipeEquipmentId
      ? `/api/proxy/api/config/${buCode}/recipe-equipment-comments/${recipeEquipmentId}`
      : `/api/proxy/api/config/${buCode}/recipe-equipment-comments`,
  RECIPE_CATEGORIES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/recipe-categories`,
  RECIPE_EQUIPMENT: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/recipe-equipment`,
  RECIPE_EQUIPMENT_CATEGORIES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/recipe-equipment-categories`,
  REPORTS: (buCode: string) => `/api/proxy/api/${buCode}/reports`,
  REPORT_HISTORY: (buCode: string) =>
    `/api/proxy/api/${buCode}/reports/history`,
  REPORT_TEMPLATES: (buCode: string) =>
    `/api/proxy/api/${buCode}/reports/templates`,
  REPORT_TEMPLATE_FORMS: "/api/proxy/api-system/report-templates/forms",
  REPORT_LOOKUPS: (buCode: string) =>
    `/api/proxy/api/${buCode}/reports/lookups`,
  REPORT_VIEWER: (buCode: string) => `/api/proxy/api/${buCode}/reports/viewer`,
  REPORT_SCHEDULES: (buCode: string) =>
    `/api/proxy/api/${buCode}/reports/schedules`,
  REPORT_SCHEDULE_BY_ID: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/reports/schedules/${id}`,
  REQUEST_PRICE_LIST_COMMENT: (buCode: string, rfpId?: string) =>
    rfpId
      ? `/api/proxy/api/${buCode}/request-for-pricing-comments/${rfpId}`
      : `/api/proxy/api/${buCode}/request-for-pricing-comments`,
  REQUEST_PRICE_LISTS: (buCode: string) =>
    `/api/proxy/api/${buCode}/request-for-pricings`,
  REQUEST_PRICE_LIST_SEND_EMAIL: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/request-for-pricings/${id}/send-email`,
  RUNNING_CODES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/running-codes`,
  RUNNING_CODES_INIT: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/running-codes/init`,
  SHELVES: (buCode: string) => `/api/proxy/api/config/${buCode}/shelves`,
  SPOT_CHECK: (buCode: string) => `/api/proxy/api/${buCode}/spot-checks`,
  // Spot check comment (header level) — id = spot_check_id (GET/POST list) หรือ comment id (PATCH/DELETE)
  SPOT_CHECK_COMMENT: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/spot-check-comments/${id}`,
  SPOT_CHECK_COMMENT_ATTACHMENT: (buCode: string, commentId: string) =>
    `/api/proxy/api/${buCode}/spot-check-comments/${commentId}/attachment`,
  SPOT_CHECK_COMMENT_ATTACHMENT_FILE: (
    buCode: string,
    commentId: string,
    fileToken: string,
  ) =>
    `/api/proxy/api/${buCode}/spot-check-comments/${commentId}/attachment/${fileToken}`,
  SPOT_CHECK_CURRENT: (buCode: string) =>
    `/api/proxy/api/${buCode}/spot-checks/current`,
  // Spot check detail comment (per-item) — id = detail id (GET/POST list) หรือ comment id (PATCH/DELETE)
  SPOT_CHECK_DETAIL_COMMENT: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/spot-check-detail-comments/${id}`,
  SPOT_CHECK_DETAIL_COMMENT_ATTACHMENT: (buCode: string, commentId: string) =>
    `/api/proxy/api/${buCode}/spot-check-detail-comments/${commentId}/attachment`,
  SPOT_CHECK_DETAIL_COMMENT_ATTACHMENT_FILE: (
    buCode: string,
    commentId: string,
    fileToken: string,
  ) =>
    `/api/proxy/api/${buCode}/spot-check-detail-comments/${commentId}/attachment/${fileToken}`,
  SPOT_CHECK_RESET: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/spot-checks/${id}/reset`,
  SPOT_CHECK_REVIEW: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/spot-checks/${id}/review`,
  SPOT_CHECK_SAVE: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/spot-checks/${id}/save`,
  SPOT_CHECK_SUBMIT: (buCode: string, id: string) =>
    `/api/proxy/api/${buCode}/spot-checks/${id}/submit`,
  STOCK_IN: (buCode: string) => `/api/proxy/api/${buCode}/stock-ins`,
  STOCK_IN_COMMENT: (buCode: string, stockInId?: string) =>
    stockInId
      ? `/api/proxy/api/${buCode}/stock-in-comments/${stockInId}`
      : `/api/proxy/api/${buCode}/stock-in-comments`,
  STOCK_OUT: (buCode: string) => `/api/proxy/api/${buCode}/stock-outs`,
  STOCK_OUT_COMMENT: (buCode: string, stockOutId?: string) =>
    stockOutId
      ? `/api/proxy/api/${buCode}/stock-out-comments/${stockOutId}`
      : `/api/proxy/api/${buCode}/stock-out-comments`,
  STOCK_REPLENISHMENT: (buCode: string) =>
    `/api/proxy/api/${buCode}/stock-replenishments`,
  WASTAGE_REPORTING: (buCode: string) =>
    `/api/proxy/api/${buCode}/wastage-reporting`,
  STORE_REQUISITION: (buCode: string) =>
    `/api/proxy/api/${buCode}/store-requisitions`,
  // gateway ของ SR ใช้ชื่อนี้ ไม่ใช่ previous-stages แบบ PR — เดิมยิงผิดชื่อได้ 404 ทุกครั้ง
  STORE_REQUISITION_PREVIOUS_STAGES: (buCode: string, srId: string) =>
    `/api/proxy/api/${buCode}/store-requisitions/${srId}/workflow-previous-step-list`,
  STORE_REQUISITION_STOCK_MOVEMENTS: (buCode: string, srId: string) =>
    `/api/proxy/api/${buCode}/store-requisitions/${srId}/stock-movements`,
  STORE_REQUISITION_WORKFLOW_STAGES: (buCode: string) =>
    `/api/proxy/api/${buCode}/store-requisitions/workflow-stages`,
  STORE_REQUISITIONS: "/api/proxy/api/store-requisitions",
  STORE_REQUISITION_COMMENT: (buCode: string, srId?: string) =>
    srId
      ? `/api/proxy/api/${buCode}/store-requisition-comments/${srId}`
      : `/api/proxy/api/${buCode}/store-requisition-comments`,
  STORE_REQUISITION_COMMENT_ATTACHMENT: (buCode: string, srId: string) =>
    `/api/proxy/api/${buCode}/store-requisition-comments/${srId}/attachment`,
  SWITCH_BU: "/api/proxy/api/business-units/default",
  TAX_PROFILES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/tax-profiles`,
  TRANSACTIONS: (buCode: string) =>
    `/api/proxy/api/${buCode}/inventory-transactions`,
  UNITS: (buCode: string) => `/api/proxy/api/config/${buCode}/units`,
  LOOKUP: (buCode: string) => `/api/proxy/api/${buCode}/lookup`,
  USERS: (buCode: string) => `/api/proxy/api/${buCode}/users`,
  USER_APPLICATION_ROLES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/user-application-roles`,
  USER_LOCATIONS: (buCode: string) => `/api/proxy/api/${buCode}/user-locations`,
  VENDORS: (buCode: string) => `/api/proxy/api/config/${buCode}/vendors`,
  VENDOR_BUSINESS_TYPES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/vendor-business-types`,
  VENDOR_MASTER_CERTIFICATES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/vendor-master-certificates`,
  VENDOR_CERTIFICATES: (buCode: string) =>
    `/api/proxy/api/config/${buCode}/vendor-certificates`,
  VENDOR_CERTIFICATES_BY_VENDOR: (buCode: string, vendorId: string) =>
    `/api/proxy/api/config/${buCode}/vendor-certificates/vendor/${vendorId}`,
  VENDOR_COMMENT: (buCode: string, vendorId?: string) =>
    vendorId
      ? `/api/proxy/api/config/${buCode}/vendor-comments/${vendorId}`
      : `/api/proxy/api/config/${buCode}/vendor-comments`,
  WORKFLOWS: (buCode: string) => `/api/proxy/api/config/${buCode}/workflows`,
  WORKFLOWS_BY_DOC_TYPE: (buCode: string, slug: string) =>
    `/api/proxy/api/config/${buCode}/workflows/${slug}`,
  WORKFLOW_BY_TYPE: (buCode: string, type: string) =>
    `/api/proxy/api/${buCode}/workflows/type/${type}`,
} as const;
