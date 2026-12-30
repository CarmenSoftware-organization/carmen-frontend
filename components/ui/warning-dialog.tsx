import { AlertTriangle } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface WarningDialogProps {
  readonly open: boolean;
  readonly title?: string;
  readonly description: string;
  readonly confirmLabel?: string;
  readonly onConfirm: () => void;
}

export function WarningDialog({
  open,
  title = "Warning",
  description,
  confirmLabel = "Go Back",
  onConfirm,
}: WarningDialogProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <div className="text-warning-ink flex items-center gap-2">
            <AlertTriangle className="size-5" aria-hidden="true" />
            <AlertDialogTitle className="text-warning-ink">
              {title}
            </AlertDialogTitle>
          </div>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex! justify-center!">
          <AlertDialogAction
            // ใช้ variant ไม่ใส่สีผ่าน className — class ของปุ่มต่อกันโดยไม่ผ่าน twMerge
            // text-black แพ้ text-primary-foreground ได้ตัวขาวบนส้ม
            variant="warning"
            className="font-semibold"
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
