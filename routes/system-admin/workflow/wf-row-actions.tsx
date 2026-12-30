import { Copy, MoreHorizontal, Power, PowerOff, Trash2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { WorkflowDto } from "@/types/workflows";
import { useWriteGate } from "../shared/use-write-gate";

interface WfRowActionsProps {
  readonly workflow: WorkflowDto;
  readonly onToggleActive: (workflow: WorkflowDto) => void;
  readonly onDuplicate: (workflow: WorkflowDto) => void;
  readonly onDelete: (workflow: WorkflowDto) => void;
  readonly isPending?: boolean;
}

export default function WfRowActions({
  workflow,
  onToggleActive,
  onDuplicate,
  onDelete,
  isPending,
}: WfRowActionsProps) {
  const t = useTranslations("systemAdmin.workflow");
  const tc = useTranslations("common");
  // gateway ตรวจแยก action: เปิด/ปิด = PUT (update) · ทำสำเนา = POST (create) · ลบ = DELETE
  const gate = useWriteGate("system_admin.workflow");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`${tc("rowActions")}: ${workflow.name}`}
          // ไม่ disable ปุ่มระหว่างรอ — เมนูเพิ่งปิดแล้วคืนโฟกัสมาที่นี่ จะหลุดไปต้นหน้า
          // รายการในเมนูถูก disable ไว้แล้ว กดซ้ำไม่ได้
          aria-busy={isPending || undefined}
          className={cn(isPending && "opacity-50")}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="size-3.5" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem
          onClick={() => {
            if (gate.pass("update")) onToggleActive(workflow);
          }}
          disabled={isPending}
          {...gate.fade("update")}
        >
          {workflow.is_active ? (
            <>
              <PowerOff aria-hidden="true" />
              {t("deactivate")}
            </>
          ) : (
            <>
              <Power aria-hidden="true" />
              {t("activate")}
            </>
          )}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            if (gate.pass("create")) onDuplicate(workflow);
          }}
          disabled={isPending}
          {...gate.fade("create")}
        >
          <Copy aria-hidden="true" />
          {t("duplicate")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => {
            if (gate.pass("delete")) onDelete(workflow);
          }}
          disabled={isPending}
          {...gate.fade("delete")}
        >
          <Trash2 aria-hidden="true" />
          {tc("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
