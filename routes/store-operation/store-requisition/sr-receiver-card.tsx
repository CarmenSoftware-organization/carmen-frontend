import { useState } from "react";
import { useTranslations } from "use-intl";
import { CompactSection } from "@/components/share/compact-section";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import type { SrReceiver, StoreRequisition } from "@/types/store-requisition";

/** ผู้รับของที่เซ็นตอนจ่าย (อ่านอย่างเดียว) — ไม่มีผู้เซ็น = ไม่แสดงการ์ด */
export function SrReceiverCard({
  storeRequisition,
}: {
  readonly storeRequisition?: StoreRequisition;
}) {
  const t = useTranslations("storeOperation.storeRequisition");
  const receivers = storeRequisition?.receivers ?? [];
  if (receivers.length === 0) return null;

  // issue_by มีแค่ id — ชื่อผู้จ่ายอยู่ใน history รายการล่าสุดของคนเดียวกัน
  const issuerName = storeRequisition?.workflow_history?.findLast(
    (entry) => entry.user?.id === storeRequisition.issue_by?.id,
  )?.user?.name;

  return (
    <CompactSection
      first
      title={t("receivedBy")}
      description={issuerName && t("issuedBy", { name: issuerName })}
    >
      <ul className="flex flex-wrap gap-3">
        {receivers.map((receiver, index) => (
          <ReceiverItem key={`${index}-${receiver.name}`} receiver={receiver} />
        ))}
      </ul>
    </CompactSection>
  );
}

function ReceiverItem({ receiver }: { readonly receiver: SrReceiver }) {
  const t = useTranslations("storeOperation.storeRequisition");
  const { dateTimeFormat } = useProfile();
  // เก็บ url ที่พัง ไม่ใช่ boolean — ลิงก์อายุ 1 ชั่วโมง ลิงก์ใหม่หลัง refetch ต้องได้ลองโหลดอีกครั้ง
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = receiver.signature_url;

  return (
    <li className="w-44 space-y-1.5 text-xs">
      {url && url !== failedUrl && (
        <div className="rounded-lg border bg-white p-1.5">
          <img
            src={url}
            alt={t("signatureOf", { name: receiver.name })}
            className="h-16 w-full object-contain"
            onError={() => setFailedUrl(url)}
          />
        </div>
      )}
      <p className="font-semibold break-words">{receiver.name}</p>
      <p className="text-muted-foreground tabular-nums">
        {formatDate(receiver.signed_at, dateTimeFormat)}
      </p>
    </li>
  );
}
