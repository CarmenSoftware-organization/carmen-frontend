import { useState } from "react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { LookupAssetDepartment } from "@/components/lookup/lookup-asset-department";
import { LookupAssetLocation } from "@/components/lookup/lookup-asset-location";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldDatePicker, FieldSelect } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SelectContent, SelectItem } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { isoToDateInput } from "@/lib/date-utils";
import { assetCategoryCrud } from "../../config/asset-category/use-asset-category";
import {
  PRE_REGISTER_NAME_MAX,
  canRegister,
  lineInvoiceDay,
  maxSplitCount,
  newRow,
  rowsQuantity,
  splitQuantity,
  toItemsPayload,
  type PreRegisterRow,
} from "./asset-pre-register-model";
import {
  useRegisterAssetPreRegister,
  type AssetPreRegisterLine,
  type AssetPreRegisterMode,
  type AssetPreRegisterRegisterResult,
} from "./use-asset-pre-register";

const todayInput = () => isoToDateInput(new Date().toISOString());

/**
 * Dialog ลงทะเบียนบรรทัด Pre-Register เป็นใบ Register ฉบับร่าง
 * Single = ชิ้นเดียวจำนวนทั้งบรรทัด · Multiple = แบ่งเป็น k ชิ้น (ค่าตั้งต้นแบ่งเท่า ๆ กัน ผู้ใช้แก้จำนวนต่อชิ้นได้)
 * ปุ่ม Register เปิดเมื่อทุกแถวครบและผลรวมจำนวน = จำนวนของบรรทัด · สำเร็จแล้วโชว์ลิงก์ไปใบฉบับร่างที่เกิดขึ้น
 *
 * ไม่มีช่องแนบรูป/ไฟล์ — ฝั่ง FE ไฟล์แนบของใบ Register ยังไม่มีหน้าจออัปโหลด (ผู้ใช้เพิ่มจากหน้าใบ Register ได้)
 */
export function AssetPreRegisterRegisterDialog({
  open,
  onOpenChange,
  line,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly line: AssetPreRegisterLine;
}) {
  const t = useTranslations("accounting.assetPreRegister");
  const tc = useTranslations("common");
  const register = useRegisterAssetPreRegister();
  const categories = assetCategoryCrud.useListAll();
  const [mode, setMode] = useState<AssetPreRegisterMode>("single");
  const [count, setCount] = useState(2);
  const [nextKey, setNextKey] = useState(1);
  const [rows, setRows] = useState<readonly PreRegisterRow[]>(() => [
    newRow(0, line.quantity, line.product_name ?? ""),
  ]);
  const [docDate, setDocDate] = useState(todayInput);
  const [acquireDate, setAcquireDate] = useState(
    () => lineInvoiceDay(line) || todayInput(),
  );
  const [created, setCreated] = useState<AssetPreRegisterRegisterResult | null>(
    null,
  );

  const total = line.quantity;
  const sum = rowsQuantity(rows);
  const valid = canRegister(rows, total, docDate, acquireDate);
  const maxCount = maxSplitCount(total);
  const activeCategories = (categories.data ?? []).filter(
    (row) => row.is_active,
  );
  const patch = (key: number, change: Partial<PreRegisterRow>) =>
    setRows((previous) =>
      previous.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );

  function handleOpenChange(next: boolean) {
    if (register.isPending) return;
    onOpenChange(next);
  }

  /** สลับโหมด / เปลี่ยนจำนวนชิ้น — แบ่งจำนวนใหม่ ค่าอื่นของแถวที่มีอยู่คงไว้ */
  function resplit(nextMode: AssetPreRegisterMode, nextCount: number) {
    const size = nextMode === "single" ? 1 : nextCount;
    const quantities = splitQuantity(total, size);
    if (quantities.length === 0) return;
    const name = line.product_name ?? "";
    let key = nextKey;
    setRows((previous) =>
      quantities.map(
        (quantity, index) =>
          (previous[index] && { ...previous[index], quantity }) ||
          newRow(key++, quantity, name, previous[0]),
      ),
    );
    setNextKey(key);
    setMode(nextMode);
    setCount(size);
  }

  function changeCount(raw: string) {
    const value = Math.trunc(Number(raw));
    if (!Number.isFinite(value)) return;
    resplit("multiple", Math.min(Math.max(value, 2), Math.max(maxCount, 2)));
  }

  function applyFirstToAll() {
    setRows((previous) =>
      previous.map((row) => ({
        ...row,
        categoryId: previous[0].categoryId,
        locationId: previous[0].locationId,
        departmentId: previous[0].departmentId,
      })),
    );
  }

  function submit() {
    register.mutate(
      {
        id: line.id,
        mode,
        items: toItemsPayload(rows, docDate, acquireDate),
      },
      {
        onSuccess: (response) => {
          toast.success(t("registered", { count: rows.length }));
          if (response?.data) setCreated(response.data);
          else onOpenChange(false);
        },
      },
    );
  }

  const lineLabel = [line.source_doc_no, line.product_name]
    .filter(Boolean)
    .join(" · ");

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-6xl">
        <DialogHeader>
          <DialogTitle>{t("registerTitle")}</DialogTitle>
          <DialogDescription>
            {created
              ? t("registerDoneHint", { count: created.registers.length })
              : t("registerHint", { line: lineLabel, quantity: total })}
          </DialogDescription>
        </DialogHeader>
        {created ? (
          <ul className="flex flex-col gap-1 text-sm">
            {created.registers.map((row) => (
              <li key={row.id}>
                <Link
                  to={`/asset/register/${row.id}`}
                  className="text-primary underline-offset-2 hover:underline"
                >
                  {row.code}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <div
                role="radiogroup"
                aria-label={t("mode")}
                className="inline-flex rounded-md border p-0.5"
              >
                {(["single", "multiple"] as const).map((value) => (
                  <Button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={mode === value}
                    size="sm"
                    variant={mode === value ? "default" : "ghost"}
                    disabled={
                      register.isPending ||
                      (value === "multiple" && maxCount < 2)
                    }
                    onClick={() =>
                      resplit(
                        value,
                        value === "single" ? 1 : Math.min(count, maxCount),
                      )
                    }
                  >
                    {t(`modes.${value}`)}
                  </Button>
                ))}
              </div>
              {mode === "multiple" && (
                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-muted-foreground">
                    {t("itemCount")}
                  </span>
                  <Input
                    type="number"
                    min={2}
                    max={maxCount}
                    className="w-24"
                    value={count}
                    onChange={(event) => changeCount(event.target.value)}
                  />
                </label>
              )}
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-muted-foreground">{t("docDate")}</span>
                <FieldDatePicker
                  className="w-40"
                  value={docDate}
                  onValueChange={(value) => setDocDate(isoToDateInput(value))}
                  hideClear
                />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-muted-foreground">
                  {t("acquireDate")}
                </span>
                <FieldDatePicker
                  className="w-40"
                  value={acquireDate}
                  onValueChange={(value) =>
                    setAcquireDate(isoToDateInput(value))
                  }
                  hideClear
                />
              </label>
            </div>
            <div className="max-h-[50vh] overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-muted-foreground text-left text-xs">
                    <th className="w-8 pb-1 font-medium">#</th>
                    <th className="w-24 pb-1 font-medium">{t("quantity")}</th>
                    <th className="pb-1 font-medium">{t("name")}</th>
                    <th className="pb-1 font-medium">{t("category")}</th>
                    <th className="pb-1 font-medium">{t("assetLocation")}</th>
                    <th className="pb-1 font-medium">{t("assetDepartment")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={row.key} className="align-top">
                      <td className="text-muted-foreground py-1 pr-2 text-xs">
                        {index + 1}
                      </td>
                      <td className="py-1 pr-2">
                        <Input
                          type="number"
                          min={1}
                          step={1}
                          disabled={mode === "single"}
                          aria-label={t("quantity")}
                          value={row.quantity}
                          onChange={(event) =>
                            patch(row.key, {
                              quantity: Math.trunc(Number(event.target.value)),
                            })
                          }
                        />
                      </td>
                      <td className="py-1 pr-2">
                        <Input
                          value={row.name}
                          maxLength={PRE_REGISTER_NAME_MAX}
                          aria-label={t("name")}
                          onChange={(event) =>
                            patch(row.key, { name: event.target.value })
                          }
                        />
                      </td>
                      <td className="min-w-40 py-1 pr-2">
                        <FieldSelect
                          size="sm"
                          placeholder={t("categoryPlaceholder")}
                          value={row.categoryId ?? ""}
                          onValueChange={(id) =>
                            patch(row.key, { categoryId: id })
                          }
                        >
                          <SelectContent>
                            {activeCategories.map((category) => (
                              <SelectItem key={category.id} value={category.id}>
                                {category.code} · {category.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </FieldSelect>
                      </td>
                      <td className="min-w-40 py-1 pr-2">
                        <LookupAssetLocation
                          modal
                          value={row.locationId}
                          onValueChange={(id) =>
                            patch(row.key, { locationId: id })
                          }
                        />
                      </td>
                      <td className="min-w-40 py-1">
                        <LookupAssetDepartment
                          modal
                          value={row.departmentId}
                          onValueChange={(id) =>
                            patch(row.key, { departmentId: id })
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {rows.length > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={register.isPending}
                  onClick={applyFirstToAll}
                >
                  {t("applyFirstToAll")}
                </Button>
              )}
              <span
                role="status"
                className={cn(
                  "text-xs tabular-nums",
                  sum === total ? "text-success-ink" : "text-warning-ink",
                )}
              >
                {t("sumProgress", { sum, total })}
              </span>
            </div>
          </>
        )}
        <DialogFooter>
          {created ? (
            <Button type="button" onClick={() => onOpenChange(false)}>
              {t("closeDialog")}
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={register.isPending}
                onClick={() => handleOpenChange(false)}
              >
                {tc("cancel")}
              </Button>
              <Button
                type="button"
                disabled={register.isPending || !valid}
                onClick={submit}
              >
                {t("registerConfirm")}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
