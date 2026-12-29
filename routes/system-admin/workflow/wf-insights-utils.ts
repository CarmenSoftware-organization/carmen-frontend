import { getWorkflowCaps } from "@/constant/workflow";
import {
  type Role,
  type Stage,
  type SlaUnit,
  type User,
} from "@/types/workflows";
import { formatStageSla } from "./wf-sla-utils";

const UNIT_TO_MINUTES: Record<SlaUnit, number> = {
  minutes: 1,
  hours: 60,
  days: 60 * 24,
};

export type ActionKey = "submit" | "approve" | "reject" | "sendback";
export type RecipientKey = "requestor" | "next_step" | "previous_step";

export interface StageActionCell {
  readonly active: boolean;
  /** ผู้รับแจ้งเตือนที่เปิดอยู่ของปุ่มนี้ — ไม่มี template = ระบบไม่ส่งให้จริง */
  readonly recipients: readonly {
    readonly key: RecipientKey;
    readonly hasTemplate: boolean;
  }[];
}

export type StageUser = Pick<User, "user_id"> & Partial<User>;

/** หนึ่งแถวของตาราง stage ในแท็บภาพรวม — ไม่รวมขั้นสุดท้าย (Completed) ที่ไม่มีปุ่มหรือ SLA */
export interface StageRow {
  readonly index: number;
  readonly name: string;
  readonly role: Role;
  readonly minutes: number;
  /** ป้าย SLA ตามที่ตั้งไว้ ("24h") — รูปเดียวกับรางด้านซ้าย */
  readonly slaLabel: string;
  readonly users: readonly StageUser[];
  readonly isHod: boolean;
  readonly actions: Record<ActionKey, StageActionCell>;
  /** null = ขั้นนี้ซ่อนฟิลด์ไม่ได้ (create/purchase หรือใบเบิก SR ที่ไม่มียอด) */
  readonly hidePrice: boolean | null;
  readonly hideTotal: boolean | null;
}

export interface QuickStats {
  readonly approverStages: number;
}

export interface WorkflowInsights {
  readonly stageRows: StageRow[];
  readonly totalCycleMinutes: number;
  readonly stats: QuickStats;
}

/**
 * ผู้รับที่แต่ละปุ่มใช้จริง ชุดเดียวกับแท็บ Notifications ของขั้น — ข้อมูลเก่ามีช่องอื่นเปิดค้าง
 * (`current_approve` ที่เลิกใช้แล้ว, `next_step` ของ reject) นับรวมแล้วจะบอกจำนวนเกินจริง
 */
const RECIPIENTS: Record<ActionKey, readonly RecipientKey[]> = {
  submit: ["requestor", "next_step"],
  approve: ["requestor", "next_step"],
  reject: ["requestor", "previous_step"],
  sendback: ["requestor", "next_step"],
};

const stageMinutes = (stage: Stage): number => {
  const value = Number(stage.sla);
  if (!Number.isFinite(value) || value <= 0) return 0;
  const unit = (stage.sla_unit as SlaUnit) ?? "hours";
  return value * (UNIT_TO_MINUTES[unit] ?? 60);
};

/**
 * @param stages - stage ของ workflow
 * @param workflowType - ชนิด workflow — ใบเบิก (SR) ไม่มียอด ค่า hide_fields ที่ค้างอยู่ไม่มีผล
 *   จึงถือว่าซ่อนไม่ได้ (ไม่ส่ง = ตามปกติ)
 */
export function computeWorkflowInsights(
  stages: Stage[],
  workflowType?: string,
): WorkflowInsights {
  const safe = stages ?? [];
  // ขั้นสุดท้าย (Completed) ไม่มีปุ่ม/SLA/ผู้อนุมัติ — นับแค่ขั้นก่อนหน้า
  const middle = safe.slice(0, -1);

  const stageRows: StageRow[] = middle.map((stage, index) => {
    // stage create/purchase ไม่ถูกซ่อนราคาเสมอ และ SR ไม่มียอด — ค่าเก่าที่ค้างอยู่ไม่มีผล
    const canHide =
      getWorkflowCaps(workflowType).canHidePrice &&
      stage.role !== "create" &&
      stage.role !== "purchase";
    const cell = (action: ActionKey): StageActionCell => {
      const a = stage.available_actions?.[action];
      // ขั้นสร้างมีแค่ submit — ปุ่มอื่นที่เปิดค้างในข้อมูลเก่าไม่มีผล
      const active =
        a?.is_active === true && (index > 0 || action === "submit");
      const recipients = active
        ? RECIPIENTS[action]
            .filter((key) => a?.recipients?.[key]?.is_active)
            .map((key) => ({
              key,
              hasTemplate:
                !!a?.recipients?.[key]?.notification_channel?.app
                  ?.notification_template_id,
            }))
        : [];
      return { active, recipients };
    };
    const actions: Record<ActionKey, StageActionCell> = {
      submit: cell("submit"),
      approve: cell("approve"),
      reject: cell("reject"),
      sendback: cell("sendback"),
    };
    return {
      index,
      name: stage.name || `#${index + 1}`,
      role: stage.role,
      minutes: stageMinutes(stage),
      slaLabel: formatStageSla(stage),
      users: (stage.assigned_users ?? []) as StageUser[],
      isHod: stage.is_hod === true,
      actions,
      hidePrice: canHide ? stage.hide_fields?.price_per_unit === true : null,
      hideTotal: canHide ? stage.hide_fields?.total_price === true : null,
    };
  });

  const stats: QuickStats = {
    approverStages: middle.filter((s) => s.role === "approve").length,
  };

  return {
    stageRows,
    totalCycleMinutes: stageRows.reduce((sum, row) => sum + row.minutes, 0),
    stats,
  };
}
