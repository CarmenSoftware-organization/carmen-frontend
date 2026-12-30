import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { DocumentFile } from "@/types/document";
import { DocumentPreviewPane } from "./document-preview-view";

interface DocumentPreviewDialogProps {
  readonly doc: DocumentFile | null;
  readonly onClose: () => void;
  readonly onDelete: (doc: DocumentFile) => void;
  readonly canDelete: boolean;
  readonly deleteDisabled?: boolean;
  readonly deleteDisabledTitle?: string;
}

/**
 * เปิดดูไฟล์จากตาราง icon หรือการ์ดบนมือถือโดยไม่ออกจากรายการ — ปิดแล้วกลับมาที่เดิม
 * (มุมมอง preview มีไว้ไล่ดูหลายไฟล์ต่อกัน)
 */
export function DocumentPreviewDialog({
  doc,
  onClose,
  ...pane
}: DocumentPreviewDialogProps) {
  return (
    <Dialog open={!!doc} onOpenChange={(open) => !open && onClose()}>
      {doc && (
        <DialogContent
          aria-describedby={undefined}
          // ปุ่มแรกที่กดได้ตอนไฟล์ยังโหลดคือ "ลบ" — โฟกัสที่กล่องแทน กด Enter พลาดจะได้ไม่เจอลบ
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          className="flex h-[85dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl"
        >
          <DialogHeader className="border-b px-4 py-3 pr-12">
            <DialogTitle className="text-left break-all">
              {doc.originalName}
            </DialogTitle>
          </DialogHeader>
          <div className="grid min-h-0 flex-1">
            <DocumentPreviewPane doc={doc} hideTitle {...pane} />
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
