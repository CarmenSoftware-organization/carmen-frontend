import { PrintDocumentButton } from "@/components/print-document-button";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Ban, Check, Loader2, Send, Undo2, X } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { LookupChartOfAccountById } from "@/components/lookup/lookup-chart-of-account-by-id";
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
import { PERMISSIONS } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import { useChartOfAccountById } from "@/hooks/use-chart-of-account";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { ApiError } from "@/lib/api-error";
import { formatDate, isoToDateInput } from "@/lib/date-utils";
import { isDraftDocNo } from "@/lib/draft-doc-no";
import { cn } from "@/lib/utils";
import { SendBackFields } from "../shared/send-back-fields";
import {
  ASSET_DISPOSAL_PATH,
  DISPOSAL_PREVIEW_DEBOUNCE_MS,
  MAX_DISPOSAL_QUANTITY,
  amountsFromDocument,
  disposalAssetInfo,
  disposalFromDocument,
  disposalViolation,
  newAssetDisposal,
  toAssetDisposalPayload,
  toPreviewPayload,
  type AssetDisposalForm,
  type DisposalAmounts,
} from "./asset-disposal-model";
import {
  AssetDisposalAssetPicker,
  type AssetDisposalChoice,
} from "./asset-disposal-asset-picker";
import { AssetDisposalAssetInfoSection } from "./asset-disposal-asset-info";
import { AssetDisposalAttachments } from "./asset-disposal-attachments";
import { AssetDisposalJournalPreview } from "./asset-disposal-journal-preview";
import { assetPeriodState } from "./asset-register-model";
import {
  assetRegisterActions,
  assetRegisterActionsAllowed,
} from "./asset-register-model";
import {
  ASSET_DISPOSAL_TYPES,
  useAssetDisposalAction,
  useAssetDisposalDocument,
  useAssetDisposalPreview,
  useAssetDisposalPreviousStages,
  useCreateAssetDisposal,
  useDeleteAssetDisposal,
  useUpdateAssetDisposal,
  type AssetDisposalDocument,
  type AssetDisposalPreview,
  type AssetDisposalType,
} from "./use-asset-disposal";

const FORM_ID = "asset-disposal-form";
const DESTRUCTIVE_ACTION =
  "text-destructive hover:bg-destructive/10 hover:text-destructive";
const JV_PATH = "/general-ledger/journal-voucher";

export function Component() {
  const bu = useBuCode();
  const { id = "new" } = useParams();
  return bu ? <DisposalDetail key={`${bu}:${id}`} id={id} /> : null;
}

function DisposalDetail({ id }: { readonly id: string }) {
  const t = useTranslations("accounting.assetDisposal");
  const isNew = id === "new";
  const doc = useAssetDisposalDocument(isNew ? undefined : id);
  // ทางลัดจากหน้า Register: `?register=<id>` เลือกใบไว้ให้ (picker เลือกชิ้นเองถ้าเหลือชิ้นเดียว)
  const [searchParams] = useSearchParams();
  const registerId = searchParams.get("register") ?? "";
  if (isNew)
    return (
      <DisposalForm
        initial={{
          ...newAssetDisposal(isoToDateInput(new Date().toISOString())),
          registerId,
        }}
        isNew
        document={undefined}
      />
    );
  if (doc.isPending) return <Skeleton className="h-40 w-full" />;
  if (doc.error || !doc.data)
    return (
      <ErrorState
        error={doc.error}
        notFoundMessage={t("notFound")}
        backTo={ASSET_DISPOSAL_PATH}
        onRetry={() => doc.refetch()}
      />
    );
  return (
    <DisposalForm
      key={`${doc.data.id}:${doc.data.doc_version}:${doc.data.doc_status}`}
      initial={disposalFromDocument(doc.data)}
      isNew={false}
      document={doc.data}
    />
  );
}

/**
 * ช่องเดียวที่สลับโหมดได้ในตำแหน่งเดิม — โหมดดูเป็นป้ายจาง+ค่าเด่น (`SettingField`)
 * โหมดแก้เป็นช่องกรอกจริง (โหมดดูใช้ flag `readonly` ไม่ใช่ input ที่ disabled)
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

/** บัญชีในโหมดดู — ดึงชื่อตาม id */
function AccountText({
  label,
  id,
}: {
  readonly label: string;
  readonly id: string;
}) {
  const account = useChartOfAccountById(id || undefined);
  return (
    <SettingField
      label={label}
      value={
        account.data
          ? `${account.data.code} · ${account.data.description_1}`
          : null
      }
    />
  );
}

/** ตัวเลขสรุปหนึ่งช่อง — ป้ายจาง ค่าเด่น เลขชิดซ้ายตามหัวข้อ */
function Stat({
  label,
  value,
  hint,
  tone,
  strong,
}: {
  readonly label: string;
  readonly value: string;
  readonly hint?: string | null;
  readonly tone?: string;
  readonly strong?: boolean;
}) {
  return (
    <div className="min-w-0">
      <div className="text-muted-foreground text-xs">{label}</div>
      <div
        className={cn(
          "text-sm font-medium tabular-nums",
          strong && "font-semibold",
          tone,
        )}
      >
        {value}
      </div>
      {hint && <div className="text-muted-foreground text-xs">{hint}</div>}
    </div>
  );
}

/** กำไรสีเขียว ขาดทุนสีแดง (-ink ผ่าน contrast ทั้งสองธีม) */
const gainLossTone = (value: number) =>
  value > 0 ? "text-success-ink" : value < 0 ? "text-destructive" : undefined;

function amountsFromPreview(preview: AssetDisposalPreview): DisposalAmounts {
  return {
    saleAmount: Number(preview.sale_amount),
    vatAmount: Number(preview.vat_amount),
    costOut: Number(preview.cost_out),
    accumDepOut: Number(preview.accum_dep_out),
    depreciationToDate: Number(preview.depreciation_to_date),
    nbv: Number(preview.nbv),
    gainLoss: Number(preview.gain_loss),
  };
}

/**
 * ยอดที่แสดง: ใบที่ยังไม่ post ใช้ยอดสดจาก preview (ระหว่างรอใช้ยอดที่บันทึกไว้) · preview ล้มเหลว = ไม่แสดงยอด
 * ที่อาจเก่า (หน้าจอโชว์ข้อความผิดพลาดแทน) · ใบที่ post/void แล้วอ่านจากตัวใบ
 */
function pickAmounts({
  previewActive,
  failed,
  preview,
  document,
}: {
  readonly previewActive: boolean;
  readonly failed: boolean;
  readonly preview: AssetDisposalPreview | undefined;
  readonly document: AssetDisposalDocument | undefined;
}): DisposalAmounts | null {
  if (previewActive && failed) return null;
  if (previewActive && preview) return amountsFromPreview(preview);
  return document ? amountsFromDocument(document) : null;
}

function DisposalForm({
  initial,
  isNew,
  document,
}: {
  readonly initial: AssetDisposalForm;
  readonly isNew: boolean;
  readonly document: AssetDisposalDocument | undefined;
}) {
  const t = useTranslations("accounting.assetDisposal");
  const tc = useTranslations("common");
  const money = useAmountFormatter();
  const navigate = useNavigate();
  const { dateFormat, defaultCurrencyCode, userId } = useProfile();
  const { canWrite, can } = useCan();
  const periods = useGlPeriods();
  const create = useCreateAssetDisposal();
  const update = useUpdateAssetDisposal();
  const remove = useDeleteAssetDisposal();
  const action = useAssetDisposalAction();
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
  const stagesQuery = useAssetDisposalPreviousStages(document?.id, sendingBack);
  const isDraft = form.status === "draft";
  const inReview = form.status === "in_review";
  // บันทึกใบใหม่ต้อง create · แก้ใบเดิมต้อง update (gateway ปฏิเสธถ้าขาด)
  const canSave =
    canWrite &&
    can(
      isNew
        ? PERMISSIONS.accounting.asset.create
        : PERMISSIONS.accounting.asset.update,
    );
  const readonly = !editing || !canSave;
  const sale = form.type === "sale";
  const lot = form.trackingMode === "lot";
  const busy =
    create.isPending ||
    update.isPending ||
    remove.isPending ||
    action.isPending;
  const dirty = editing && JSON.stringify(form) !== JSON.stringify(baseline);
  useUnsavedChanges(dirty);

  // ยอด + บรรทัด JV: ใบที่ยังไม่ post คำนวณสดจาก backend (preview) เมื่อช่องที่กำหนดยอดเปลี่ยน
  const previewBody = useMemo(() => toPreviewPayload(form), [form]);
  const debouncedBody = useDebouncedValue(
    previewBody,
    DISPOSAL_PREVIEW_DEBOUNCE_MS,
  );
  const previewActive = isDraft || inReview;
  const previewQuery = useAssetDisposalPreview(
    previewActive ? debouncedBody : null,
  );
  const preview = previewQuery.data;
  const previewError = previewQuery.error;
  const calculating =
    previewActive && (previewBody !== debouncedBody || previewQuery.isFetching);
  const amounts = pickAmounts({
    previewActive,
    failed: !!previewError,
    preview,
    document,
  });
  const previewMessage = previewError
    ? previewError instanceof ApiError
      ? (previewError.userFacingServerMessage ?? t("previewError"))
      : t("previewError")
    : null;
  const previewBlocked =
    previewError instanceof ApiError && previewError.statusCode === 409;

  // in_review → backend allowed_actions only · ทุก action AND canWrite
  const actions =
    !isNew && canWrite && !editing && document
      ? assetRegisterActionsAllowed(assetRegisterActions(document), can)
      : [];
  // post/void ใช้งวดของวันที่จำหน่าย (backend ตรวจซ้ำเสมอ)
  const disposalPeriod = assetPeriodState(periods.data, form.disposalDate);
  const periodClosed =
    (isDraft || inReview || form.status === "posted") &&
    !!disposalPeriod &&
    disposalPeriod !== "open";
  const canSubmit = actions.includes("submit");
  useClaimFormPrimary(canSubmit);
  const canVoid = actions.includes("void");
  const canDelete = actions.includes("delete");
  const showCreatorHint =
    inReview &&
    !!userId &&
    !!document &&
    document.created_by_id === userId &&
    !document.allowed_actions?.includes("approve") &&
    (document.allowed_actions?.length ?? 0) > 0;

  const set = <K extends keyof AssetDisposalForm>(
    key: K,
    value: AssetDisposalForm[K],
  ) => setForm((previous) => ({ ...previous, [key]: value }));
  const dates = (value: string) =>
    value ? formatDate(value, dateFormat) : null;
  // ใบที่บันทึกแล้วอ่านจากใบ · ระหว่างแก้/สร้างใหม่ใช้ preview ของทรัพย์สินที่เลือกอยู่
  const assetInfo =
    disposalAssetInfo(preview, form.assetId) ??
    disposalAssetInfo(document, form.assetId);
  const numberValue = (value: string) => (value === "" ? 0 : Number(value));
  const pick = (choice: AssetDisposalChoice) =>
    setForm((previous) => ({
      ...previous,
      registerId: choice.registerId,
      assetId: choice.assetId,
      assetLabel: choice.assetLabel,
      trackingMode: choice.trackingMode,
      maxQuantity: choice.maxQuantity,
      quantity: choice.quantity,
    }));

  function save(event: FormEvent) {
    event.preventDefault();
    if (!canSave || !editing || busy) return;
    const invalid = disposalViolation(form);
    if (invalid) {
      setError(
        t(`errors.${invalid}`, {
          max: form.maxQuantity ?? MAX_DISPOSAL_QUANTITY,
        }),
      );
      return;
    }
    setError("");
    const payload = toAssetDisposalPayload(form);
    if (isNew)
      create.mutate(payload, {
        onSuccess: (response) => {
          setEditing(false);
          setBaseline(form);
          toast.success(t("saved"));
          navigate(`${ASSET_DISPOSAL_PATH}/${response.data.id}`, {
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
    if (isNew) navigate(ASSET_DISPOSAL_PATH);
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
          navigate(ASSET_DISPOSAL_PATH);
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
  function voidDisposal() {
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

  const remainQuantity = preview?.remain_qty ?? form.maxQuantity;
  const money2 = (value: number | undefined | null) =>
    value === undefined || value === null ? "—" : money(value);
  const currency = defaultCurrencyCode ?? "";

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-4 px-4">
      <FormToolbar
        title={form.docNo || t("newDisposal")}
        mode={editing ? (isNew ? "add" : "edit") : "view"}
        formId={FORM_ID}
        isPending={create.isPending || update.isPending}
        activity={
          !isNew && document
            ? { id: document.id, label: document.doc_no }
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
          dirty ? setConfirmation("cancel") : navigate(ASSET_DISPOSAL_PATH)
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
            documentType="ASSET_DISPOSAL"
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
        {canVoid && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={DESTRUCTIVE_ACTION}
            disabled={busy || (form.status === "posted" && periodClosed)}
            onClick={() => setVoidOpen(true)}
            title={
              form.status === "posted" && periodClosed
                ? t("voidPeriodClosed")
                : t("void")
            }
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
        {periodClosed && !editing && (
          <p role="alert" className="text-warning-ink mb-3 text-xs">
            {t(
              disposalPeriod === "module_closed"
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
              label={t("docNo")}
              readonly
              value={
                form.docNo && !isDraftDocNo(form.docNo)
                  ? form.docNo
                  : t("autoNumber")
              }
              hint={isDraftDocNo(form.docNo) ? t("draftNumberHint") : null}
            />
            <Cell
              label={t("disposalType")}
              readonly={readonly}
              value={t(`types.${form.type}`)}
              htmlFor="asset-disposal-type"
              required
            >
              <FieldSelect
                id="asset-disposal-type"
                value={form.type}
                onValueChange={(value) =>
                  set("type", value as AssetDisposalType)
                }
              >
                <SelectContent>
                  {ASSET_DISPOSAL_TYPES.map((value) => (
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
              label={t("disposalDate")}
              readonly={readonly}
              value={dates(form.disposalDate)}
              hint={readonly ? null : t("disposalDateHint")}
              required
            >
              <FieldDatePicker
                className="w-full"
                value={form.disposalDate}
                onValueChange={(value) =>
                  set("disposalDate", isoToDateInput(value))
                }
                hideClear
              />
            </Cell>
            {readonly ? (
              <Cell label={t("asset")} readonly value={form.assetLabel} wide />
            ) : (
              <AssetDisposalAssetPicker
                registerId={form.registerId}
                assetId={form.assetId}
                assetLabel={form.assetLabel}
                onChange={pick}
              />
            )}
            {lot && (
              <Cell
                label={t("quantity")}
                readonly={readonly}
                value={form.quantity}
                htmlFor="asset-disposal-quantity"
                hint={
                  remainQuantity !== null && remainQuantity !== undefined
                    ? t("remainHint", { qty: remainQuantity })
                    : null
                }
                required
              >
                <FieldInput
                  id="asset-disposal-quantity"
                  type="number"
                  min="1"
                  max={remainQuantity ?? MAX_DISPOSAL_QUANTITY}
                  step="1"
                  value={form.quantity || ""}
                  required
                  className="tabular-nums"
                  onChange={(event) =>
                    set("quantity", numberValue(event.target.value))
                  }
                />
              </Cell>
            )}
            <Cell
              label={t("description")}
              readonly={readonly}
              value={form.description}
              htmlFor="asset-disposal-description"
              wide
            >
              <FieldInput
                id="asset-disposal-description"
                value={form.description}
                maxLength={1000}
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
                      {document.void_gl_jv_no || t("voidJournal")}
                    </Link>
                  )}
                </div>
              </div>
            )}
          </FieldGrid>
        </CompactSection>
        {assetInfo && (
          <AssetDisposalAssetInfoSection info={assetInfo} formatDate={dates} />
        )}
        <CompactSection
          title={t("sections.accounting")}
          description={sale ? t("saleHint") : t("writeOffHint")}
        >
          <FieldGrid dense={readonly}>
            {sale && (
              <>
                <Cell
                  label={t("saleAmount")}
                  readonly={readonly}
                  value={money(form.saleAmount)}
                  htmlFor="asset-disposal-sale"
                  hint={readonly ? null : t("saleAmountHint")}
                >
                  <FieldInput
                    id="asset-disposal-sale"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.saleAmount || ""}
                    className="tabular-nums"
                    onChange={(event) =>
                      set("saleAmount", numberValue(event.target.value))
                    }
                  />
                </Cell>
                <Cell
                  label={t("vatRate")}
                  readonly={readonly}
                  value={`${form.vatRate}%`}
                  htmlFor="asset-disposal-vat-rate"
                >
                  <FieldInput
                    id="asset-disposal-vat-rate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.vatRate || ""}
                    className="tabular-nums"
                    onChange={(event) =>
                      set("vatRate", numberValue(event.target.value))
                    }
                  />
                </Cell>
                {readonly ? (
                  <AccountText
                    label={t("cashAccount")}
                    id={form.cashAccountId}
                  />
                ) : (
                  <Field className="min-w-0">
                    <FieldLabel htmlFor="asset-disposal-cash">
                      {t("cashAccount")}
                    </FieldLabel>
                    <LookupChartOfAccountById
                      id="asset-disposal-cash"
                      value={form.cashAccountId || null}
                      onValueChange={(id) => set("cashAccountId", id ?? "")}
                      activeOnly
                    />
                  </Field>
                )}
              </>
            )}
            {readonly ? (
              <AccountText
                label={t("gainLossAccount")}
                id={form.gainLossAccountId}
              />
            ) : (
              <Field className="min-w-0">
                <FieldLabel htmlFor="asset-disposal-gain-loss">
                  {t("gainLossAccount")}
                </FieldLabel>
                <LookupChartOfAccountById
                  id="asset-disposal-gain-loss"
                  value={form.gainLossAccountId || null}
                  onValueChange={(id) => set("gainLossAccountId", id ?? "")}
                  activeOnly
                />
                <p className="text-muted-foreground text-xs">
                  {t("gainLossAccountHint")}
                </p>
              </Field>
            )}
          </FieldGrid>
        </CompactSection>
        <CompactSection
          title={t("sections.summary")}
          description={
            calculating ? (
              <span className="inline-flex items-center gap-1" role="status">
                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                {t("calculating")}
              </span>
            ) : null
          }
        >
          {previewMessage && (
            <p role="alert" className="text-destructive mb-3 text-xs">
              {previewBlocked ? `${t("previewBlocked")} ` : ""}
              {previewMessage}
            </p>
          )}
          {amounts ? (
            <div
              className="grid grid-cols-2 gap-x-4 gap-y-3 @md:grid-cols-3 @3xl:grid-cols-6"
              aria-busy={calculating}
            >
              <Stat label={t("costOut")} value={money2(amounts.costOut)} />
              <Stat
                label={t("accumDepOut")}
                value={money2(amounts.accumDepOut)}
                hint={
                  amounts.depreciationToDate > 0
                    ? t("depreciationToDate", {
                        amount: money(amounts.depreciationToDate),
                      })
                    : null
                }
              />
              <Stat label={t("nbv")} value={money2(amounts.nbv)} strong />
              {sale && (
                <>
                  <Stat
                    label={t("saleAmount")}
                    value={money2(amounts.saleAmount)}
                  />
                  <Stat
                    label={t("vatAmount")}
                    value={money2(amounts.vatAmount)}
                  />
                </>
              )}
              <Stat
                label={t("gainLoss")}
                value={money2(amounts.gainLoss)}
                tone={gainLossTone(amounts.gainLoss)}
                strong
              />
            </div>
          ) : (
            !previewMessage && (
              <p className="text-muted-foreground text-xs">
                {t("summaryEmpty")}
              </p>
            )
          )}
        </CompactSection>
        {previewActive && (
          <CompactSection
            title={t("sections.journal")}
            description={t("journalHint")}
            frameless
          >
            <AssetDisposalJournalPreview
              lines={preview?.lines ?? null}
              linesError={preview?.lines_error ?? null}
              linesErrorAccount={
                preview?.lines_error_params?.account_key?.toString() ?? null
              }
              hasPreview={!!preview && !previewError}
            />
          </CompactSection>
        )}
        <CompactSection title={t("sections.attachments")}>
          <AssetDisposalAttachments
            disposalId={isNew ? undefined : document?.id}
            attachments={document?.attachments ?? []}
            editable={
              canWrite &&
              can(PERMISSIONS.accounting.asset.update) &&
              form.status !== "void"
            }
          />
        </CompactSection>
        <div className="mt-5" />
        <SummaryFooterBar
          hasRecord
          items={[
            {
              key: "nbv",
              label: t("nbv"),
              value: money2(amounts?.nbv),
              suffix: currency,
            },
            {
              key: "gainLoss",
              label: t("gainLoss"),
              value: money2(amounts?.gainLoss),
              suffix: currency,
              emphasis: true,
              valueClassName: amounts
                ? gainLossTone(amounts.gainLoss)
                : undefined,
            },
          ]}
        >
          {canSubmit && (
            <Button
              type="button"
              size="sm"
              disabled={busy || form.version === null || periodClosed}
              title={periodClosed ? t("submitPeriodClosed") : undefined}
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
              ? t("submitHint")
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
                ? t("voidPostedHint")
                : t("voidDraftHint")}
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="asset-disposal-void-reason" required>
              {t("voidReason")}
            </FieldLabel>
            <Textarea
              id="asset-disposal-void-reason"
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
              onClick={voidDisposal}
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
                {t(`${workflowDialog}Confirm`, { number: form.docNo })}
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
                htmlFor="asset-disposal-workflow-reason"
                required={workflowDialog === "reject"}
              >
                {sendingBack ? t("sendBackNote") : t("rejectReason")}
              </FieldLabel>
              <Textarea
                id="asset-disposal-workflow-reason"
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
