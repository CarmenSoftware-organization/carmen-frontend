import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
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
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldInput, FieldLabel } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WarningDialog } from "@/components/ui/warning-dialog";
import { useGlPeriods } from "@/hooks/use-accounting-master";
import { useBuCode } from "@/hooks/use-bu-code";
import { API_ENDPOINTS } from "@/constant/api-endpoints";
import { ApiError } from "@/lib/api-error";
import { httpClient } from "@/lib/http-client";
import GlPeriodTab from "./gl-period-tab";
import {
  useAccountingPeriodTabs,
  type AccountingPeriodTab,
} from "./use-accounting-period-tabs";

const TAB_LABEL_KEY = {
  gl: "tabGl",
  ap: "tabAp",
  ar: "tabAr",
  asset: "tabAsset",
} as const satisfies Record<AccountingPeriodTab, string>;

export default function AccountingPeriodPage() {
  const t = useTranslations("systemAdmin.accountingPeriod");
  const buCode = useBuCode();
  const queryClient = useQueryClient();
  const periodQuery = useGlPeriods();
  const { tabs, active, setActive, licensedPeriodModules } =
    useAccountingPeriodTabs();

  const [selectedYear, setSelectedYear] = useState<number>(
    new Date().getFullYear(),
  );
  const [generatingYear, setGeneratingYear] = useState(false);
  const [newYearInput, setNewYearInput] = useState<number>(
    new Date().getFullYear() + 1,
  );
  const [warning, setWarning] = useState("");

  const years = useMemo(() => {
    const set = new Set((periodQuery.data ?? []).map((p) => p.fiscal_year));
    set.add(new Date().getFullYear());
    return Array.from(set).sort((a, b) => b - a);
  }, [periodQuery.data]);

  const generate = async () => {
    try {
      if (!buCode) throw new Error("Select a business unit first");
      const res = await httpClient.post(
        `${API_ENDPOINTS.GL_PERIODS(buCode)}/years`,
        { fiscal_year: newYearInput },
      );
      if (!res.ok)
        throw await ApiError.from(res, "Unable to generate fiscal year");
      await queryClient.invalidateQueries({
        queryKey: ["accounting-master", "gl-periods", buCode],
      });
      setSelectedYear(newYearInput);
      toast.success(`13 periods generated for FY ${newYearInput}`);
      setGeneratingYear(false);
    } catch (err) {
      setWarning(
        err instanceof Error ? err.message : "Unable to generate fiscal year",
      );
    }
  };

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      toolbar={
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-xs font-medium">
            {t("fiscalYear")}
          </span>
          <div className="flex gap-1">
            {years.map((y) => (
              <Button
                key={y}
                size="sm"
                variant={selectedYear === y ? "default" : "outline"}
                className="h-8 font-mono text-xs"
                onClick={() => setSelectedYear(y)}
              >
                {y}
              </Button>
            ))}
          </div>
        </div>
      }
      actions={
        <Button size="sm" onClick={() => setGeneratingYear(true)}>
          <Plus className="size-4" /> {t("generateYear")}
        </Button>
      }
    >
      <Tabs
        value={active}
        onValueChange={(v) => setActive(v as AccountingPeriodTab)}
      >
        <TabsList variant="line">
          {tabs.map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {t(TAB_LABEL_KEY[tab])}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="gl">
          <GlPeriodTab
            selectedYear={selectedYear}
            licensedModules={licensedPeriodModules}
          />
        </TabsContent>
        {tabs
          .filter((tab) => tab !== "gl")
          .map((tab) => (
            <TabsContent key={tab} value={tab}>
              {/* Task F3 แทนที่ด้วย <ModulePeriodTab module={tab} selectedYear={selectedYear} /> */}
              <Empty className="border py-10">
                <EmptyHeader>
                  <EmptyTitle>{t(TAB_LABEL_KEY[tab])}</EmptyTitle>
                  <EmptyDescription>{t("comingSoon")}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            </TabsContent>
          ))}
      </Tabs>

      <Dialog open={generatingYear} onOpenChange={setGeneratingYear}>
        <DialogContent className="@container max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Generate Fiscal Year Periods</DialogTitle>
            <DialogDescription>
              Automatically creates 12 monthly periods and 1 year-end adjustment
              period for the specified year.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Field>
              <FieldLabel htmlFor="fiscal-year-input" required>
                Fiscal Year (e.g. 2027)
              </FieldLabel>
              <FieldInput
                id="fiscal-year-input"
                type="number"
                value={newYearInput}
                onChange={(e) =>
                  setNewYearInput(
                    Number(e.target.value) || new Date().getFullYear() + 1,
                  )
                }
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGeneratingYear(false)}>
              Cancel
            </Button>
            <Button onClick={() => void generate()}>Generate</Button>
          </DialogFooter>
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
