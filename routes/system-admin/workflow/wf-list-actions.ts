import { createContext, use } from "react";
import type { WorkflowDto } from "@/types/workflows";

interface WfListActions {
  readonly onEdit: (workflow: WorkflowDto) => void;
  readonly onDelete: (workflow: WorkflowDto) => void;
  readonly onToggleActive: (workflow: WorkflowDto) => void;
  readonly onDuplicate: (workflow: WorkflowDto) => void;
  readonly pendingId: string | null;
}

/**
 * action ของแถวส่งผ่าน context ไม่ใช่ผ่าน `columns` — cell ของ TanStack ถูก render เป็น component
 * ถ้า columns เปลี่ยนตาม state (pendingId, target ที่จะลบ) ทุก cell จะถูกถอดแล้วใส่ใหม่ ปุ่มเมนูที่
 * เพิ่งกดหายไปพร้อมโฟกัสของคีย์บอร์ด
 */
export const WfListActionsContext = createContext<WfListActions | null>(null);

export function useWfListActions(): WfListActions {
  const actions = use(WfListActionsContext);
  if (!actions) throw new Error("WfListActionsContext is missing");
  return actions;
}
