import { Check } from "lucide-react";
import { useTranslations } from "use-intl";
import {
  Stepper,
  StepperIndicator,
  StepperItem,
  StepperNav,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from "@/components/ui/stepper";

export type TemplateStep = 1 | 2;

const STEPS: ReadonlyArray<{
  readonly step: TemplateStep;
  readonly labelKey: "stepSelectTemplate" | "stepSetQty";
}> = [
  { step: 1, labelKey: "stepSelectTemplate" },
  { step: 2, labelKey: "stepSetQty" },
];

const COMPLETED_INDICATOR = <Check className="size-3" aria-hidden="true" />;

interface TemplateStepNavProps {
  readonly step: TemplateStep;
  /** กดขั้นก่อนหน้าเพื่อย้อน — ขั้นถัดไปต้องผ่านการเลือกเทมเพลต กดข้ามไม่ได้ */
  readonly onBack: () => void;
}

/**
 * แถบขั้นตอนของการสร้าง PR จากเทมเพลต — หน้าตาและพฤติกรรมเดียวกับ PO จาก PR
 * (ฟอร์ม PR ที่เปิดหลังกด Next เป็นอีกหน้า ไม่นับเป็นขั้นที่ 3 แบบเดียวกับ PO จาก PR)
 * แต่ละขั้นมีหัวของตัวเอง แถบนี้จึงเป็นแค่ nav ไม่ห่อเนื้อหา
 */
export function TemplateStepNav({ step, onBack }: TemplateStepNavProps) {
  const t = useTranslations("procurement.purchaseRequest");
  return (
    <Stepper
      value={step}
      onValueChange={(value) => {
        if (value < step) onBack();
      }}
      indicators={{ completed: COMPLETED_INDICATOR }}
    >
      {/* กว้างเท่าที่ต้องใช้ — StepperNav บังคับ w-full ของตัวเอง เลยคุมจากกล่องนอก */}
      <div className="mx-auto w-96 max-w-full">
        <StepperNav>
          {STEPS.map(({ step: s, labelKey }, i, arr) => (
            <StepperItem key={s} step={s}>
              <StepperTrigger className="flex-col gap-1">
                <StepperIndicator>{s}</StepperIndicator>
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
    </Stepper>
  );
}
