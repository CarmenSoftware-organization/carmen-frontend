import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { LookupChartOfAccountById } from "@/components/lookup/lookup-chart-of-account-by-id";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import {
  Field,
  FieldDatePicker,
  FieldInput,
  FieldLabel,
  FieldSelect,
} from "@/components/ui/field";
import { SelectContent, SelectItem } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { formatDate, isoToDateInput } from "@/lib/date-utils";
import {
  ASSET_DISPOSAL_TYPES,
  useCreateAssetDisposalBatch,
  useExpiredDisposalCandidates,
  type AssetDisposalType,
  type ExpiredDisposalRange,
} from "./use-asset-disposal";

/** backend รับได้ไม่เกินเท่านี้ต่อครั้ง */
const MAX_BATCH = 100;

interface SharedValues {
  type: AssetDisposalType;
  docDate: string;
  disposalDate: string;
  saleAmount: number;
  vatRate: number;
  cashAccountId: string;
  gainLossAccountId: string;
  remark: string;
}

const today = () => isoToDateInput(new Date().toISOString());

const numberValue = (raw: string) => {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

/**
 * Batch Disposal ของทรัพย์สินหมดอายุ — ขั้น 1 กรองช่วงวันหมดอายุแล้วเลือกชิ้น ขั้น 2 ใส่ค่าร่วม
 * แล้วสร้าง draft ใบละชิ้น (ทั้งชุดหรือไม่สร้างเลย ไม่ submit ให้)
 */
export function AssetDisposalBatchDialog({
  open,
  onOpenChange,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl">
        {/* mount ใหม่ทุกครั้งที่เปิด = เริ่มขั้น 1 ด้วยค่าว่างเสมอ */}
        {open && <BatchBody onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function BatchBody({ onDone }: { readonly onDone: () => void }) {
  const t = useTranslations("accounting.assetDisposal.batch");
  const td = useTranslations("accounting.assetDisposal");
  const tc = useTranslations("common");
  const money = useAmountFormatter();
  const { dateFormat } = useProfile();
  const [step, setStep] = useState<1 | 2>(1);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState(today());
  const [range, setRange] = useState<ExpiredDisposalRange>({ to: today() });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [shared, setShared] = useState<SharedValues>(() => ({
    type: "write_off",
    docDate: today(),
    disposalDate: today(),
    saleAmount: 0,
    vatRate: 0,
    cashAccountId: "",
    gainLossAccountId: "",
    remark: "",
  }));
  const set = <K extends keyof SharedValues>(key: K, value: SharedValues[K]) =>
    setShared((prev) => ({ ...prev, [key]: value }));

  const query = useExpiredDisposalCandidates(range);
  const rows = useMemo(() => query.data ?? [], [query.data]);
  const chosen = useMemo(
    () => rows.filter((r) => selected.has(r.asset_id)),
    [rows, selected],
  );
  const chosenCost = chosen.reduce((sum, r) => sum + Number(r.cost ?? 0), 0);
  const allChecked = rows.length > 0 && chosen.length === rows.length;
  const create = useCreateAssetDisposalBatch();

  const applyFilter = () => {
    setSelected(new Set());
    setRange({ to, ...(from ? { from } : {}) });
  };
  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const toggleAll = (on: boolean) =>
    setSelected(on ? new Set(rows.map((r) => r.asset_id)) : new Set());
  const dates = (value: string) => formatDate(value, dateFormat);

  const isSale = shared.type === "sale";
  const tooMany = chosen.length > MAX_BATCH;
  const confirm = () =>
    create.mutate(
      {
        asset_ids: chosen.map((r) => r.asset_id),
        disposal_type: shared.type,
        doc_date: shared.docDate,
        disposal_date: shared.disposalDate,
        sale_amount: isSale ? shared.saleAmount : 0,
        vat_rate: isSale ? shared.vatRate : 0,
        cash_account_id: isSale ? shared.cashAccountId || null : null,
        gain_loss_account_id: shared.gainLossAccountId || null,
        description: shared.remark.trim() || null,
      },
      {
        onSuccess: (res) => {
          toast.success(
            t("created", {
              count: res?.data?.created?.length ?? chosen.length,
            }),
          );
          onDone();
        },
      },
    );

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>
          {step === 1 ? t("step1Description") : t("step2Description")}
        </DialogDescription>
      </DialogHeader>

      {step === 1 ? (
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <Field className="w-44">
              <FieldLabel>{t("expiredFrom")}</FieldLabel>
              <FieldDatePicker
                className="w-full"
                value={from}
                onValueChange={(value) =>
                  setFrom(value ? isoToDateInput(value) : "")
                }
              />
            </Field>
            <Field className="w-44">
              <FieldLabel>{t("expiredTo")}</FieldLabel>
              <FieldDatePicker
                className="w-full"
                value={to}
                onValueChange={(value) => setTo(isoToDateInput(value))}
                hideClear
              />
            </Field>
            <Button variant="outline" onClick={applyFilter}>
              {t("applyFilter")}
            </Button>
          </div>
          {query.error ? (
            <ErrorState
              error={query.error}
              message={t("loadError")}
              onRetry={() => query.refetch()}
            />
          ) : (
            <div className="max-h-[50vh] overflow-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 sticky top-0 z-10 text-xs">
                  <tr className="text-muted-foreground text-left">
                    <th className="w-9 px-2 py-2">
                      <Checkbox
                        checked={allChecked}
                        disabled={rows.length === 0}
                        onCheckedChange={(v) => toggleAll(v === true)}
                        aria-label={t("selectAll")}
                      />
                    </th>
                    <th className="px-2 py-2 font-medium">
                      {t("col.assetNo")}
                    </th>
                    <th className="px-2 py-2 font-medium">{t("col.name")}</th>
                    <th className="px-2 py-2 font-medium">
                      {t("col.category")}
                    </th>
                    <th className="px-2 py-2 font-medium">{t("col.group")}</th>
                    <th className="px-2 py-2 font-medium">
                      {t("col.expiredDate")}
                    </th>
                    <th className="px-2 py-2 text-right font-medium">
                      {t("col.remainQty")}
                    </th>
                    <th className="px-2 py-2 text-right font-medium">
                      {t("col.cost")}
                    </th>
                    <th className="px-2 py-2 text-right font-medium">
                      {t("col.nbv")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {query.isPending ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="text-muted-foreground p-6 text-center"
                      >
                        <Loader2 className="mx-auto size-4 animate-spin" />
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="text-muted-foreground p-6 text-center"
                      >
                        {t("empty")}
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => {
                      const checked = selected.has(r.asset_id);
                      return (
                        <tr
                          key={r.asset_id}
                          className="hover:bg-muted/40 border-t"
                        >
                          <td className="px-2 py-1.5">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(v) =>
                                toggle(r.asset_id, v === true)
                              }
                              aria-label={r.asset_no}
                            />
                          </td>
                          <td className="px-2 py-1.5 whitespace-nowrap">
                            {r.asset_no}
                          </td>
                          <td className="max-w-40 truncate px-2 py-1.5">
                            {r.name}
                          </td>
                          <td className="max-w-32 truncate px-2 py-1.5">
                            {[r.category_code, r.category_name]
                              .filter(Boolean)
                              .join(" · ")}
                          </td>
                          <td className="max-w-28 truncate px-2 py-1.5">
                            {r.asset_group_name ?? ""}
                          </td>
                          <td className="px-2 py-1.5 whitespace-nowrap">
                            {dates(r.expired_date)}
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">
                            {r.remain_qty}
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">
                            {money(Number(r.cost ?? 0))}
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">
                            {money(Number(r.nbv ?? 0))}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-muted-foreground text-xs">
            {t("selectedSummary", {
              count: chosen.length,
              cost: money(chosenCost),
            })}
            {tooMany && (
              <span className="text-destructive ml-2">
                {t("tooMany", { max: MAX_BATCH })}
              </span>
            )}
          </p>
        </div>
      ) : (
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="batch-disposal-type">
              {td("disposalType")}
            </FieldLabel>
            <FieldSelect
              id="batch-disposal-type"
              value={shared.type}
              onValueChange={(value) => set("type", value as AssetDisposalType)}
            >
              <SelectContent>
                {ASSET_DISPOSAL_TYPES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {td(`types.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </FieldSelect>
          </Field>
          <Field>
            <FieldLabel>{td("docDate")}</FieldLabel>
            <FieldDatePicker
              className="w-full"
              value={shared.docDate}
              onValueChange={(value) => set("docDate", isoToDateInput(value))}
              hideClear
            />
          </Field>
          <Field>
            <FieldLabel>{td("disposalDate")}</FieldLabel>
            <FieldDatePicker
              className="w-full"
              value={shared.disposalDate}
              onValueChange={(value) =>
                set("disposalDate", isoToDateInput(value))
              }
              hideClear
            />
          </Field>
          {isSale && (
            <>
              <Field>
                <FieldLabel htmlFor="batch-disposal-sale">
                  {t("saleAmountPerDocument")}
                </FieldLabel>
                <FieldInput
                  id="batch-disposal-sale"
                  type="number"
                  min="0"
                  step="0.01"
                  value={shared.saleAmount || ""}
                  className="tabular-nums"
                  onChange={(e) =>
                    set("saleAmount", numberValue(e.target.value))
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="batch-disposal-vat">
                  {td("vatRate")}
                </FieldLabel>
                <FieldInput
                  id="batch-disposal-vat"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={shared.vatRate || ""}
                  className="tabular-nums"
                  onChange={(e) => set("vatRate", numberValue(e.target.value))}
                />
              </Field>
              <Field className="min-w-0">
                <FieldLabel htmlFor="batch-disposal-cash">
                  {td("cashAccount")}
                </FieldLabel>
                <LookupChartOfAccountById
                  id="batch-disposal-cash"
                  value={shared.cashAccountId || null}
                  onValueChange={(id) => set("cashAccountId", id ?? "")}
                  activeOnly
                />
              </Field>
            </>
          )}
          <Field className="min-w-0">
            <FieldLabel htmlFor="batch-disposal-gain-loss">
              {td("gainLossAccount")}
            </FieldLabel>
            <LookupChartOfAccountById
              id="batch-disposal-gain-loss"
              value={shared.gainLossAccountId || null}
              onValueChange={(id) => set("gainLossAccountId", id ?? "")}
              activeOnly
            />
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="batch-disposal-remark">
              {t("remark")}
            </FieldLabel>
            <Textarea
              id="batch-disposal-remark"
              rows={2}
              value={shared.remark}
              onChange={(e) => set("remark", e.target.value)}
            />
          </Field>
          <p className="text-muted-foreground text-xs sm:col-span-2">
            {t("selectedSummary", {
              count: chosen.length,
              cost: money(chosenCost),
            })}
          </p>
        </div>
      )}

      <DialogFooter>
        {step === 1 ? (
          <>
            <Button variant="outline" onClick={onDone}>
              {tc("cancel")}
            </Button>
            <Button
              disabled={chosen.length === 0 || tooMany}
              onClick={() => setStep(2)}
            >
              {t("next")}
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="outline"
              disabled={create.isPending}
              onClick={() => setStep(1)}
            >
              {t("back")}
            </Button>
            <Button
              disabled={create.isPending || chosen.length === 0}
              onClick={confirm}
            >
              {create.isPending && <Loader2 className="size-4 animate-spin" />}
              {t("confirm", { count: chosen.length })}
            </Button>
          </>
        )}
      </DialogFooter>
    </>
  );
}
