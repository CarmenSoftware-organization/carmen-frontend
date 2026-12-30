import { useListReturn } from "@/hooks/use-list-return";
import { useTranslations } from "use-intl";
import { summarizeVariance } from "../shared/variance-summary";
import { toast } from "sonner";
import { useSubmitPhysicalCount } from "../shared/use-physical-count";
import type {
  PhysicalCountData,
  PhysicalCountDetail,
} from "@/types/physical-count";
import { ReviewComponent } from "../shared/review-component";
import { PERMISSIONS } from "@/constant/permissions";
import { useWriteGate } from "../shared/use-write-gate";

interface PcReviewComponentProps {
  readonly physicalCountReview: PhysicalCountData;
}

export function PcReviewComponent({
  physicalCountReview,
}: PcReviewComponentProps) {
  const t = useTranslations("inventoryManagement.physicalCount");
  const { toList } = useListReturn("/inventory-management/physical-count");
  const submitPhysicalCount = useSubmitPhysicalCount(physicalCountReview.id);
  // ส่งผลการนับ = PATCH …/submit → ต้องมี update
  const submitGate = useWriteGate(
    PERMISSIONS.inventory_management.physical_count.update,
  );

  const { matches, variances, overages, shortages, varianceItems } =
    summarizeVariance(physicalCountReview.details, {
      getDiff: (d) => d.diff_qty,
      // แถวที่ยังไม่ได้นับ ไม่ใช่ "ตรง" — นับรวมเข้าไปคือรายงานว่านับครบแล้วทั้งที่ยังไม่ครบ
      isCounted: (d) => d.actual_qty != null,
    });

  const handleSubmit = () => {
    if (submitGate.block()) return;
    submitPhysicalCount.mutate(
      { doc_version: physicalCountReview.doc_version },
      {
        onSuccess: () => {
          toast.success(t("reviewSubmitSuccess"));
          toList();
        },
      },
    );
  };

  return (
    <ReviewComponent<PhysicalCountDetail>
      translationNamespace="inventoryManagement.physicalCount"
      locationCode={physicalCountReview.location_code}
      locationName={physicalCountReview.location_name}
      matches={matches}
      variances={variances}
      overages={overages}
      shortages={shortages}
      varianceItems={varianceItems}
      getSystemQty={(d) => d.on_hand_qty}
      getActualQty={(d) => d.actual_qty ?? null}
      getVariance={(d) => d.diff_qty}
      getUnitName={(d) => d.inventory_unit_name}
      onBack={() => toList()}
      onSubmit={handleSubmit}
      isSubmitting={submitPhysicalCount.isPending}
      submitDenied={submitGate.denied}
      submitLabel={t("submitPhysicalCount")}
      submittingLabel={t("reviewSubmitting")}
    />
  );
}
