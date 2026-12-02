import { useMemo, useState } from "react";
import { useListReturn } from "@/hooks/use-list-return";
import { useTranslations } from "use-intl";
import { DocFormHeader } from "@/components/share/doc-form-header";
import { toast } from "sonner";
import { ArrowRight, Check, ClipboardCheck, ScanLine } from "lucide-react";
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
import { mapPoDetailToItems } from "../grn-item-table";
import { GrnPoSelectList } from "../grn-po-select-list";
import { pickSelectedPos } from "../grn-po-usable";
import { applyOcrToItems, ocrSelection } from "./apply-ocr-result";
import type { OcrMatchResponse } from "./grn-ocr.types";
import { OcrResultBanner } from "./ocr-result-banner";
import { ScanDeliveryNoteDialog } from "./scan-delivery-note-dialog";
import { StepSelectVendor } from "./step-select-vendor";

type Step = 1 | 2 | 3;

const LAST_STEP: Step = 3;

/** license add-on ของขั้นสแกน — gateway บังคับเส้น ocr-match เอง ฝั่งนี้แค่ซ่อนขั้น */
const GRN_OCR_FEATURE = "ai.grn_ocr";

const STEPS: ReadonlyArray<{
  readonly step: Step;
  readonly labelKey: "wizardVendorTitle" | "wizardScanTitle" | "wizardPoTitle";
}> = [
  { step: 1, labelKey: "wizardVendorTitle" },
  { step: 2, labelKey: "wizardScanTitle" },
  { step: 3, labelKey: "wizardPoTitle" },
];

const GRN_LIST_PATH = "/procurement/goods-receive-note";
const GRN_NEW_PATH = `${GRN_LIST_PATH}/new?doc_type=purchase_order`;
const COMPLETED_INDICATOR = <Check className="size-3" aria-hidden="true" />;

/**
 * สร้างใบรับสินค้าจากใบสั่งซื้อ — หน้าเต็ม 3 ขั้น (ผู้ขาย → สแกนใบส่งของ → ใบสั่งซื้อ) (ทรงเดียวกับ wizard ของใบสั่งซื้อ)
 *
 * ขั้นสแกนขายเป็น add-on (`ai.grn_ocr`) — BU ที่ไม่มี license เห็นแค่ 2 ขั้น (ผู้ขาย → ใบสั่งซื้อ)
 * โดยค่า `step` ภายในยังเป็น 1/3 เหมือนเดิม เลขบนแถบใช้ลำดับที่แสดงแทน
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
  const visibleSteps = canScan ? STEPS : STEPS.filter((s) => s.step !== 2);

  const [step, setStep] = useState<Step>(1);
  const [vendor, setVendor] = useState<VendorForGrn | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // ผลสแกนใบส่งของ — เป็นของผู้ขายคนเดียว: เปลี่ยนผู้ขาย/กดข้าม = ล้างทิ้ง
  const [ocr, setOcr] = useState<OcrMatchResponse | null>(null);
  const [scanOpen, setScanOpen] = useState(false);

  const { data, isLoading } = usePurchaseOrderForGrnByVendor(
    vendor?.vendor_id ?? "",
  );
  const poList = useMemo(() => data?.data ?? [], [data]);

  // "ของค้าง" = เลือกอะไรไปแล้วก็นับ ตั้งแต่ผู้ขาย — ไม่ใช่รอจนติ๊กรายการ
  const isDirty = !!vendor || selected.size > 0 || !!ocr;
  const discard = useDiscardConfirm({ isDirty });
  // ปุ่มยกเลิกกับลูกศรย้อนกลับเรียก navigate() ตรง ๆ ซึ่ง useNavigationGuard
  // ดักไม่ได้ (ดักแค่คลิกลิงก์กับปุ่ม Back ของเบราว์เซอร์)
  const handleCancel = () => discard.confirm(() => toList());
  const navGuard = useNavigationGuard(isDirty);

  // ป้าย/คำเตือนเกินยอดในรายการ PO — คิดจากบรรทัด PO ทั้งหมด (ไม่ขึ้นกับการติ๊ก)
  // ตอนยืนยันจะคิดซ้ำจากรายการที่เลือกจริง
  const ocrView = useMemo(() => {
    if (!ocr) return undefined;
    const allItems = poList.flatMap(
      (po) =>
        po.po_detail?.flatMap((d) => mapPoDetailToItems(d, po.id, po.po_no)) ??
        [],
    );
    const applied = applyOcrToItems(allItems, poList, ocr);
    return {
      byDetail: new Map(ocr.lines.map((l) => [l.po_detail_id, l] as const)),
      overByDetail: applied.overByDetail,
      aiQtyByRow: applied.aiQtyByRow,
    };
  }, [poList, ocr]);

  const handleSelectVendor = (next: VendorForGrn) => {
    // เปลี่ยนผู้ขาย = รายการที่ติ๊กไว้และผลสแกนเป็นของผู้ขายเดิมทั้งหมด ล้างทิ้ง
    if (next.vendor_id !== vendor?.vendor_id) {
      setSelected(new Set());
      setOcr(null);
    }
    setVendor(next);
  };

  const handleScanResult = (result: OcrMatchResponse) => {
    setOcr(result);
    setSelected(ocrSelection(poList, result));
    setStep(3);
  };

  const handleScanSkip = () => {
    // ข้ามหลังเคยสแกน = กลับ flow เดิม: ทิ้งผลสแกนและการติ๊กอัตโนมัติจากผลนั้น
    if (ocr) setSelected(new Set());
    setOcr(null);
    setStep(3);
  };

  const handleStepChange = (value: number) => {
    // ไม่มี license สแกน = ขั้น 2 ไม่มีอยู่จริง (ไม่ render trigger แต่กันไว้อีกชั้น)
    if (!canScan && value === 2) return;
    // ถอยกลับได้เสมอ ส่วนเดินหน้าต้องมีผู้ขายก่อน
    if (value <= step || vendor)
      setStep(Math.min(LAST_STEP, Math.max(1, value)) as Step);
  };

  const handleConfirm = () => {
    const result = pickSelectedPos(poList, selected);
    if (result.length === 0 || !vendor) return;

    const first = result[0];
    // กัน PO ต่างสกุลเงินถูกยัดเข้าใบเดียวด้วยเรตของ PO ใบแรก (พังเงียบ)
    if (result.some((po) => po.currency_id !== first.currency_id)) {
      // เลือกได้แต่ทำต่อไม่ได้ = เตือนให้เลือกใหม่ ไม่ใช่ระบบพัง → warning
      toast.warning(t("mixedCurrencyError"));
      return;
    }

    const baseItems = result.flatMap(
      (po) =>
        po.po_detail?.flatMap((d) => mapPoDetailToItems(d, po.id, po.po_no)) ??
        [],
    );
    // คิดซ้ำจากรายการที่เลือกจริง — ผู้ใช้อาจติ๊ก/ยกเลิกเองหลังผล AI
    const applied = ocr ? applyOcrToItems(baseItems, result, ocr) : null;

    setSessionItem("grn-wizard-data", {
      vendorId: vendor.vendor_id,
      vendorName: vendor.vendor_name,
      currencyId: first.currency_id,
      currencyCode: first.currency_code,
      exchangeRate: first.exchange_rate,
      items: applied ? applied.items : baseItems,
      ...(ocr &&
        applied && {
          ocr: {
            // '' = ผู้ขายไม่มีบรรทัดค้างรับจึงไม่มีไฟล์ — ฟอร์มต้องไม่ส่งไปผูก
            fileToken: ocr.file_token,
            docNo: ocr.document.doc_no ?? null,
            docDate: ocr.document.doc_date ?? null,
            aiQtyByRow: applied.aiQtyByRow,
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
          selected.size > 0 && (
            <Badge className="tabular-nums">
              {t("nSelected", { count: selected.size })}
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
            {visibleSteps.map(({ step: s, labelKey }, i, arr) => (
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
          {canScan && (
            <StepperContent value={2}>
              <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-3">
                <Button size="sm" onClick={() => setScanOpen(true)}>
                  <ScanLine aria-hidden="true" />
                  {t("scanButton")}
                </Button>
                <Button variant="outline" size="sm" onClick={handleScanSkip}>
                  {t("scanSkip")}
                </Button>
              </div>
              <ScanDeliveryNoteDialog
                open={scanOpen}
                onOpenChange={setScanOpen}
                vendorId={vendor?.vendor_id ?? ""}
                poIds={pickSelectedPos(poList, selected).map((po) => po.id)}
                onResult={handleScanResult}
              />
            </StepperContent>
          )}
          <StepperContent value={3}>
            <div className="space-y-3">
              {ocr && (
                <OcrResultBanner ocr={ocr} vendorName={vendor?.vendor_name} />
              )}
              <GrnPoSelectList
                poList={poList}
                isLoading={isLoading}
                selected={selected}
                onChange={setSelected}
                ocr={ocrView}
              />
            </div>
          </StepperContent>
        </StepperPanel>
      </Stepper>

      <footer className="glass-bar bg-background/95 supports-backdrop-filter:bg-background/80 sticky bottom-0 flex items-center justify-between py-3 backdrop-blur">
        <Button variant="outline" size="sm" onClick={handleCancel}>
          {tc("cancel")}
        </Button>
        <div className="flex gap-2">
          {step > 1 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setStep(step === 3 && !canScan ? 1 : ((step - 1) as Step))
              }
            >
              {tc("back")}
            </Button>
          )}
          {/* ขั้น 2 (สแกน) ไม่มีปุ่ม Next — ปุ่มหลักคือ "สแกน" ในขั้นเอง */}
          {step === 1 && (
            <Button
              size="sm"
              onClick={() => setStep(canScan ? 2 : 3)}
              disabled={!vendor}
            >
              {tc("next")}
              <ArrowRight aria-hidden="true" />
            </Button>
          )}
          {step === LAST_STEP && (
            <Button
              size="sm"
              onClick={handleConfirm}
              disabled={selected.size === 0}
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
