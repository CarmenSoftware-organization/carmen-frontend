import { useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { useBuCode } from "@/hooks/use-bu-code";
import { ApiError } from "@/lib/api-error";
import { httpClient } from "@/lib/http-client";
import {
  AttachmentsPanel,
  type AttachmentsPanelState,
} from "@/routes/accounting/shared/attachments-panel";
import type { ApAttachment, ApLiveAttachment } from "@/types/accounts-payable";
import { useSyncAssetDisposalAttachments } from "./use-asset-disposal";

/**
 * ไฟล์แนบของใบจำหน่าย — บันทึกทันทีทุกการเพิ่ม/ลบ ไม่รอปุ่ม Save
 * เพราะหลักฐาน (ใบเสร็จจากผู้ซื้อ ฯลฯ) อาจมาหลังใบถูกส่งอนุมัติหรือ post แล้ว
 */
export function AssetDisposalAttachments({
  disposalId,
  attachments,
  editable,
}: {
  readonly disposalId?: string;
  readonly attachments: readonly ApAttachment[];
  readonly editable: boolean;
}) {
  const t = useTranslations("accounting.assetDisposal.attachments");
  const tc = useTranslations("commentSheet");
  const bu = useBuCode();
  const sync = useSyncAssetDisposalAttachments();
  const [uploading, setUploading] = useState<{ key: string; file: File }[]>([]);

  if (!disposalId)
    return <p className="text-muted-foreground text-xs">{t("saveFirst")}</p>;

  const upload = async (file: File): Promise<ApLiveAttachment> => {
    const body = new FormData();
    body.append("file", file);
    const response = await httpClient.post(
      `${API_ENDPOINTS.DOCUMENTS(bu!)}/upload`,
      body,
    );
    if (!response.ok) throw await ApiError.from(response, tc("uploadFailed"));
    const json = await response.json();
    const data = json?.data ?? json;
    if (typeof data?.fileToken !== "string" || !data.fileToken.trim())
      throw new Error(tc("uploadFailed"));
    return {
      originalName: file.name,
      fileToken: data.fileToken,
      contentType: file.type || "application/octet-stream",
    };
  };

  const add = async (files: readonly File[]) => {
    if (!files.length || !bu) return;
    const entries = files.map((file) => ({ key: crypto.randomUUID(), file }));
    setUploading((current) => [...current, ...entries]);
    try {
      const uploaded: ApLiveAttachment[] = [];
      try {
        for (const entry of entries) uploaded.push(await upload(entry.file));
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : tc("uploadFailed"),
        );
        return;
      }
      // useApiMutation แสดง toast ความผิดพลาดของการบันทึกเอง
      await sync
        .mutateAsync({
          id: disposalId,
          attachments: [...attachments, ...uploaded],
        })
        .catch(() => undefined);
    } finally {
      const keys = new Set<string>(entries.map((entry) => entry.key));
      setUploading((current) => current.filter((e) => !keys.has(e.key)));
    }
  };

  const state: AttachmentsPanelState = {
    attachments,
    files: uploading,
    add: (files) => void add(files),
    remove: (index) =>
      sync.mutate({
        id: disposalId,
        attachments: attachments.filter((_, i) => i !== index),
      }),
    removePending: () => undefined,
  };

  return (
    <AttachmentsPanel
      state={state}
      editable={editable}
      disabled={sync.isPending || uploading.length > 0}
      hint={t("hint")}
    />
  );
}
