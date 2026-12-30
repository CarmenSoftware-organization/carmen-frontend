import { PrintDocumentButton } from "@/components/print-document-button";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowRightLeft,
  Ban,
  Check,
  Copy,
  PackageMinus,
  Send,
  Undo2,
  X,
} from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { LineDimensionStrip } from "@/components/dimension/line-dimension-strip";
import { LookupAssetDepartment } from "@/components/lookup/lookup-asset-department";
import { LookupAssetLocation } from "@/components/lookup/lookup-asset-location";
import { LookupCostCenter } from "@/components/lookup/lookup-cost-center";
import { LookupUnit } from "@/components/lookup/lookup-unit";
import { lookupLabel } from "@/types/lookup";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useGlPeriods } from "@/hooks/use-accounting-master";
import { useBuCode } from "@/hooks/use-bu-code";
import { PERMISSIONS } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import { useCurrencyAll } from "@/hooks/use-currency";
import { useCostCenterById } from "@/hooks/use-cost-center";
import { useGlDimensions } from "@/hooks/use-gl-dimensions";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { formatDate, isoToDateInput } from "@/lib/date-utils";
import { isDraftDocNo } from "@/lib/draft-doc-no";
import type {
  AssetCategoryLegKey,
  AssetCategoryMaster,
  AssetDepartmentMaster,
} from "@/types/accounting-master";
import { assetCategoryLookupCrud } from "@/hooks/use-asset-master";
import { SendBackFields } from "../shared/send-back-fields";
import {
  ASSET_REGISTER_PATH,
  LEG_KEYS,
  MAX_REGISTER_QUANTITY,
  applyCategory,
  applyDepartment,
  assetPeriodState,
  assetRegisterActions,
  assetRegisterActionsAllowed,
  availableAssetRegisterTabs,
  newAssetRegister,
  registerAmounts,
  registerFromDocument,
  registerUnitsSummary,
  registerViolation,
  resolveAssetRegisterTab,
  toAssetRegisterPayload,
  type AssetRegisterForm,
  type AssetRegisterTab,
} from "./asset-register-model";
import { ASSET_DISPOSAL_PATH } from "./asset-disposal-model";
import { AssetRegisterCopyDialog } from "./asset-register-copy-dialog";
import { AssetRegisterHistory } from "./asset-register-history";
import { AssetRegisterPhotos } from "./asset-register-photos";
import { AssetRegisterTransferDialog } from "./asset-register-transfer-dialog";
import { AssetRegisterDepreciationTab } from "./asset-register-depreciation-tab";
import { AssetRegisterDisposalTab } from "./asset-register-disposal-tab";
import { AssetRegisterCountingTab } from "./asset-register-counting-tab";
import { AssetRegisterGroupTab } from "./asset-register-group-tab";
import { useAssetCountsByRegister } from "./use-asset-count";
import { AssetRegisterUnits } from "./asset-register-units";
import {
  ASSET_REGISTER_TYPES,
  useAssetRegisterAction,
  useAssetRegisterDocument,
  useAssetRegisterPreviousStages,
  useAssetRegisterTransfers,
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
  const categories = assetCategoryLookupCrud.useListAll();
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
  return (
    <RegisterForm
      key={`${doc.data.id}:${doc.data.doc_version}:${doc.data.doc_status}`}
      initial={registerFromDocument(doc.data)}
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

/** CC ของหนึ่งขาในโหมดดู — ใช้ชื่อที่ response แนบมา ถ้าไม่ตรงกับค่าในฟอร์มค่อยดึงตาม id */
function CostCenterText({
  label,
  id,
  known,
}: {
  readonly label: string;
  readonly id: string | null;
  readonly known?: { id: string; code: string; name: string } | null;
}) {
  const match = known && known.id === id ? known : null;
  const fetched = useCostCenterById(id && !match ? id : undefined);
  const item = match ?? fetched.data;
  return (
    <Cell
      label={label}
      readonly
      value={item ? `${item.code} – ${item.name}` : null}
    />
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
  const [searchParams, setSearchParams] = useSearchParams();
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
  const [copyOpen, setCopyOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [workflowDialog, setWorkflowDialog] = useState<
    "approve" | "sendback" | "reject" | null
  >(null);
  const [reason, setReason] = useState("");
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  // CC ใหม่ของแผนกที่รอผู้ใช้ยืนยันว่าจะทับ CC ขา Dep Expense ที่แก้ไว้แล้วหรือไม่
  const [overwriteCc, setOverwriteCc] = useState<string | null>(null);
  const dimensionsQuery = useGlDimensions();
  const sendingBack = workflowDialog === "sendback";
  const stagesQuery = useAssetRegisterPreviousStages(document?.id, sendingBack);
  const isDraft = form.status === "draft";
  // บันทึกใบใหม่ต้อง create · แก้ใบเดิมต้อง update (gateway ปฏิเสธถ้าขาด)
  const canSave =
    canWrite &&
    can(
      isNew
        ? PERMISSIONS.accounting.asset.create
        : PERMISSIONS.accounting.asset.update,
    );
  const readonly = !editing || !canSave;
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
  // โอนย้ายเฉพาะใบ posted ในโหมดดู · backend ตรวจ posted + สิทธิ์ซ้ำ
  const canTransfer =
    !isNew &&
    !editing &&
    canWrite &&
    !!document &&
    form.status === "posted" &&
    can(PERMISSIONS.accounting.asset.transfer);
  // ทางลัดเปิดใบ Disposal ใหม่ที่เลือกใบนี้ไว้ — เฉพาะใบ posted ที่ยังมีชิ้นไม่ถูกจำหน่าย
  const canDispose =
    !isNew &&
    !editing &&
    canWrite &&
    !!document &&
    form.status === "posted" &&
    can(PERMISSIONS.accounting.asset.create) &&
    (document.units ?? []).some((unit) => unit.status !== "disposed");
  const transfersQuery = useAssetRegisterTransfers(
    form.status === "posted" || form.status === "void"
      ? document?.id
      : undefined,
  );
  // backend ส่ง last_transfer_date มากับใบ · ถ้ายังไม่ส่ง ใช้รายการโอนล่าสุด (ใหม่สุดก่อน)
  const lastTransferDate =
    document?.last_transfer_date ?? transfersQuery.data?.[0]?.transfer_date;
  const counting = useAssetCountsByRegister(
    !isNew && form.status !== "draft" && form.status !== "in_review"
      ? document?.id
      : undefined,
  );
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
  const category = categories.find((row) => row.id === form.categoryId);
  const lifeNotWholeYears = form.calcDepre && form.lifeYears === null;
  const visibleLegs = LEG_KEYS.filter(
    (key) => form.calcDepre || key === "asset_cost",
  );
  const accountRef = (key: AssetCategoryLegKey) =>
    key === "asset_cost"
      ? category?.tb_asset_account
      : key === "accum_dep"
        ? category?.tb_accum_dep_account
        : category?.tb_dep_expense_account;
  // ซ่อน dimension ที่ปิดใช้งาน เว้นแต่ขานั้นมีค่าบันทึกไว้แล้ว
  const dimensionsFor = (key: AssetCategoryLegKey) =>
    (dimensionsQuery.data ?? []).filter(
      (d) =>
        d.is_active ||
        form.legs[key].dimensions.some((ref) => ref.dimension_id === d.id),
    );
  const patchLeg = (
    key: AssetCategoryLegKey,
    patch: Partial<AssetRegisterForm["legs"][AssetCategoryLegKey]>,
  ) =>
    setForm((previous) => ({
      ...previous,
      legs: {
        ...previous.legs,
        [key]: { ...previous.legs[key], ...patch, touched: true },
      },
    }));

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
  function changeDepartment(id: string | null, item?: AssetDepartmentMaster) {
    const result = applyDepartment(
      form,
      id
        ? {
            id,
            label: item ? `${item.code} · ${item.name}` : "",
            costCenterId: item?.cost_center_id ?? null,
          }
        : null,
    );
    setForm(result.form);
    setOverwriteCc(result.overwriteCostCenterId);
  }
  function confirmOverwriteCc() {
    if (overwriteCc)
      setForm((previous) => ({
        ...previous,
        legs: {
          ...previous.legs,
          dep_expense: {
            ...previous.legs.dep_expense,
            costCenterId: overwriteCc,
            touched: false,
          },
        },
      }));
    setOverwriteCc(null);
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
    if (!canSave || !editing || busy) return;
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
  const tabs = availableAssetRegisterTabs(form.status);
  const activeTab = resolveAssetRegisterTab(
    searchParams.get("tab"),
    form.status,
  );
  // replace: สลับแท็บไม่เพิ่มประวัติ · ฟอร์ม Register mount ค้างไว้ทุกแท็บ จึงไม่เสียค่าที่แก้ค้าง
  const changeTab = (value: string) =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set("tab", value as AssetRegisterTab);
        return next;
      },
      { replace: true },
    );
  const summary = registerUnitsSummary(units);

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-4 px-4">
      <FormToolbar
        title={form.code || t("newRegister")}
        mode={editing ? (isNew ? "add" : "edit") : "view"}
        formId={FORM_ID}
        isPending={create.isPending || update.isPending}
        activity={
          !isNew && document
            ? { id: document.id, label: form.code || undefined }
            : undefined
        }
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
          !editing &&
          isDraft &&
          !isNew &&
          canWrite &&
          can(PERMISSIONS.accounting.asset.update)
            ? () => setEditing(true)
            : undefined
        }
        onDelete={
          !editing && canDelete ? () => setConfirmation("delete") : undefined
        }
        deleteIsPending={remove.isPending}
        submitLabel={tc("saveDraft")}
      >
        {!editing && !isNew && document && (
          <PrintDocumentButton
            documentType="ASSET_REGISTER"
            documentId={document.id}
          />
        )}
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
        {!isNew &&
          !editing &&
          canWrite &&
          can(PERMISSIONS.accounting.asset.create) &&
          document && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => setCopyOpen(true)}
              title={t("copy")}
            >
              <Copy />
              <ToolbarLabel>{t("copy")}</ToolbarLabel>
            </Button>
          )}
        {canTransfer && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => setTransferOpen(true)}
            title={t("transfer")}
          >
            <ArrowRightLeft />
            <ToolbarLabel>{t("transfer")}</ToolbarLabel>
          </Button>
        )}
        {canDispose && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() =>
              navigate(
                `${ASSET_DISPOSAL_PATH}/new?register=${encodeURIComponent(document.id)}`,
              )
            }
            title={t("dispose")}
          >
            <PackageMinus />
            <ToolbarLabel>{t("dispose")}</ToolbarLabel>
          </Button>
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
        {showUnits && (
          <dl
            aria-label={t("summary.nbv")}
            className="bg-card mb-3 grid grid-cols-2 gap-3 rounded-lg border px-3 py-2 text-xs sm:grid-cols-4"
          >
            {(
              [
                ["remainQty", String(summary.remainQty)],
                ["nbv", money(summary.nbv)],
                [
                  "lastTransfer",
                  lastTransferDate ? (dates(lastTransferDate) ?? "—") : "—",
                ],
                [
                  "lastCountDate",
                  counting.data?.last_count_date
                    ? (dates(counting.data.last_count_date) ?? "—")
                    : "—",
                ],
              ] as const
            ).map(([key, value]) => (
              <div key={key} className="min-w-0">
                <dt className="text-muted-foreground">
                  {key === "nbv"
                    ? `${t("summary.nbv")} (${baseCurrency})`
                    : t(`summary.${key}`)}
                </dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <Tabs
          value={activeTab}
          onValueChange={changeTab}
          className="min-w-0 flex-1"
        >
          {tabs.length > 1 && (
            <div className="shrink-0 overflow-x-auto overflow-y-hidden pb-1">
              <TabsList variant="line">
                {tabs.map((tab) => (
                  <TabsTrigger key={tab} value={tab}>
                    {t(`tabs.${tab}`)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
          )}
          <TabsContent
            value="register"
            forceMount
            className="data-[state=inactive]:hidden"
          >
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
                    onValueChange={(value) =>
                      set("docDate", isoToDateInput(value))
                    }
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
                  label={t("acquireDate")}
                  readonly={readonly}
                  value={dates(form.acquireDate)}
                  required
                >
                  <FieldDatePicker
                    className="w-full"
                    value={form.acquireDate}
                    onValueChange={(value) =>
                      set("acquireDate", isoToDateInput(value))
                    }
                    hideClear
                  />
                </Cell>
                {readonly && lastTransferDate && (
                  <Cell
                    label={t("lastTransferDate")}
                    readonly
                    value={dates(lastTransferDate)}
                  />
                )}
                <Cell
                  label={t("invoiceDate")}
                  readonly={readonly}
                  value={dates(form.invoiceDate)}
                >
                  <FieldDatePicker
                    className="w-full"
                    value={form.invoiceDate}
                    onValueChange={(value) =>
                      set("invoiceDate", isoToDateInput(value))
                    }
                  />
                </Cell>
                <Cell
                  label={t("invoiceNo")}
                  readonly={readonly}
                  value={form.invoiceNo}
                  htmlFor="asset-register-invoice-no"
                >
                  <FieldInput
                    id="asset-register-invoice-no"
                    value={form.invoiceNo}
                    maxLength={50}
                    onChange={(event) => set("invoiceNo", event.target.value)}
                  />
                </Cell>
                <Cell
                  label={t("vendor")}
                  readonly={readonly}
                  value={form.vendorName}
                  htmlFor="asset-register-vendor"
                >
                  <FieldInput
                    id="asset-register-vendor"
                    value={form.vendorName}
                    maxLength={200}
                    onChange={(event) => set("vendorName", event.target.value)}
                  />
                </Cell>
                <Cell
                  label={t("holder")}
                  readonly={readonly}
                  value={form.holderName}
                  htmlFor="asset-register-holder"
                >
                  <FieldInput
                    id="asset-register-holder"
                    value={form.holderName}
                    maxLength={200}
                    onChange={(event) => set("holderName", event.target.value)}
                  />
                </Cell>
                <Cell
                  label={t("barcode")}
                  readonly={readonly}
                  value={form.barcode}
                  htmlFor="asset-register-barcode"
                >
                  <FieldInput
                    id="asset-register-barcode"
                    value={form.barcode}
                    maxLength={50}
                    onChange={(event) => set("barcode", event.target.value)}
                  />
                </Cell>
                <Cell
                  label={t("assetLocation")}
                  readonly={readonly}
                  value={form.assetLocationLabel}
                  required
                >
                  <LookupAssetLocation
                    value={form.assetLocationId || null}
                    defaultLabel={form.assetLocationLabel || undefined}
                    onValueChange={(id, item) =>
                      setForm((previous) => ({
                        ...previous,
                        assetLocationId: id ?? "",
                        assetLocationLabel: item
                          ? `${item.code} · ${item.name}`
                          : "",
                      }))
                    }
                  />
                </Cell>
                <Cell
                  label={t("assetDepartment")}
                  readonly={readonly}
                  value={form.assetDepartmentLabel}
                  required
                >
                  <LookupAssetDepartment
                    value={form.assetDepartmentId || null}
                    defaultLabel={form.assetDepartmentLabel || undefined}
                    onValueChange={changeDepartment}
                  />
                </Cell>
                <Cell
                  label={t("specification")}
                  readonly={readonly}
                  value={form.specification}
                  htmlFor="asset-register-specification"
                  wide
                >
                  <FieldInput
                    id="asset-register-specification"
                    value={form.specification}
                    maxLength={1000}
                    onChange={(event) =>
                      set("specification", event.target.value)
                    }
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
                    onChange={(event) =>
                      set("sourceDocRef", event.target.value)
                    }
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
            <CompactSection title={t("sections.photos")}>
              <AssetRegisterPhotos
                registerId={document?.id}
                photos={document?.photos ?? []}
                editable={
                  canWrite &&
                  can(PERMISSIONS.accounting.asset.update) &&
                  form.status !== "void"
                }
              />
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
                  label={t("unit")}
                  readonly={readonly}
                  value={form.unitLabel || null}
                  htmlFor="asset-register-unit"
                >
                  <LookupUnit
                    value={form.unitId}
                    defaultLabel={form.unitLabel}
                    onValueChange={(id) => {
                      set("unitId", id);
                      if (!id) set("unitLabel", "");
                    }}
                    onItemChange={(item) => set("unitLabel", lookupLabel(item))}
                  />
                </Cell>
                <Cell
                  label={t("currency")}
                  readonly={readonly}
                  value={form.currency}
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
                <Cell
                  label={t("exchangeRate")}
                  readonly={readonly || sameAsBase}
                  value={(sameAsBase ? 1 : form.rate).toFixed(5)}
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
                  label={t("calcDepre")}
                  readonly
                  value={
                    form.categoryId ? tc(form.calcDepre ? "yes" : "no") : null
                  }
                />
                {form.calcDepre && (
                  <Cell
                    label={t("lifeYears")}
                    readonly
                    value={form.lifeYears}
                  />
                )}
                <Cell
                  label={t("salvageValue", { currency: baseCurrency })}
                  readonly
                  value={form.categoryId ? money(amounts.salvage) : null}
                />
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
                <Cell
                  label={t("openingAccumDep", { currency: baseCurrency })}
                  readonly={readonly || !opening || !form.calcDepre}
                  value={money(form.openingAccumDep)}
                  htmlFor="asset-register-opening-accum"
                  hint={
                    opening && form.calcDepre
                      ? t("openingAccumHint", {
                          max: money(Math.max(amounts.depreciable, 0)),
                        })
                      : null
                  }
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
                <Cell
                  label={t("calcMethod")}
                  readonly
                  value={
                    form.categoryId
                      ? form.calcDepre
                        ? t("calcMethodDaily")
                        : tc("no")
                      : null
                  }
                />
                {form.status === "posted" && (
                  <Cell
                    label={`${t("summary.nbv")} (${baseCurrency})`}
                    readonly
                    value={money(summary.nbv)}
                  />
                )}
              </FieldGrid>
              <p className="text-muted-foreground mt-2 text-xs">
                {t("fromCategoryHint")}
              </p>
              {lifeNotWholeYears && (
                <p role="status" className="text-warning-ink mt-1 text-xs">
                  {t("lifeNotWholeYears")}
                </p>
              )}
            </CompactSection>
            <CompactSection
              title={t("sections.legs")}
              description={t("legsHint")}
            >
              <div className="@container grid gap-3">
                {visibleLegs.map((key) => {
                  const account = accountRef(key);
                  const dimensions = dimensionsFor(key);
                  return (
                    <section
                      key={key}
                      className="grid gap-3 rounded-md border p-3 @md:grid-cols-3"
                    >
                      <h3 className="text-sm font-semibold @md:col-span-3">
                        {t(`legs.${key}`)}
                      </h3>
                      <Cell
                        label={t("legAccount")}
                        readonly
                        value={
                          account
                            ? `${account.code} · ${account.description_1}`
                            : null
                        }
                      />
                      {readonly ? (
                        <div className="min-w-0 @md:col-span-2">
                          <CostCenterText
                            label={t("legCostCenter")}
                            id={form.legs[key].costCenterId}
                            known={document?.legs?.[key]?.cost_center}
                          />
                        </div>
                      ) : (
                        <Field className="min-w-0 @md:col-span-2">
                          <FieldLabel>{t("legCostCenter")}</FieldLabel>
                          <LookupCostCenter
                            value={form.legs[key].costCenterId}
                            allowDeselect
                            modal
                            onValueChange={(id) =>
                              patchLeg(key, { costCenterId: id })
                            }
                          />
                        </Field>
                      )}
                      {dimensions.length > 0 && (
                        <Field className="min-w-0 @md:col-span-3">
                          <FieldLabel>{t("legDimensions")}</FieldLabel>
                          <LineDimensionStrip
                            dimensions={dimensions}
                            value={form.legs[key].dimensions}
                            onChange={(next) =>
                              patchLeg(key, { dimensions: next })
                            }
                            readOnly={readonly}
                            rowLabel={t(`legs.${key}`)}
                          />
                        </Field>
                      )}
                    </section>
                  );
                })}
              </div>
            </CompactSection>
          </TabsContent>
          {showUnits && (
            <TabsContent value="units">
              <CompactSection
                first
                title={t("sections.units")}
                count={units.length}
                description={form.status === "void" ? t("unitsVoidHint") : null}
                frameless
              >
                {/* ใบ void ที่ปลดชิ้นแล้ว: คำอธิบายของ section พอ ไม่ต้องบอกว่า "จะสร้างเมื่อ post" */}
                {(units.length > 0 || form.status === "posted") && (
                  <AssetRegisterUnits
                    units={units}
                    currency={baseCurrency}
                    registerName={form.name}
                    locationLabel={form.assetLocationLabel}
                    canPrintQr={can(PERMISSIONS.accounting.asset.view)}
                    registerId={document?.id ?? ""}
                    canEditSerial={
                      !!document &&
                      form.status === "posted" &&
                      can(PERMISSIONS.accounting.asset.update)
                    }
                  />
                )}
              </CompactSection>
            </TabsContent>
          )}
          {document && showUnits && (
            <TabsContent value="depreciation">
              <CompactSection first title={t("tabs.depreciation")} frameless>
                <AssetRegisterDepreciationTab
                  id={document.id}
                  active={activeTab === "depreciation"}
                />
              </CompactSection>
            </TabsContent>
          )}
          {document && showUnits && (
            <TabsContent value="disposal">
              <CompactSection first title={t("tabs.disposal")} frameless>
                <AssetRegisterDisposalTab
                  id={document.id}
                  active={activeTab === "disposal"}
                />
              </CompactSection>
            </TabsContent>
          )}
          {document && showUnits && (
            <TabsContent value="group">
              <CompactSection first title={t("tabs.group")} frameless>
                <AssetRegisterGroupTab
                  units={units}
                  canAssign={
                    canWrite &&
                    form.status === "posted" &&
                    can(PERMISSIONS.accounting.asset_group.update)
                  }
                />
              </CompactSection>
            </TabsContent>
          )}
          {document && showUnits && (
            <TabsContent value="counting">
              <CompactSection first title={t("tabs.counting")} frameless>
                <AssetRegisterCountingTab
                  rows={counting.data?.lines ?? []}
                  formatDay={dates}
                />
              </CompactSection>
            </TabsContent>
          )}
          {document && showUnits && (
            <TabsContent value="transfer">
              <CompactSection first title={t("sections.history")} frameless>
                <AssetRegisterHistory id={document.id} />
              </CompactSection>
            </TabsContent>
          )}
        </Tabs>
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
      <ConfirmDialog
        open={overwriteCc !== null}
        onOpenChange={(open) => {
          if (!open) setOverwriteCc(null);
        }}
        title={t("overwriteCcConfirm")}
        description={t("overwriteCcHint")}
        onConfirm={confirmOverwriteCc}
      />
      {document && copyOpen && (
        <AssetRegisterCopyDialog
          open={copyOpen}
          onOpenChange={setCopyOpen}
          source={{
            id: document.id,
            code: form.code,
            locationId: document.asset_location_id ?? null,
            departmentId: document.asset_department_id ?? null,
            holderName: document.holder_name ?? "",
          }}
        />
      )}
      {document && transferOpen && (
        <AssetRegisterTransferDialog
          open={transferOpen}
          onOpenChange={setTransferOpen}
          source={{
            id: document.id,
            code: form.code,
            docVersion: document.doc_version ?? undefined,
            locationId: document.asset_location_id ?? null,
            departmentId: document.asset_department_id ?? null,
            holderName: document.holder_name ?? "",
          }}
        />
      )}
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
