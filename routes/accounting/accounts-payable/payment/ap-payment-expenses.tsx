import { useState } from "react";
import { Plus, Trash2, Pencil } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { useTranslations } from "use-intl";
import { LookupChartOfAccountById } from "@/components/lookup/lookup-chart-of-account-by-id";
import { LookupCostCenter } from "@/components/lookup/lookup-cost-center";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import type { PaymentErrorKey, PaymentExpenseRow } from "./ap-payment-form";
import { emptyExpense } from "./ap-payment-form";

// เงินบาทไม่เกิน 2 ตำแหน่ง — backend ปัดเศษเงียบ ๆ ถ้าให้พิมพ์เกิน ยอดบนจอจะไม่ตรงที่บันทึก
const DECIMAL_RE = /^\d*(\.\d{0,2})?$/;
const TH = "px-2 py-1.5 text-xs font-medium whitespace-nowrap";
const TD = "px-2 py-1.5 text-xs align-middle";

/** ค่าธรรมเนียมธนาคาร/ค่าใช้จ่ายอื่นที่ลงบัญชีพร้อมใบจ่าย */
export function PaymentExpensesSection({
  rows,
  editable,
  errors,
  baseCurrency,
  onAdd,
  onChange,
  onRemove,
}: {
  readonly rows: readonly PaymentExpenseRow[];
  readonly editable: boolean;
  readonly errors: ReadonlySet<PaymentErrorKey>;
  readonly baseCurrency?: string | null;
  readonly onAdd: (row: PaymentExpenseRow) => void;
  readonly onChange: (key: string, patch: Partial<PaymentExpenseRow>) => void;
  readonly onRemove: (key: string) => void;
}) {
  const t = useTranslations(
    "accounting.accountsPayable.payment.detail.expenses",
  );
  const format = useAmountFormatter();
  const ui = useTranslations("accounting.accountsPayable.ui");
  const [draft, setDraft] = useState<PaymentExpenseRow | null>(null);
  return (
    <Card className="min-w-0 gap-3 rounded-none border-0 bg-transparent py-0">
      <CardHeader className="flex flex-wrap items-center justify-between px-0">
        <CardTitle>{ui("otherExpense")}</CardTitle>
        {editable && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setDraft(emptyExpense())}
          >
            <Plus className="size-4" />
            {t("add")}
          </Button>
        )}
      </CardHeader>
      <CardContent className="px-0">
        {rows.length === 0 ? (
          <p className="text-muted-foreground text-xs">{t("empty")}</p>
        ) : (
          <div className="bg-card overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[44rem] text-left">
              <thead className="bg-muted sticky top-0 z-10 border-b">
                <tr>
                  <th className={TH}>{t("account")}</th>
                  <th className={TH}>{t("costCenter")}</th>
                  <th className={TH}>{t("description")}</th>
                  <th className={TH}>{ui("postingSide")}</th>
                  <th className={`${TH} text-right`}>{t("amount")}</th>
                  {!editable && (
                    <th className={`${TH} text-right`}>
                      {t("baseAmount", { currency: baseCurrency || "—" })}
                    </th>
                  )}
                  {editable && <th className={TH} />}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key} className="border-b last:border-b-0">
                    <td className={`${TD} min-w-48`}>
                      <LookupChartOfAccountById
                        value={row.chart_of_accounts_id}
                        disabled
                        onValueChange={(id) =>
                          onChange(row.key, { chart_of_accounts_id: id })
                        }
                      />
                    </td>
                    <td className={`${TD} min-w-40`}>
                      <LookupCostCenter
                        value={row.cost_center_id}
                        disabled
                        onValueChange={(id) =>
                          onChange(row.key, { cost_center_id: id })
                        }
                      />
                    </td>
                    <td className={`${TD} min-w-40`}>
                      <span>{row.description || "—"}</span>
                    </td>
                    <td className={TD}>{row.is_credit ? "Credit" : "Debit"}</td>
                    <td className={TD}>
                      <span className="block text-right tabular-nums">
                        {format(Number(row.amount || 0))}
                      </span>
                    </td>
                    {!editable && (
                      <td className={TD}>
                        <span className="block text-right tabular-nums">
                          {row.base_amount == null
                            ? "—"
                            : format(Number(row.base_amount))}
                        </span>
                      </td>
                    )}
                    {editable && (
                      <td className={TD}>
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          aria-label={ui("editExpense")}
                          onClick={() => setDraft({ ...row })}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={t("remove")}
                          onClick={() => onRemove(row.key)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {errors.has("expense") && (
          <p className="text-destructive mt-2 text-xs">{t("error")}</p>
        )}
      </CardContent>
      {editable && draft && (
        <Dialog open onOpenChange={(open) => !open && setDraft(null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {rows.some((row) => row.key === draft.key)
                  ? ui("editExpense")
                  : t("add")}
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel>{t("account")}</FieldLabel>
                <LookupChartOfAccountById
                  value={draft.chart_of_accounts_id}
                  onValueChange={(id) =>
                    setDraft({ ...draft, chart_of_accounts_id: id })
                  }
                />
              </Field>
              <Field>
                <FieldLabel>{t("costCenter")}</FieldLabel>
                <LookupCostCenter
                  modal
                  value={draft.cost_center_id}
                  onValueChange={(id) =>
                    setDraft({ ...draft, cost_center_id: id })
                  }
                />
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="ap-expense-memo">
                  {t("description")}
                </FieldLabel>
                <Input
                  id="ap-expense-memo"
                  value={draft.description}
                  onChange={(event) =>
                    setDraft({ ...draft, description: event.target.value })
                  }
                />
              </Field>
              <Field>
                <FieldLabel>{ui("postingSide")}</FieldLabel>
                <Select
                  value={draft.is_credit ? "credit" : "debit"}
                  onValueChange={(value) =>
                    setDraft({ ...draft, is_credit: value === "credit" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="debit">Debit</SelectItem>
                    <SelectItem value="credit">Credit</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="ap-expense-amount">
                  {t("amount")}
                </FieldLabel>
                <Input
                  id="ap-expense-amount"
                  inputMode="decimal"
                  value={draft.amount}
                  onChange={(event) => {
                    if (DECIMAL_RE.test(event.target.value))
                      setDraft({ ...draft, amount: event.target.value });
                  }}
                />
              </Field>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDraft(null)}
              >
                {ui("close")}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={
                  !draft.chart_of_accounts_id ||
                  !/^\d+(\.\d{1,2})?$/.test(draft.amount) ||
                  Number(draft.amount) <= 0
                }
                onClick={() => {
                  if (rows.some((row) => row.key === draft.key))
                    onChange(draft.key, draft);
                  else onAdd(draft);
                  setDraft(null);
                }}
              >
                {ui("applyChanges")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}
