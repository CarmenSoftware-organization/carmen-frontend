import { useMemo, useState } from "react";
import { useListReturn } from "@/hooks/use-list-return";
import { useTranslations } from "use-intl";
import { DocFormHeader } from "@/components/share/doc-form-header";
import { toast } from "sonner";
import { ArrowRight, Check, ClipboardCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DiscardDialog } from "@/components/ui/discard-dialog";
import {
  Stepper,
  StepperContent,
  StepperIndicator,
  StepperItem,
  StepperNav,
  StepperPanel,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from "@/components/ui/stepper";
import { useDiscardConfirm } from "@/hooks/use-discard-confirm";
import { useLicense } from "@/hooks/use-license";
import { useNavigationGuard } from "@/hooks/use-navigation-guard";
import { setSessionItem } from "@/lib/safe-storage";
import { usePurchaseOrderForGrnByVendor } from "../../shared/use-purchase-order";
import type { VendorForGrn } from "@/types/purchase-order";
import { applyOcrToItems } from "./apply-ocr-result";
import type { OcrMatchResponse } from "./grn-ocr.types";
import { ScanDeliveryNoteDialog } from "./scan-delivery-note-dialog";
import {
  buildReviewRows,
  groupByProduct,
  reallocateOcr,
  rowsToConfirm,
  type Edits,
  type ReviewLine,
  type RowEdit,
} from "./review-model";
import { StepReviewItems } from "./step-review-items";
import { StepSelectPo } from "./step-select-po";
import { StepSelectVendor } from "./step-select-vendor";

type Step = 1 | 2 | 3;

/** license add-on ของปุ่มสแกน — gateway บังคับเส้น ocr-match เอง ฝั่งนี้แค่ซ่อนปุ่ม */
const GRN_OCR_FEATURE = "ai.grn_ocr";

const STEPS: ReadonlyArray<{
  readonly step: Step;
  readonly labelKey:
    "wizardVendorTitle" | "wizardSelectPoTitle" | "wizardReviewTitle";
}> = [
  { step: 1, labelKey: "wizardVendorTitle" },
  { step: 2, labelKey: "wizardSelectPoTitle" },
  { step: 3, labelKey: "wizardReviewTitle" },
];

const GRN_LIST_PATH = "/procurement/goods-receive-note";
const GRN_NEW_PATH = `${GRN_LIST_PATH}/new?doc_type=purchase_order`;
const COMPLETED_INDICATOR = <Check className="size-3" aria-hidden="true" />;

const poKeyOf = (ids: ReadonlySet<string>) => [...ids].sort().join();

/**
 * สร้างใบรับสินค้าจากใบสั่งซื้อ — หน้าเต็ม 3 ขั้น (ผู้ขาย → เลือก PO → รายการรับ)
 * ทรงเดียวกับ wizard ของใบสั่งซื้อ
 *
 * ขั้นเลือก PO เลือกที่ระดับหัวเอกสาร ขั้นรายการจัดตามสินค้าและเทยอดลงบรรทัด PO
 * ตามลำดับ delivery date · สแกนใบส่งของเป็น dialog ในขั้นรายการ (ปุ่มซ่อนถ้าไม่มี
 * license `ai.grn_ocr`) · แถวและกลุ่มทั้งหมดคิดสดจากข้อมูล PO + ผลสแกน + ค่าที่แก้
 * ไม่เก็บเป็น state
 *
 * หน้านี้ไม่สร้างเอกสารเอง แค่ประกอบของที่เลือกไว้ส่งต่อให้ฟอร์มใบรับสินค้าผ่าน
 * sessionStorage แล้วพาไปหน้า `/new` — เหตุผลที่ไม่ส่งผ่าน state ของ router คือ
 * ฟอร์มต้องรอดจากการรีเฟรชหน้าด้วย (ดู grn-form.tsx ที่เคลียร์คีย์นี้ตอน unmount)
 */
export function FromPoContent() {
  const { toList, returnState } = useListReturn(GRN_LIST_PATH);
  const t = useTranslations("procurement.goodsReceiveNote");
  const tc = useTranslations("common");

  const { isLicensed } = useLicense();
  const canScan = isLicensed(GRN_OCR_FEATURE);

  const [step, setStep] = useState<Step>(1);
  const [vendor, setVendor] = useState<VendorForGrn | null>(null);
  // po.id ที่เลือกในขั้น 2
  const [selectedPoIds, setSelectedPoIds] = useState<Set<string>>(new Set());
  // บรรทัดจาก PO อื่นที่ผู้ใช้เพิ่มเข้ามารับในขั้น 3
  const [addedDetailIds, setAddedDetailIds] = useState<Set<string>>(new Set());
  const [edits, setEdits] = useState<Edits>({});
  // ผลสแกนใบส่งของ — เป็นของผู้ขายและชุด PO ตอนสแกนเท่านั้น
  const [ocr, setOcr] = useState<OcrMatchResponse | null>(null);
  const [ocrPoKey, setOcrPoKey] = useState<string | null>(null);
  const [scanOpen, setScanOpen] = useState(false);

  const { data, isLoading } = usePurchaseOrderForGrnByVendor(
    vendor?.vendor_id ?? "",
  );
  const poList = useMemo(() => data?.data ?? [], [data]);

  const selectedPos = useMemo(
    () => poList.filter((po) => selectedPoIds.has(po.id)),
    [poList, selectedPoIds],
  );

  // ทุก detail ของ PO ที่เลือก ∪ บรรทัดที่เพิ่มเอง (การกรองใช้ได้/ไม่ได้อยู่ใน review-model)
  const detailIds = useMemo(() => {
    const ids = new Set(addedDetailIds);
    for (const po of selectedPos) for (const d of po.po_detail) ids.add(d.id);
    return ids;
  }, [selectedPos, addedDetailIds]);

  // กติกา: บรรทัดใน addedDetailIds ไม่เข้า reallocateOcr — ยอดมาจาก fillShortfall/ที่แก้เองเท่านั้น
  const allocated = useMemo(() => {
    if (!ocr) return null;
    const ids = new Set(
      selectedPos.flatMap((po) => po.po_detail.map((d) => d.id)),
    );
    return reallocateOcr(poList, ids, ocr);
  }, [ocr, poList, selectedPos]);

  const rows = useMemo(
    () => buildReviewRows(poList, detailIds, allocated, edits),
    [poList, detailIds, allocated, edits],
  );
  const groups = useMemo(
    () => groupByProduct(poList, detailIds, rows, allocated),
    [poList, detailIds, rows, allocated],
  );
  const confirmItems = useMemo(() => rowsToConfirm(rows), [rows]);

  const isDirty = !!vendor;
  const discard = useDiscardConfirm({ isDirty });
  // ปุ่มยกเลิกกับลูกศรย้อนกลับเรียก navigate() ตรง ๆ ซึ่ง useNavigationGuard
  // ดักไม่ได้ (ดักแค่คลิกลิงก์กับปุ่ม Back ของเบราว์เซอร์)
  const handleCancel = () => discard.confirm(() => toList());
  const navGuard = useNavigationGuard(isDirty);

  const handleSelectVendor = (next: VendorForGrn) => {
    // เปลี่ยนผู้ขาย = ทุกอย่างที่เลือก/แก้/สแกนไว้เป็นของผู้ขายเดิม ล้างทิ้ง
    if (next.vendor_id !== vendor?.vendor_id) {
      setSelectedPoIds(new Set());
      setAddedDetailIds(new Set());
      setEdits({});
      setOcr(null);
      setOcrPoKey(null);
    }
    setVendor(next);
  };

  const handleScanResult = (result: OcrMatchResponse) => {
    setOcr(result);
    setOcrPoKey(poKeyOf(selectedPoIds));
    // ผลสแกนใหม่เป็นตัวกำหนดยอดรับ — ทิ้งยอดรับที่แก้เองไว้ (คง FOC)
    setEdits((prev) =>
      Object.fromEntries(
        Object.entries(prev).map(([k, e]) => [
          k,
          { ...e, received_qty: undefined },
        ]),
      ),
    );
  };

  const handleEdit = (rowKey: string, edit: RowEdit) =>
    setEdits((prev) => ({ ...prev, [rowKey]: { ...prev[rowKey], ...edit } }));

  const handleAddLine = (line: ReviewLine, prefill: Edits) => {
    setAddedDetailIds((prev) => new Set(prev).add(line.detail.id));
    setEdits((prev) => {
      const next = { ...prev };
      for (const [k, e] of Object.entries(prefill))
        next[k] = { ...next[k], ...e };
      return next;
    });
  };

  /** ขั้น 2 → 3 — คืน false ถ้าไปไม่ได้ */
  const goToReview = (): boolean => {
    if (selectedPos.length === 0) return false;
    // กัน PO ต่างสกุลเงินถูกยัดเข้าใบเดียวด้วยเรตของ PO ใบแรก (พังเงียบ)
    if (
      selectedPos.some((po) => po.currency_id !== selectedPos[0].currency_id)
    ) {
      // เลือกได้แต่ทำต่อไม่ได้ = เตือนให้เลือกใหม่ ไม่ใช่ระบบพัง → warning
      toast.warning(t("mixedCurrencyError"));
      return false;
    }
    // บรรทัดที่เพิ่มเองซึ่งตอนนี้ PO ของมันถูกเลือกอยู่แล้ว = ซ้ำ ตัดทิ้ง
    const selectedDetailIds = new Set(
      selectedPos.flatMap((po) => po.po_detail.map((d) => d.id)),
    );
    const nextAdded = new Set(
      [...addedDetailIds].filter((id) => !selectedDetailIds.has(id)),
    );
    const nextIds = new Set([...selectedDetailIds, ...nextAdded]);
    if (nextAdded.size !== addedDetailIds.size) setAddedDetailIds(nextAdded);
    setEdits((prev) => {
      const entries = Object.entries(prev).filter(([k]) =>
        nextIds.has(k.split("|")[0]),
      );
      return entries.length === Object.keys(prev).length
        ? prev
        : Object.fromEntries(entries);
    });
    if (ocr && ocrPoKey !== poKeyOf(selectedPoIds)) {
      setOcr(null);
      setOcrPoKey(null);
      toast.info(t("scanClearedPoChanged"));
    }
    setStep(3);
    return true;
  };

  const handleNext = () => {
    if (step === 1) setStep(2);
    else if (step === 2) goToReview();
  };

  const handleStepChange = (value: number) => {
    // ถอยกลับได้เสมอ ส่วนเดินหน้าต้องมีผู้ขายก่อน
    if (value <= step) setStep(Math.max(1, value) as Step);
    else if (vendor) {
      if (value === 2) setStep(2);
      else if (value === 3) goToReview();
    }
  };

  /** ข้าม wizard หลังเลือกผู้ขาย — ไปฟอร์มเปล่าที่ใส่ผู้ขายไว้แล้ว ไม่มีรายการ
   * ไม่ส่งสกุลเงิน (ยังไม่รู้จาก PO) ฟอร์มจึงไม่ล็อกช่องสกุลเงิน ผู้ใช้เพิ่มบรรทัด
   * จาก PO ต่อในฟอร์มได้ */
  const handleSkip = () => {
    if (!vendor) return;
    setSessionItem("grn-wizard-data", {
      vendorId: vendor.vendor_id,
      vendorName: vendor.vendor_name,
    });
    navGuard.leave(GRN_NEW_PATH, returnState?.state);
  };

  const handleConfirm = () => {
    if (confirmItems.length === 0 || !vendor || selectedPos.length === 0)
      return;
    const first = selectedPos[0];

    // aiQtyByRow ฐานเดียวกับแถวที่เทตามลำดับ — ให้ป้าย AI ในฟอร์มทำงานต่อ
    const aiQtyByRow = allocated
      ? applyOcrToItems(
          buildReviewRows(poList, detailIds, null, {}),
          poList,
          allocated,
        ).aiQtyByRow
      : null;

    setSessionItem("grn-wizard-data", {
      vendorId: vendor.vendor_id,
      vendorName: vendor.vendor_name,
      currencyId: first.currency_id,
      currencyCode: first.currency_code,
      exchangeRate: first.exchange_rate,
      items: confirmItems,
      ...(ocr &&
        aiQtyByRow && {
          ocr: {
            // '' = ผู้ขายไม่มีบรรทัดค้างรับจึงไม่มีไฟล์ — ฟอร์มต้องไม่ส่งไปผูก
            fileToken: ocr.file_token,
            docNo: ocr.document.doc_no ?? null,
            docDate: ocr.document.doc_date ?? null,
            aiQtyByRow,
          },
        }),
    });
    // ไปหน้าฟอร์มด้วย leave() ไม่ใช่ navigate() — guard ยังถืออยู่และ sentinel
    // ของมันอยู่บนสุด push ทับแล้วจะโดน history.back() ของ teardown ดึงกลับมา
    // ที่ wizard ทันที (= กด confirm แล้วหน้าไม่ไปไหน)
    navGuard.leave(GRN_NEW_PATH, returnState?.state);
  };

  return (
    <div className="flex flex-col gap-4 p-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <DocFormHeader
        flush
        title={t("fromPo")}
        subtitle={t("fromPoDesc")}
        onBack={handleCancel}
        badges={
          selectedPoIds.size > 0 && (
            <Badge className="tabular-nums">
              {t("nSelected", { count: selectedPoIds.size })}
            </Badge>
          )
        }
      />

      <Stepper
        value={step}
        onValueChange={handleStepChange}
        indicators={{ completed: COMPLETED_INDICATOR }}
      >
        {/* แถบขั้นตอนกว้างเท่าที่มันต้องใช้ ไม่กางเต็มจอ — StepperNav บังคับ
            w-full ของตัวเองไว้ด้วย data-variant ซึ่งชนะ class ที่ส่งเข้าไป
            เลยต้องคุมความกว้างจากกล่องข้างนอกแทน · max-w-full กันจอแคบล้น */}
        <div className="mx-auto w-96 max-w-full">
          <StepperNav>
            {STEPS.map(({ step: s, labelKey }, i, arr) => (
              <StepperItem key={s} step={s}>
                <StepperTrigger className="flex-col gap-1">
                  <StepperIndicator>{i + 1}</StepperIndicator>
                  <StepperTitle className="text-micro-legal font-semibold">
                    {t(labelKey)}
                  </StepperTitle>
                </StepperTrigger>
                {i < arr.length - 1 && (
                  <StepperSeparator className="group-data-[state=completed]/step:bg-primary" />
                )}
              </StepperItem>
            ))}
          </StepperNav>
        </div>
        <StepperPanel className="mt-4">
          <StepperContent value={1}>
            <StepSelectVendor
              vendorId={vendor?.vendor_id ?? ""}
              onSelect={handleSelectVendor}
            />
          </StepperContent>
          <StepperContent value={2}>
            <StepSelectPo
              poList={poList}
              isLoading={isLoading}
              selected={selectedPoIds}
              onChange={setSelectedPoIds}
            />
          </StepperContent>
          <StepperContent value={3}>
            <StepReviewItems
              groups={groups}
              ocr={ocr}
              vendorName={vendor?.vendor_name}
              canScan={canScan}
              onScan={() => setScanOpen(true)}
              onEdit={handleEdit}
              onAddLine={handleAddLine}
              allPos={poList}
              detailIds={detailIds}
            />
            <ScanDeliveryNoteDialog
              open={scanOpen}
              onOpenChange={setScanOpen}
              vendorId={vendor?.vendor_id ?? ""}
              poIds={selectedPos.map((po) => po.id)}
              onResult={handleScanResult}
            />
          </StepperContent>
        </StepperPanel>
      </Stepper>

      <footer className="glass-bar bg-background/95 supports-backdrop-filter:bg-background/80 sticky bottom-0 flex items-center justify-between py-3 backdrop-blur">
        <Button variant="outline" size="sm" onClick={handleCancel}>
          {tc("cancel")}
        </Button>
        <div className="flex gap-2">
          {step === 1 && vendor && (
            <Button variant="ghost" size="sm" onClick={handleSkip}>
              {t("wizardSkip")}
            </Button>
          )}
          {step > 1 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStep((step - 1) as Step)}
            >
              {tc("back")}
            </Button>
          )}
          {step < 3 && (
            <Button
              size="sm"
              onClick={handleNext}
              disabled={step === 1 ? !vendor : selectedPos.length === 0}
            >
              {tc("next")}
              <ArrowRight aria-hidden="true" />
            </Button>
          )}
          {step === 3 && (
            <Button
              size="sm"
              onClick={handleConfirm}
              disabled={confirmItems.length === 0}
            >
              <ClipboardCheck aria-hidden="true" />
              {tc("confirm")}
            </Button>
          )}
        </div>
      </footer>

      <DiscardDialog {...discard.dialogProps} variant="warning" />

      {/* ตัวเดียวกันแต่คนละต้นทาง — อันนี้ของคลิกลิงก์ใน sidebar กับปุ่ม Back
          ของเบราว์เซอร์ ซึ่ง useNavigationGuard ดักไว้ให้ */}
      <DiscardDialog
        open={navGuard.isOpen}
        onOpenChange={(o) => {
          if (!o) navGuard.cancel();
        }}
        onConfirm={navGuard.confirm}
        onCancel={navGuard.cancel}
        variant="warning"
      />
    </div>
  );
}
