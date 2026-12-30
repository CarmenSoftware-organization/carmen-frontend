import { createContext, use } from "react";
import type { RunningCode } from "@/types/running-code";

interface RunningCodeListActions {
  readonly onEdit: (runningCode: RunningCode) => void;
  readonly onDelete: (runningCode: RunningCode) => void;
}

/**
 * action ของแถวส่งผ่าน context ไม่ใช่ผ่าน `columns` — cell ของ TanStack ถูก render เป็น component
 * ถ้า columns ถูกสร้างใหม่ทุก render ปุ่มในแถวจะถูกถอดแล้วใส่ใหม่ ปิด dialog แล้วโฟกัสของคีย์บอร์ด
 * กลับมาหาปุ่มเดิมไม่เจอ (แบบเดียวกับ `workflow/wf-list-actions.ts`)
 */
export const RunningCodeListActionsContext =
  createContext<RunningCodeListActions | null>(null);

export function useRunningCodeListActions(): RunningCodeListActions {
  const actions = use(RunningCodeListActionsContext);
  if (!actions) throw new Error("RunningCodeListActionsContext is missing");
  return actions;
}
