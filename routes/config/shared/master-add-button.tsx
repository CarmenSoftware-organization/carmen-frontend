import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useMasterWriteGate } from "./use-master-write-gate";

interface MasterAddButtonProps {
  /** resource ที่ gateway ตรวจตอน POST เช่น `"accounting.config.gl"` */
  readonly permissionPrefix: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
}

/**
 * ปุ่ม "เพิ่ม" บนหัวหน้า master ที่ประกอบหน้าเอง — ไม่มีสิทธิ์ `create` = ปุ่มจาง
 * กดแล้วเด้งกล่อง "ไม่มีสิทธิ์ใช้งาน" แบบเดียวกับปุ่มเพิ่มของ `ConfigListTemplate`
 */
export function MasterAddButton({
  permissionPrefix,
  onClick,
  children,
}: MasterAddButtonProps) {
  const gate = useMasterWriteGate(permissionPrefix);
  const denied = !gate.allowed("create");
  return (
    <Button
      size="sm"
      aria-disabled={denied || undefined}
      className={cn(denied && "opacity-50")}
      onClick={() => {
        if (gate.pass("create")) onClick();
      }}
    >
      <Plus className="size-4" /> {children}
    </Button>
  );
}
