import { type KeyboardEvent, useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { cn } from "@/lib/utils";
import type { BudgetGroup } from "./budget-groups";
import { useBudgetLabels } from "./use-budget-labels";

interface PreviousYearLineDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** ปีก่อน (ใช้ในหัว dialog) */
  readonly year: number;
  /** บรรทัดงบ Annual ปีก่อน */
  readonly groups: readonly BudgetGroup[];
  /** ปีนี้มีบรรทัดนี้แล้ว */
  readonly isTaken: (g: BudgetGroup) => boolean;
  readonly onPick: (g: BudgetGroup) => void;
}

/** เลือกบรรทัดงบของปีก่อนมาเติมฟอร์มเพิ่มบรรทัด */
export function PreviousYearLineDialog({
  open,
  onOpenChange,
  year,
  groups,
  isTaken,
  onPick,
}: PreviousYearLineDialogProps) {
  const t = useTranslations("accounting.glBudget");
  const formatAmount = useAmountFormatter();
  const { labelGroups, dimensionLabel } = useBudgetLabels();
  const [search, setSearch] = useState("");

  const rows = useMemo(
    () =>
      labelGroups([...groups]).map((r) => ({
        ...r,
        dimensions: r.group.dimensions.map(dimensionLabel).join(", "),
      })),
    [groups, labelGroups, dimensionLabel],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      `${r.costCenter} ${r.account} ${r.dimensions}`.toLowerCase().includes(q),
    );
  }, [rows, search]);

  // ล้างคำค้นทุกครั้งที่ปิด — เปิดใหม่ได้ช่องค้นหาว่าง
  const changeOpen = (next: boolean) => {
    if (!next) setSearch("");
    onOpenChange(next);
  };

  const pick = (g: BudgetGroup) => {
    onPick(g);
    changeOpen(false);
  };

  const onRowKeyDown = (
    e: KeyboardEvent<HTMLTableRowElement>,
    g: BudgetGroup,
  ) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(g);
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {t("pickPrevTitle", { year, count: groups.length })}
          </DialogTitle>
        </DialogHeader>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("pickPrevSearch")}
          aria-label={t("pickPrevSearch")}
        />
        <div className="max-h-[60vh] overflow-y-auto rounded-md border">
          {filtered.length === 0 ? (
            <p className="text-muted-foreground p-6 text-center">
              {t("pickPrevEmpty")}
            </p>
          ) : (
            <table className="w-full">
              <thead className="bg-muted text-muted-foreground sticky top-0 text-left">
                <tr>
                  <th className="px-3 py-2 font-medium">{t("costCenter")}</th>
                  <th className="px-3 py-2 font-medium">{t("account")}</th>
                  <th className="px-3 py-2 font-medium">{t("dimensions")}</th>
                  <th className="px-3 py-2 text-right font-medium">
                    {t("pickPrevTotal")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(
                  ({ group: g, costCenter, account, dimensions }) => {
                    const taken = isTaken(g);
                    return (
                      <tr
                        key={g.key}
                        role={taken ? undefined : "button"}
                        tabIndex={taken ? undefined : 0}
                        onClick={taken ? undefined : () => pick(g)}
                        onKeyDown={
                          taken ? undefined : (e) => onRowKeyDown(e, g)
                        }
                        className={cn(
                          "border-t",
                          taken
                            ? "opacity-60"
                            : "hover:bg-muted focus-visible:bg-muted cursor-pointer focus-visible:outline-none",
                        )}
                      >
                        <td className="px-3 py-2">{costCenter}</td>
                        <td className="px-3 py-2">
                          {account}
                          {taken && (
                            <Badge variant="outline" className="ml-2">
                              {t("pickPrevTaken")}
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-2">{dimensions}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatAmount(g.total)}
                        </td>
                      </tr>
                    );
                  },
                )}
              </tbody>
            </table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
