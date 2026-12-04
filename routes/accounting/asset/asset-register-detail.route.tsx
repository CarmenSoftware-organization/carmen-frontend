import { useState, type FormEvent, type ReactNode } from "react";
import { Ban, Check, Send, Undo2, X } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { LookupDepartment } from "@/components/lookup/lookup-department";
import { LookupLocation } from "@/components/lookup/lookup-location";
import { CompactSection, FieldGrid } from "@/components/share/compact-section";
import { FormToolbar, ToolbarLabel } from "@/components/share/form-toolbar";
import { useClaimFormPrimary } from "@/components/share/form-primary-action";
import { SettingField } from "@/components/share/setting-field";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
import { Skeleton } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { SummaryFooterBar } from "@/components/ui/summary-bar";
import { Textarea } from "@/components/ui/textarea";
import { useGlPeriods } from "@/hooks/use-accounting-master";
import { useBuCode } from "@/hooks/use-bu-code";
import { useCan } from "@/hooks/use-can";
import { useCurrencyAll } from "@/hooks/use-currency";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { formatDate, isoToDateInput } from "@/lib/date-utils";
import { isDraftDocNo } from "@/lib/draft-doc-no";
import type { AssetCategoryMaster } from "@/types/accounting-master";
import { assetCategoryCrud } from "../../config/asset-category/use-asset-category";
import { SendBackFields } from "../shared/send-back-fields";
import {
  ASSET_REGISTER_PATH,
  DEPRECIATION_METHODS,
  MAX_REGISTER_QUANTITY,
  applyCategory,
  assetPeriodState,
  assetRegisterActions,
  assetRegisterActionsAllowed,
  lifeParts,
  newAssetRegister,
  registerAmounts,
  registerFromDocument,
  registerViolation,
  toAssetRegisterPayload,
  type AssetRegisterForm,
} from "./asset-register-model";
import { AssetRegisterUnits } from "./asset-register-units";
import {
  ASSET_REGISTER_TYPES,
  useAssetRegisterAction,
  useAssetRegisterDocument,
  useAssetRegisterPreviousStages,
  useCreateAssetRegister,
  useDeleteAssetRegister,
  useUpdateAssetRegister,
  type AssetRegisterDocument,
  type AssetRegisterType,
} from "./use-asset-register";

const FORM_ID = "asset-register-form";
const DESTRUCTIVE_ACTION =
  "text-destructive hover:bg-destructive/10 hover:text-destructive";
const JV_PATH = "/general-ledger/journal-voucher";

export function Component() {
  const bu = useBuCode();
  const { id = "new" } = useParams();
  return bu ? <RegisterDetail key={`${bu}:${id}`} id={id} /> : null;
}

function RegisterDetail({ id }: { readonly id: string }) {
  const t = useTranslations("accounting.assetRegister");
  const { defaultCurrencyCode } = useProfile();
  const currencies = useCurrencyAll();
  const categories = assetCategoryCrud.useListAll();
  const isNew = id === "new";
  const doc = useAssetRegisterDocument(isNew ? undefined : id);
  if (isNew) {
    if (currencies.isLoading) return <Skeleton className="h-40 w-full" />;
    const currencyId =
      currencies.data?.find((row) => row.code === defaultCurrencyCode)?.id ??
      "";
    return (
      <RegisterForm
        initial={newAssetRegister(
          isoToDateInput(new Date().toISOString()),
          defaultCurrencyCode,
          currencyId,
        )}
        isNew
        document={undefined}
        categories={categories.data ?? []}
      />
    );
  }
  if (doc.isPending || categories.isLoading)
    return <Skeleton className="h-40 w-full" />;
  if (doc.error || !doc.data)
    return (
      <ErrorState
        error={doc.error}
        notFoundMessage={t("notFound")}
        backTo={ASSET_REGISTER_PATH}
        onRetry={() => doc.refetch()}
      />
    );
  const salvageRate = Number(
    categories.data?.find((row) => row.id === doc.data.asset_category_id)
      ?.salvage_rate ?? 0,
  );
  return (
    <RegisterForm
      key={`${doc.data.id}:${doc.data.doc_version}:${doc.data.doc_status}`}
      initial={registerFromDocument(doc.data, salvageRate)}
      isNew={false}
      document={doc.data}
      categories={categories.data ?? []}
    />
  );
}

/**
 * ช่องเดียวที่สลับโหมดได้ในตำแหน่งเดิม — โหมดดูเป็นป้ายจาง+ค่าเด่น (`SettingField`)
 * โหมดแก้เป็นช่องกรอกจริง กรอบมีเฉพาะช่องที่กรอกได้
 */
function Cell({
  label,
  readonly,
  value,
  htmlFor,
  required,
  wide,
  hint,
  children,
}: {
  readonly label: string;
  readonly readonly: boolean;
  readonly value?: string | number | null;
  readonly htmlFor?: string;
  readonly required?: boolean;
  readonly wide?: boolean;
  readonly hint?: string | null;
  readonly children?: ReactNode;
}) {
  if (readonly)
    return (
      <SettingField
        label={label}
        value={value}
        fullWidth={wide}
        example={hint}
      />
    );
  return (
    <Field className={wide ? "min-w-0 @md:col-span-2" : "min-w-0"}>
      <FieldLabel htmlFor={htmlFor} required={required}>
        {label}
      </FieldLabel>
      {children}
      {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
    </Field>
  );
}

function RegisterForm({
  initial,
  isNew,
  document,
  categories,
}: {
  readonly initial: AssetRegisterForm;
  readonly isNew: boolean;
  readonly document: AssetRegisterDocument | undefined;
  readonly categories: readonly AssetCategoryMaster[];
}) {
  const t = useTranslations("accounting.assetRegister");
  const tc = useTranslations("common");
  const money = useAmountFormatter();
  const navigate = useNavigate();
  const { dateFormat, defaultCurrencyCode, userId } = useProfile();
  const { canWrite, can } = useCan();
  const currencies = useCurrencyAll();
  const periods = useGlPeriods();
  const create = useCreateAssetRegister();
  const update = useUpdateAssetRegister();
  const remove = useDeleteAssetRegister();
  const action = useAssetRegisterAction();
  const [form, setForm] = useState(initial);
  const [baseline, setBaseline] = useState(initial);
  const [editing, setEditing] = useState(isNew);
  const [confirmation, setConfirmation] = useState<
    "delete" | "submit" | "cancel" | null
  >(null);
  const [voidOpen, setVoidOpen] = useState(false);
  const [workflowDialog, setWorkflowDialog] = useState<
    "approve" | "sendback" | "reject" | null
  >(null);
  const [reason, setReason] = useState("");
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const sendingBack = workflowDialog === "sendback";
  const stagesQuery = useAssetRegisterPreviousStages(document?.id, sendingBack);
  const isDraft = form.status === "draft";
  const readonly = !editing || !canWrite;
  const opening = form.registerType === "opening";
  const busy =
    create.isPending ||
    update.isPending ||
    remove.isPending ||
    action.isPending;
  const dirty = editing && JSON.stringify(form) !== JSON.stringify(baseline);
  useUnsavedChanges(dirty);
  const amounts = registerAmounts(form);
  const sameAsBase = form.currency === defaultCurrencyCode;
  const baseCurrency = document?.base_currency_code ?? defaultCurrencyCode;

  // in_review → backend allowed_actions only · ทุก action AND canWrite
  const actions =
    !isNew && canWrite && !editing && document
      ? assetRegisterActionsAllowed(assetRegisterActions(document), can)
      : [];
  // submit ตรวจงวดของวันที่ใบ · void ใบที่ post แล้วตรวจงวดของวันนี้ (backend ตรวจซ้ำเสมอ)
  const docPeriod = assetPeriodState(periods.data, form.docDate);
  const todayPeriod = assetPeriodState(
    periods.data,
    isoToDateInput(new Date().toISOString()),
  );
  const docPeriodClosed =
    (isDraft || form.status === "in_review") &&
    !!docPeriod &&
    docPeriod !== "open";
  const voidPeriodClosed =
    form.status === "posted" && !!todayPeriod && todayPeriod !== "open";
  const canSubmit = actions.includes("submit");
  useClaimFormPrimary(canSubmit);
  const canVoid = actions.includes("void");
  const canDelete = actions.includes("delete");
  const inReview = form.status === "in_review";
  const showCreatorHint =
    inReview &&
    !!userId &&
    !!document &&
    document.created_by_id === userId &&
    !document.allowed_actions?.includes("approve") &&
    (document.allowed_actions?.length ?? 0) > 0;

  const set = <K extends keyof AssetRegisterForm>(
    key: K,
    value: AssetRegisterForm[K],
  ) => setForm((previous) => ({ ...previous, [key]: value }));
  const currencyOf = (code: string) =>
    currencies.data?.find((row) => row.code === code);
  const categoryOptions = categories.filter(
    (row) => row.is_active || row.id === form.categoryId,
  );
  const currencyOptions = [
    ...new Set([
      form.currency,
      ...(currencies.data ?? [])
        .filter((row) => row.is_active)
        .map((row) => row.code),
    ]),
  ];
  const dates = (value: string) =>
    value ? formatDate(value, dateFormat) : null;
  const numberValue = (value: string) => (value === "" ? 0 : Number(value));
  const life = lifeParts(form.usefulLifeMonths);
  const lifeText = life
    ? t("lifeText", {
        months: form.usefulLifeMonths ?? 0,
        years: life.years,
        rest: life.months,
      })
    : null;

  function changeType(value: AssetRegisterType) {
    setForm((previous) => ({
      ...previous,
      registerType: value,
      ...(value === "normal" && { openingAccumDep: 0, openingAsOfDate: "" }),
    }));
  }
  function changeCategory(id: string) {
    const category = categories.find((row) => row.id === id);
    if (category) setForm((previous) => applyCategory(previous, category));
  }
  function changeCurrency(code: string) {
    const currency = currencyOf(code);
    setForm((previous) => ({
      ...previous,
      currency: code,
      currencyId: currency?.id ?? previous.currencyId,
      rate:
        code === defaultCurrencyCode
          ? 1
          : Number(currency?.exchange_rate) || previous.rate,
    }));
  }
  function save(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || !editing || busy) return;
    const invalid = registerViolation(form);
    if (invalid) {
      setError(t(`errors.${invalid}`));
      return;
    }
    setError("");
    const payload = toAssetRegisterPayload(form, defaultCurrencyCode);
    if (isNew)
      create.mutate(payload, {
        onSuccess: (response) => {
          setEditing(false);
          setBaseline(form);
          toast.success(t("saved"));
          navigate(`${ASSET_REGISTER_PATH}/${response.data.id}`, {
            replace: true,
          });
        },
      });
    else
      update.mutate(
        {
          id: form.id,
          ...payload,
          ...(form.version !== null && { doc_version: form.version }),
        },
        {
          onSuccess: () => {
            setEditing(false);
            toast.success(t("saved"));
          },
        },
      );
  }
  function cancel() {
    if (isNew) navigate(ASSET_REGISTER_PATH);
    else {
      setForm(baseline);
      setEditing(false);
      setError("");
    }
    setConfirmation(null);
  }
  function confirmAction() {
    if (confirmation === "delete")
      remove.mutate(form.id, {
        onSuccess: () => {
          toast.success(t("deleted"));
          navigate(ASSET_REGISTER_PATH);
        },
      });
    else if (confirmation === "submit")
      action.mutate(
        {
          id: form.id,
          action: "submit",
          doc_version: form.version ?? undefined,
        },
        {
          onSuccess: () => {
            toast.success(t("submitted"));
            setConfirmation(null);
          },
          onError: () => setConfirmation(null),
        },
      );
    else cancel();
  }
  function closeVoid() {
    setVoidOpen(false);
    setReason("");
  }
  function voidRegister() {
    action.mutate(
      {
        id: form.id,
        action: "void",
        doc_version: form.version ?? undefined,
        reason: reason.trim(),
      },
      {
        onSuccess: () => {
          toast.success(t("voided"));
          closeVoid();
        },
      },
    );
  }
  function closeWorkflowDialog() {
    setWorkflowDialog(null);
    setReason("");
    setStage("");
  }
  function workflowAction() {
    if (!workflowDialog || !canWrite) return;
    const note = reason.trim();
    action.mutate(
      {
        id: form.id,
        action: sendingBack ? "review" : workflowDialog,
        doc_version: form.version ?? undefined,
        ...(workflowDialog === "reject" && { reason: note }),
        ...(sendingBack && { stage, ...(note && { reason: note }) }),
      },
      {
        onSuccess: () => {
          toast.success(
            t(
              workflowDialog === "approve"
                ? "approved"
                : sendingBack
                  ? "sentBack"
                  : "rejected",
            ),
          );
          closeWorkflowDialog();
        },
      },
    );
  }

  const showUnits = form.status === "posted" || form.status === "void";
  const units = document?.units ?? [];

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-4 px-4">
      <FormToolbar
        title={form.code || t("newRegister")}
        mode={editing ? (isNew ? "add" : "edit") : "view"}
        formId={FORM_ID}
        isPending={create.isPending || update.isPending}
        flush
        badges={
          <>
            <StatusChip
              status={form.status}
              label={t(`statuses.${form.status}`)}
            />
            {inReview && document?.workflow_current_stage && (
              <span className="text-muted-foreground text-xs">
                {t("stageLabel", { stage: document.workflow_current_stage })}
              </span>
            )}
          </>
        }
        onBack={() =>
          dirty ? setConfirmation("cancel") : navigate(ASSET_REGISTER_PATH)
        }
        onCancel={() => (dirty ? setConfirmation("cancel") : cancel())}
        onEdit={
          !editing && isDraft && !isNew && canWrite
            ? () => setEditing(true)
            : undefined
        }
        onDelete={
          !editing && canDelete ? () => setConfirmation("delete") : undefined
        }
        deleteIsPending={remove.isPending}
        submitLabel={tc("saveDraft")}
      >
        {actions.includes("approve") && (
          <Button
            type="button"
            size="sm"
            disabled={busy}
            onClick={() => setWorkflowDialog("approve")}
            title={t("approve")}
          >
            <Check />
            <ToolbarLabel>{t("approve")}</ToolbarLabel>
          </Button>
        )}
        {actions.includes("sendback") && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => setWorkflowDialog("sendback")}
            title={t("sendBack")}
          >
            <Undo2 />
            <ToolbarLabel>{t("sendBack")}</ToolbarLabel>
          </Button>
        )}
        {actions.includes("reject") && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={DESTRUCTIVE_ACTION}
            disabled={busy}
            onClick={() => setWorkflowDialog("reject")}
            title={t("reject")}
          >
            <X />
            <ToolbarLabel>{t("reject")}</ToolbarLabel>
          </Button>
        )}
        {showCreatorHint && (
          <span className="text-muted-foreground text-xs">
            {t("creatorCannotApproveHint")}
          </span>
        )}
        {canVoid && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={DESTRUCTIVE_ACTION}
            disabled={busy || voidPeriodClosed}
            onClick={() => setVoidOpen(true)}
            title={voidPeriodClosed ? t("voidPeriodClosed") : t("void")}
          >
            <Ban />
            <ToolbarLabel>{t("void")}</ToolbarLabel>
          </Button>
        )}
      </FormToolbar>
      <form
        id={FORM_ID}
        onSubmit={save}
        // block ไม่ใช่ flex-col: CompactSection เป็น flex-1 (ไว้ยืดเท่าการ์ดคู่) ถ้าอยู่ใน flex-col จะยืดเต็มความสูงจอ
        className="min-w-0 flex-1"
      >
        {form.status === "void" && document?.void_reason && (
          <p role="status" className="text-muted-foreground mb-3 text-xs">
            {t("voidedBecause", { reason: document.void_reason })}
          </p>
        )}
        {docPeriodClosed && !editing && (
          <p role="alert" className="text-warning-ink mb-3 text-xs">
            {t(
              docPeriod === "module_closed"
                ? "periodModuleClosed"
                : "periodGlClosed",
            )}
          </p>
        )}
        {error && (
          <p role="alert" className="text-destructive mb-3 text-xs">
            {error}
          </p>
        )}
        <CompactSection title={t("sections.document")} first>
          <FieldGrid dense={readonly}>
            <Cell
              label={t("code")}
              readonly={readonly || !isDraft}
              value={form.code || t("autoNumber")}
              htmlFor="asset-register-code"
              hint={
                isDraftDocNo(form.code)
                  ? t("draftNumberHint")
                  : readonly
                    ? null
                    : t("codeHint")
              }
            >
              <FieldInput
                id="asset-register-code"
                value={isDraftDocNo(form.code) ? "" : form.code}
                maxLength={30}
                placeholder={t("autoNumber")}
                onChange={(event) => set("code", event.target.value)}
              />
            </Cell>
            <Cell
              label={t("registerType")}
              readonly={readonly}
              value={t(`types.${form.registerType}`)}
              htmlFor="asset-register-type"
            >
              <FieldSelect
                id="asset-register-type"
                value={form.registerType}
                onValueChange={(value) =>
                  changeType(value as AssetRegisterType)
                }
              >
                <SelectContent>
                  {ASSET_REGISTER_TYPES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(`types.${value}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </FieldSelect>
            </Cell>
            <Cell
              label={t("docDate")}
              readonly={readonly}
              value={dates(form.docDate)}
              required
            >
              <FieldDatePicker
                className="w-full"
                value={form.docDate}
                onValueChange={(value) => set("docDate", isoToDateInput(value))}
                hideClear
              />
            </Cell>
            <Cell
              label={t("name")}
              readonly={readonly}
              value={form.name}
              htmlFor="asset-register-name"
              required
              wide
            >
              <FieldInput
                id="asset-register-name"
                value={form.name}
                maxLength={255}
                required
                onChange={(event) => set("name", event.target.value)}
              />
            </Cell>
            <Cell
              label={t("category")}
              readonly={readonly}
              value={form.categoryLabel}
              htmlFor="asset-register-category"
              required
              hint={
                !readonly && categoryOptions.length === 0
                  ? t("noCategories")
                  : null
              }
            >
              <FieldSelect
                id="asset-register-category"
                placeholder={t("categoryPlaceholder")}
                value={form.categoryId}
                onValueChange={changeCategory}
              >
                <SelectContent>
                  {categoryOptions.map((row) => (
                    <SelectItem key={row.id} value={row.id}>
                      {row.code} · {row.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </FieldSelect>
            </Cell>
            <Cell
              label={t("department")}
              readonly={readonly}
              value={form.departmentLabel}
            >
              <LookupDepartment
                value={form.departmentId}
                onValueChange={(value) => set("departmentId", value)}
              />
            </Cell>
            <Cell
              label={t("location")}
              readonly={readonly}
              value={form.locationLabel}
            >
              <LookupLocation
                value={form.locationId}
                defaultLabel={form.locationLabel}
                onValueChange={(value) => set("locationId", value)}
              />
            </Cell>
            <Cell
              label={t("sourceDoc")}
              readonly={readonly}
              value={form.sourceDocRef}
              htmlFor="asset-register-source"
            >
              <FieldInput
                id="asset-register-source"
                value={form.sourceDocRef}
                maxLength={100}
                onChange={(event) => set("sourceDocRef", event.target.value)}
              />
            </Cell>
            <Cell
              label={t("description")}
              readonly={readonly}
              value={form.description}
              htmlFor="asset-register-description"
              wide
            >
              <FieldInput
                id="asset-register-description"
                value={form.description}
                maxLength={255}
                onChange={(event) => set("description", event.target.value)}
              />
            </Cell>
            {document?.gl_jv_id && (
              <div className="min-w-0">
                <div className="text-muted-foreground text-xs">
                  {t("journal")}
                </div>
                <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs font-medium">
                  <Link
                    className="text-primary hover:underline"
                    to={`${JV_PATH}/${document.gl_jv_id}`}
                  >
                    {document.gl_jv_no || t("journal")}
                  </Link>
                  {document.void_gl_jv_id && (
                    <Link
                      className="text-primary hover:underline"
                      to={`${JV_PATH}/${document.void_gl_jv_id}`}
                    >
                      {t("voidJournal")}
                    </Link>
                  )}
                </div>
              </div>
            )}
          </FieldGrid>
        </CompactSection>
        <CompactSection
          title={t("sections.cost")}
          description={opening ? t("openingHint") : t("normalHint")}
        >
          <FieldGrid dense={readonly}>
            <Cell
              label={t("quantity")}
              readonly={readonly}
              value={form.quantity}
              htmlFor="asset-register-quantity"
              required
            >
              <FieldInput
                id="asset-register-quantity"
                type="number"
                min="1"
                max={MAX_REGISTER_QUANTITY}
                step="1"
                value={form.quantity || ""}
                required
                className="tabular-nums"
                onChange={(event) =>
                  set("quantity", numberValue(event.target.value))
                }
              />
            </Cell>
            <Cell
              label={t("currency")}
              readonly={readonly}
              value={
                sameAsBase
                  ? form.currency
                  : `${form.currency} | ${form.rate.toFixed(5)}`
              }
              htmlFor="asset-register-currency"
            >
              <FieldSelect
                id="asset-register-currency"
                value={form.currency}
                onValueChange={changeCurrency}
              >
                <SelectContent>
                  {currencyOptions.map((code) => (
                    <SelectItem key={code} value={code}>
                      {code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </FieldSelect>
            </Cell>
            {!readonly && !sameAsBase && (
              <Cell
                label={t("exchangeRate")}
                readonly={false}
                htmlFor="asset-register-rate"
                required
              >
                <FieldInput
                  id="asset-register-rate"
                  type="number"
                  min="0.00001"
                  step="0.00001"
                  value={form.rate || ""}
                  required
                  className="tabular-nums"
                  onChange={(event) =>
                    set("rate", numberValue(event.target.value))
                  }
                />
              </Cell>
            )}
            <Cell
              label={t("unitCost")}
              readonly={readonly}
              value={`${money(form.unitCost)} ${form.currency}`}
              htmlFor="asset-register-unit-cost"
              required
            >
              <FieldInput
                id="asset-register-unit-cost"
                type="number"
                min="0.01"
                step="0.01"
                value={form.unitCost || ""}
                required
                className="tabular-nums"
                onChange={(event) =>
                  set("unitCost", numberValue(event.target.value))
                }
              />
            </Cell>
            <Cell
              label={t("method")}
              readonly={readonly}
              value={t(`methods.${form.method}`)}
              htmlFor="asset-register-method"
            >
              <FieldSelect
                id="asset-register-method"
                value={form.method}
                onValueChange={(value) =>
                  setForm((previous) => ({
                    ...previous,
                    method: value as AssetRegisterForm["method"],
                    ...(value === "none" && {
                      usefulLifeMonths: null,
                      openingAccumDep: 0,
                    }),
                  }))
                }
              >
                <SelectContent>
                  {DEPRECIATION_METHODS.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(`methods.${value}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </FieldSelect>
            </Cell>
            {form.method !== "none" && (
              <Cell
                label={t("usefulLife")}
                readonly={readonly}
                value={lifeText}
                htmlFor="asset-register-life"
                required
                hint={readonly ? null : lifeText}
              >
                <FieldInput
                  id="asset-register-life"
                  type="number"
                  min="1"
                  step="1"
                  value={form.usefulLifeMonths ?? ""}
                  required
                  className="tabular-nums"
                  onChange={(event) =>
                    set(
                      "usefulLifeMonths",
                      event.target.value === ""
                        ? null
                        : Number(event.target.value),
                    )
                  }
                />
              </Cell>
            )}
            {form.method !== "none" && (
              <Cell
                label={t("depreciationStart")}
                readonly={readonly}
                value={dates(form.depreciationStartDate)}
                hint={readonly ? null : t("depreciationStartHint")}
              >
                <FieldDatePicker
                  className="w-full"
                  value={form.depreciationStartDate}
                  onValueChange={(value) =>
                    set("depreciationStartDate", isoToDateInput(value))
                  }
                />
              </Cell>
            )}
            <Cell
              label={t("salvageValue", { currency: baseCurrency })}
              readonly={readonly}
              value={money(amounts.salvage)}
              htmlFor="asset-register-salvage"
              hint={
                form.salvageValue === null && form.categoryId
                  ? t("salvageDefaultHint", {
                      rate: form.categorySalvageRate,
                    })
                  : null
              }
            >
              <FieldInput
                id="asset-register-salvage"
                type="number"
                min="0"
                step="0.01"
                value={form.salvageValue ?? ""}
                placeholder={money(amounts.salvage)}
                className="tabular-nums"
                onChange={(event) =>
                  set(
                    "salvageValue",
                    event.target.value === ""
                      ? null
                      : Number(event.target.value),
                  )
                }
              />
            </Cell>
            {opening && (
              <Cell
                label={t("openingAsOf")}
                readonly={readonly}
                value={dates(form.openingAsOfDate)}
                required
              >
                <FieldDatePicker
                  className="w-full"
                  value={form.openingAsOfDate}
                  onValueChange={(value) =>
                    set("openingAsOfDate", isoToDateInput(value))
                  }
                />
              </Cell>
            )}
            {opening && form.method !== "none" && (
              <Cell
                label={t("openingAccumDep", { currency: baseCurrency })}
                readonly={readonly}
                value={money(form.openingAccumDep)}
                htmlFor="asset-register-opening-accum"
                hint={t("openingAccumHint", {
                  max: money(Math.max(amounts.depreciable, 0)),
                })}
              >
                <FieldInput
                  id="asset-register-opening-accum"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.openingAccumDep || ""}
                  className="tabular-nums"
                  onChange={(event) =>
                    set("openingAccumDep", numberValue(event.target.value))
                  }
                />
              </Cell>
            )}
          </FieldGrid>
        </CompactSection>
        {showUnits && (
          <CompactSection
            title={t("sections.units")}
            count={units.length}
            description={form.status === "void" ? t("unitsVoidHint") : null}
            frameless
          >
            {/* ใบ void ที่ปลดชิ้นแล้ว: คำอธิบายของ section พอ ไม่ต้องบอกว่า "จะสร้างเมื่อ post" */}
            {(units.length > 0 || form.status === "posted") && (
              <AssetRegisterUnits units={units} currency={baseCurrency} />
            )}
          </CompactSection>
        )}
        <div className="mt-5" />
        <SummaryFooterBar
          hasRecord
          items={[
            {
              key: "total",
              label: t("totalCost"),
              value: money(amounts.total),
              suffix: form.currency,
            },
            {
              key: "baseUnit",
              label: t("baseUnitCost"),
              value: money(amounts.baseUnitCost),
              suffix: baseCurrency,
            },
            {
              key: "baseTotal",
              label: t("acquisitionCost"),
              value: money(amounts.baseTotal),
              suffix: baseCurrency,
              emphasis: true,
            },
          ]}
        >
          {canSubmit && (
            <Button
              type="button"
              size="sm"
              disabled={busy || form.version === null || docPeriodClosed}
              title={docPeriodClosed ? t("submitPeriodClosed") : undefined}
              onClick={() => setConfirmation("submit")}
            >
              <Send />
              {tc("submit")}
            </Button>
          )}
        </SummaryFooterBar>
      </form>
      <ConfirmDialog
        open={confirmation !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmation(null);
        }}
        title={t(`${confirmation ?? "cancel"}Confirm`)}
        description={
          confirmation === "cancel"
            ? t("discardHint")
            : confirmation === "submit"
              ? t(opening ? "submitOpeningHint" : "submitHint")
              : t("deleteHint")
        }
        variant={confirmation === "delete" ? "destructive" : "default"}
        onConfirm={confirmAction}
      />
      <Dialog
        open={voidOpen}
        onOpenChange={(open) => {
          if (!open && !action.isPending) closeVoid();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("voidConfirm")}</DialogTitle>
            <DialogDescription>
              {form.status === "posted"
                ? t(opening ? "voidPostedOpeningHint" : "voidPostedHint")
                : t("voidDraftHint")}
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="asset-register-void-reason" required>
              {t("voidReason")}
            </FieldLabel>
            <Textarea
              id="asset-register-void-reason"
              value={reason}
              maxLength={255}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={action.isPending}
              onClick={closeVoid}
            >
              {tc("cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={action.isPending || !reason.trim()}
              onClick={voidRegister}
            >
              {t("void")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={workflowDialog !== null}
        onOpenChange={(open) => {
          if (!open && !action.isPending) closeWorkflowDialog();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {workflowDialog
                ? t(sendingBack ? "sendBackTitle" : `${workflowDialog}Title`)
                : ""}
            </DialogTitle>
            {!sendingBack && workflowDialog && (
              <DialogDescription>
                {t(`${workflowDialog}Confirm`, { number: form.code })}
              </DialogDescription>
            )}
          </DialogHeader>
          {sendingBack && (
            <SendBackFields
              labels={{
                stage: t("sendBackStage"),
                stagePlaceholder: t("sendBackStagePlaceholder"),
                stagesError: t("sendBackStagesError"),
                noStages: t("sendBackNoStages"),
              }}
              stage={stage}
              onStageChange={setStage}
              stages={stagesQuery.data ?? []}
              isLoading={stagesQuery.isLoading}
              isError={stagesQuery.isError}
            />
          )}
          {(workflowDialog === "reject" || sendingBack) && (
            <Field>
              <FieldLabel
                htmlFor="asset-register-workflow-reason"
                required={workflowDialog === "reject"}
              >
                {sendingBack ? t("sendBackNote") : t("rejectReason")}
              </FieldLabel>
              <Textarea
                id="asset-register-workflow-reason"
                value={reason}
                maxLength={255}
                onChange={(event) => setReason(event.target.value)}
              />
            </Field>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={action.isPending}
              onClick={closeWorkflowDialog}
            >
              {tc("cancel")}
            </Button>
            <Button
              type="button"
              variant={workflowDialog === "reject" ? "destructive" : "default"}
              disabled={
                action.isPending ||
                (workflowDialog === "reject" && !reason.trim()) ||
                (sendingBack && !stage)
              }
              onClick={workflowAction}
            >
              {workflowDialog
                ? t(sendingBack ? "sendBack" : workflowDialog)
                : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
