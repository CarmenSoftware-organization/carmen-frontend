export enum WORKFLOW_TYPE {
  PR = "purchase_request",
  PO = "purchase_order",
  SR = "store_requisition",
  JV = "gl_jv",
  AP_INVOICE = "ap_invoice",
  AP_PAYMENT = "ap_payment",
  AR_INVOICE = "ar_invoice",
  AR_RECEIPT = "ar_receipt",
  ASSET_REGISTER = "asset_register",
  ASSET_DISPOSAL = "asset_disposal",
}

/** field ที่เงื่อนไข routing ตัดสินได้ — ค่าที่ backend อ่านจาก requestData ของเอกสาร */
export type ConditionField =
  | "total_amount"
  | "department"
  | "category"
  | "net_book_value"
  | "proceeds_amount"
  | "cost_amount";

enum enum_sla_unit {
  minutes = "minutes",
  hours = "hours",
  days = "days",
}

export type SlaUnit = `${enum_sla_unit}`;
export type Role = "create" | "approve" | "purchase" | "issue";
type CreatorAccess = "only_creator" | "all_department";

type OperatorType = "eq" | "lt" | "gt" | "lte" | "gte" | "between";
type ActionType = "SKIP_STAGE" | "NEXT_STAGE";
type NotificationChannel = "Email" | "System";
type NotificationEventTrigger =
  "onSubmit" | "onApprove" | "onReject" | "onSendBack" | "onSLA";

export interface Product {
  id: string;
  code: string;
  name: string;
  local_name?: string;
  description?: string | null;
  product_status_type?: string;
  inventory_unit: { id: string; name: string };
  product_item_group: {
    id: string;
    name: string;
  };
  product_sub_category: {
    id: string;
    name: string;
  };
  product_category: {
    id: string;
    name: string;
  };
}

interface NotificationChannelConfig {
  is_active: boolean;
  notification_template_id: string;
}

export interface RecipientNotification {
  is_active: boolean;
  is_notification: boolean;
  notification_channel: {
    app: NotificationChannelConfig;
    email: NotificationChannelConfig;
  };
}

export interface Recipients {
  requestor: RecipientNotification;
  current_approve: RecipientNotification;
  next_step: RecipientNotification;
  /**
   * ผู้รับผิดชอบของ stage ก่อนหน้า stage ของผู้กด (dispatcher ฝั่ง backend: slot `previous_step`)
   * ตอนนี้ใช้จริงแค่ตอนปฏิเสธ — workflow เก่าไม่มีคีย์นี้ (ดู `moveRejectPreviousApprover`)
   */
  previous_step?: RecipientNotification;
}

export interface Action {
  is_active: boolean;
  recipients: Recipients;
  template?: string;
}

interface AvailableActions {
  submit: Action;
  approve: Action;
  reject: Action;
  sendback: Action;
}

export type HiddenPriceField = "price_per_unit" | "total_price";

/**
 * ฟิลด์ราคาถูกซ่อนหรือไม่ — ตัดสินจาก `hidden_fields` ที่ backend ส่งมาเท่านั้น
 * ห้ามเดาจากค่า null (null อาจเป็นข้อมูลว่างจริง)
 */
export function isPriceHidden(
  hidden: readonly HiddenPriceField[] | undefined,
  field: HiddenPriceField,
): boolean {
  return hidden?.includes(field) ?? false;
}

interface HideFields {
  price_per_unit: boolean;
  total_price: boolean;
}

interface SLAWarningNotification {
  recipients: {
    requestor: boolean;
    current_approve: boolean;
  };
  template?: string;
}

export interface Department {
  id: string;
  code?: string;
  name: string;
}

export interface User {
  user_id: string;
  firstname: string;
  middlename: string;
  lastname: string;
  email: string;
  department: Department;
  initials?: string;
  avatar_url?: string | null;
}

export interface Stage {
  name: string;
  description?: string;
  sla: string;
  sla_unit: SlaUnit;
  role: Role;
  creator_access?: CreatorAccess;
  available_actions: AvailableActions;
  hide_fields: HideFields;
  is_show_signature?: boolean;
  /** ขั้น issue ของ SR: ผู้รับต้องใส่ชื่อและเซ็นก่อนจ่ายของ — คนละเรื่องกับช่องเซ็นในแบบพิมพ์ข้างบน */
  require_receiver_signature?: boolean;
  assigned_users?: User[];
  is_hod?: boolean;
  sla_warning_notification?: SLAWarningNotification;
}

interface RoutingCondition {
  field: string;
  operator: OperatorType;
  value: string[];
  min_value?: string;
  max_value?: string;
}

interface RoutingAction {
  type: ActionType;
  parameters: {
    target_stage: string;
  };
}

export interface RoutingRule {
  id: number;
  name: string;
  description: string;
  trigger_stage: string;
  condition: RoutingCondition;
  action: RoutingAction;
}

export interface AuditEntry {
  at: string;
  id: string;
  name: string;
  avatar?: string;
}

export interface AuditInfo {
  created?: AuditEntry;
  updated?: AuditEntry;
}

export interface WorkflowDto {
  id: string;
  name: string;
  stages: number;
  rules: number;
  workflow_type: string;
  is_active: boolean;
  description?: string;
  data?: WorkflowData;
  audit?: AuditInfo;
  can_create?: boolean;
}

export interface Workflow {
  id: string;
  doc_version?: number;
  name: string;
  workflow_type: string;
  data: WorkflowData;
  is_active: boolean;
  description: string;
  note: null;
  info: object;
  audit?: AuditInfo;
}

interface WorkflowNotification {
  id: number;
  event?: string;
  event_trigger?: NotificationEventTrigger;
  description?: string;
  recipients?: string[];
  channels?: NotificationChannel[];
}

export interface Template {
  id: number;
  name: string;
  event_trigger: NotificationEventTrigger;
  description?: string;
  subject_line: string;
  content: string;
}

interface WorkflowData {
  document_reference_pattern: string;
  inherit_signature_from_pr?: boolean;
  stages: Stage[];
  routing_rules: RoutingRule[];
  notifications: WorkflowNotification[];
  notification_templates: Template[];
  products: Product[];
  /** เฉพาะ workflow ชนิด JV — ว่างทั้งสองกลุ่ม = ครอบคลุมทุกใบ */
  jv_scope?: {
    prefix_ids: string[];
    sources: (
      | "manual"
      | "recurring"
      | "allocation"
      | "amortize"
      | "reversal"
      | "closing"
    )[];
  };
}
