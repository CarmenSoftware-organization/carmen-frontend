import { useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import EmptyComponent from "@/components/empty-component";
import { ListPageShell } from "@/components/share/list-page-shell";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldInput, FieldLabel } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WarningDialog } from "@/components/ui/warning-dialog";
import { useGlPeriods } from "@/hooks/use-accounting-master";
import { useBuCode } from "@/hooks/use-bu-code";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { ApiError } from "@/lib/api-error";
import { httpClient } from "@/lib/http-client";
import { ClosePeriodPanel } from "@/components/accounting-period/close-period-panel";
import { useInventoryPeriodView } from "./use-inventory-period-view";
import { ModulePeriodBoard } from "./module-period-board";
import { PeriodYearTable } from "./period-year-table";
import { usePeriodTabs, type PeriodTab } from "./use-period-tabs";
import { useWriteGate } from "../shared/use-write-gate";

const TAB_LABEL_KEY = {
  gl: "tabGl",
  ap: "tabAp",
  ar: "tabAr",
  asset: "tabAsset",
  inventory: "tabInventory",
} as const satisfies Record<PeriodTab, string>;

export default function PeriodPage() {
  const t = useTranslations("systemAdmin.accountingPeriod");
  const buCode = useBuCode();
  const queryClient = useQueryClient();
  const { tabs, active, setActive } = usePeriodTabs();
  // POST gl-periods/years ตรวจ `accounting.config.gl.create` — ถือแค่ view ต้องกดไม่ได้
  const glGate = useWriteGate("accounting.config.gl");
  // ผู้ใช้ที่เข้าได้แค่แท็บ Inventory ต้องไม่ยิง GET gl-periods
  const periodQuery = useGlPeriods({
    enabled: tabs.some((tab) => tab !== "inventory"),
  });
  const inventory = useInventoryPeriodView(active === "inventory");
  const isInventory = active === "inventory";
  // ไม่มีแท็บที่เข้าได้เลย → ไม่แสดงปุ่ม/แถบปีงบ/แท็บ
  const isEmpty = tabs.length === 0;

  const [selectedYear, setSelectedYear] = useState<number>(
    new Date().getFullYear(),
  );
  const [generatingYear, setGeneratingYear] = useState(false);
  // เก็บเป็นข้อความ — แปลงเป็นเลขตอนพิมพ์จะลบช่องให้ว่างแล้วพิมพ์ใหม่ไม่ได้
  const [newYearInput, setNewYearInput] = useState(
    String(new Date().getFullYear() + 1),
  );
  const generateButtonRef = useRef<HTMLButtonElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [warning, setWarning] = useState("");

  const years = useMemo(() => {
    const set = new Set((periodQuery.data ?? []).map((p) => p.fiscal_year));
    set.add(new Date().getFullYear());
    return Array.from(set).sort((a, b) => b - a);
  }, [periodQuery.data]);

  const generate = async () => {
    if (isGenerating) return;
    const fiscalYear = Number(newYearInput);
    setIsGenerating(true);
    try {
      if (!buCode) throw new Error("Select a business unit first");
      const res = await httpClient.post(
        `${API_ENDPOINTS.GL_PERIODS(buCode)}/years`,
        { fiscal_year: fiscalYear },
      );
      if (!res.ok)
        throw await ApiError.from(res, "Unable to generate fiscal year");
      await queryClient.invalidateQueries({
        queryKey: ["accounting-master", "gl-periods", buCode],
      });
      setSelectedYear(fiscalYear);
      toast.success(`13 periods generated for FY ${fiscalYear}`);
      setGeneratingYear(false);
    } catch (err) {
      setWarning(
        err instanceof Error ? err.message : "Unable to generate fiscal year",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      toolbar={
        isEmpty || active !== "gl" ? undefined : (
          <div
            role="group"
            aria-labelledby="period-fiscal-year"
            className="flex items-center gap-2"
          >
            <span
              id="period-fiscal-year"
              className="text-muted-foreground text-xs font-medium"
            >
              {t("fiscalYear")}
            </span>
            <div className="flex gap-1">
              {years.map((y) => (
                <Button
                  key={y}
                  size="sm"
                  aria-pressed={selectedYear === y}
                  variant={selectedYear === y ? "default" : "outline"}
                  className="h-8 font-mono text-xs"
                  onClick={() => setSelectedYear(y)}
                >
                  {y}
                </Button>
              ))}
            </div>
          </div>
        )
      }
      actions={
        isEmpty ? undefined : isInventory ? (
          inventory.actions
        ) : (
          <Button
            ref={generateButtonRef}
            size="sm"
            {...glGate.fade("create")}
            onClick={() => {
              if (glGate.pass("create")) setGeneratingYear(true);
            }}
          >
            <Plus className="size-4" /> {t("generateYear")}
          </Button>
        )
      }
    >
      {isEmpty ? (
        <EmptyComponent />
      ) : (
        <Tabs value={active} onValueChange={(v) => setActive(v as PeriodTab)}>
          <TabsList variant="line">
            {tabs.map((tab) => (
              <TabsTrigger key={tab} value={tab}>
                {t(TAB_LABEL_KEY[tab])}
              </TabsTrigger>
            ))}
          </TabsList>
          {tabs.map((tab) => (
            <TabsContent key={tab} value={tab} className="flex flex-col gap-4">
              {tab === "inventory" ? (
                inventory.body
              ) : (
                <>
                  <ClosePeriodPanel ledger={tab} />
                  {tab === "gl" ? (
                    <PeriodYearTable ledger={tab} year={selectedYear} />
                  ) : (
                    <ModulePeriodBoard ledger={tab} />
                  )}
                </>
              )}
            </TabsContent>
          ))}
        </Tabs>
      )}

      <Dialog open={generatingYear} onOpenChange={setGeneratingYear}>
        <DialogContent
          className="@container max-h-[90dvh] overflow-y-auto sm:max-w-md"
          // เปิดจาก state ไม่มี Trigger — Radix คืนโฟกัสเองไม่ได้
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            generateButtonRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>Generate Fiscal Year Periods</DialogTitle>
            <DialogDescription>
              Automatically creates 12 monthly periods and 1 year-end adjustment
              period for the specified year.
            </DialogDescription>
          </DialogHeader>
          {/* form = กด Enter ในช่องปีแล้วสร้างได้ */}
          <form
            className="contents"
            onSubmit={(e) => {
              e.preventDefault();
              void generate();
            }}
          >
            <div className="py-2">
              <Field>
                <FieldLabel htmlFor="fiscal-year-input" required>
                  Fiscal Year (e.g. 2027)
                </FieldLabel>
                <FieldInput
                  id="fiscal-year-input"
                  type="number"
                  required
                  value={newYearInput}
                  onChange={(e) => setNewYearInput(e.target.value)}
                />
              </Field>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setGeneratingYear(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isGenerating}>
                Generate
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <WarningDialog
        open={!!warning}
        title="Action blocked"
        description={warning}
        onConfirm={() => setWarning("")}
      />
    </ListPageShell>
  );
}
