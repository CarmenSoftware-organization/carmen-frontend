import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Ban, Check, RefreshCw } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import { LookupAssetCategory } from "@/components/lookup/lookup-asset-category";
import { LookupAssetDepartment } from "@/components/lookup/lookup-asset-department";
import { LookupAssetLocation } from "@/components/lookup/lookup-asset-location";
import { useClaimFormPrimary } from "@/components/share/form-primary-action";
import { CompactSection, FieldGrid } from "@/components/share/compact-section";
import { FormToolbar, ToolbarLabel } from "@/components/share/form-toolbar";
import { SettingField } from "@/components/share/setting-field";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ErrorState } from "@/components/ui/error-state";
import {
  Field,
  FieldDatePicker,
  FieldInput,
  FieldLabel,
} from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { SummaryFooterBar } from "@/components/ui/summary-bar";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PERMISSIONS } from "@/constant/permissions";
import { useBuCode } from "@/hooks/use-bu-code";
import { useCan } from "@/hooks/use-can";
import { useProfile } from "@/hooks/use-profile";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { formatDate, isoToDateInput } from "@/lib/date-utils";
import { AssetCountAttachments } from "./asset-count-attachments";
import { AssetCountLines } from "./asset-count-lines";
import {
  ASSET_COUNT_PATH,
  newAssetCount,
  type AssetCount,
  type AssetCountForm,
} from "./asset-count-model";
import { AssetCountScanBox } from "./asset-count-scan-box";
import { AssetCountVoidDialog } from "./asset-count-void-dialog";
import { refText } from "./asset-group-model";
import {
  useAssetCount,
  useCompleteAssetCount,
  useCreateAssetCount,
  useRefreshAssetCountLines,
  useUpdateAssetCount,
} from "./use-asset-count";

const FORM_ID = "asset-count-form";
const DESTRUCTIVE_ACTION =
  "text-destructive hover:bg-destructive/10 hover:text-destructive";

export function Component() {
  const bu = useBuCode();
  const { id = "new" } = useParams();
  return bu ? <CountDetail key={`${bu}:${id}`} id={id} /> : null;
}

function formFromDocument(doc: AssetCount): AssetCountForm {
  return {
    id: doc.id,
    version: doc.doc_version,
    countDate: isoToDateInput(doc.count_date),
    auditCycle: doc.audit_cycle ?? "",
    locationId: doc.asset_location_id,
    categoryId: doc.asset_category_id ?? "",
    departmentId: doc.asset_department_id ?? "",
    remark: doc.remark ?? "",
  };
}

function CountDetail({ id }: { readonly id: string }) {
  const t = useTranslations("accounting.assetCount");
  const isNew = id === "new";
  const doc = useAssetCount(isNew ? undefined : id);
  if (isNew)
    return (
      <CountPage
        initial={newAssetCount(isoToDateInput(new Date().toISOString()))}
        document={undefined}
      />
    );
  if (doc.isPending) return <Skeleton className="h-40 w-full" />;
  if (doc.error || !doc.data)
    return (
      <ErrorState
        error={doc.error}
        notFoundMessage={t("notFound404")}
        backTo={ASSET_COUNT_PATH}
        onRetry={() => doc.refetch()}
      />
    );
  // key ตาม id เท่านั้น — doc_version เปลี่ยนทุกครั้งที่บันทึกผลบรรทัด จะ remount ฟอร์มหัวที่กำลังแก้ไม่ได้
  return (
    <CountPage
      key={doc.data.id}
      initial={formFromDocument(doc.data)}
      document={doc.data}
    />
  );
}

/** ช่องเดียวสลับโหมดดู/แก้ในตำแหน่งเดิม (แบบเดียวกับหน้า Asset Group) */
function Cell({
  label,
  readonly,
  value,
  htmlFor,
  required,
  wide,
  children,
}: {
  readonly label: string;
  readonly readonly: boolean;
  readonly value?: string | number | null;
  readonly htmlFor?: string;
  readonly required?: boolean;
  readonly wide?: boolean;
  readonly children?: ReactNode;
}) {
  if (readonly)
    return <SettingField label={label} value={value} fullWidth={wide} />;
  return (
    <Field className={wide ? "min-w-0 @md:col-span-2" : "min-w-0"}>
      <FieldLabel htmlFor={htmlFor} required={required}>
        {label}
      </FieldLabel>
      {children}
    </Field>
  );
}

function CountPage({
  initial,
  document,
}: {
  readonly initial: AssetCountForm;
  readonly document: AssetCount | undefined;
}) {
  const t = useTranslations("accounting.assetCount");
  const navigate = useNavigate();
  const { dateFormat } = useProfile();
  const { can, canWrite } = useCan();
  const create = useCreateAssetCount();
  const update = useUpdateAssetCount();
  const refresh = useRefreshAssetCountLines();
  const complete = useCompleteAssetCount();
  const isNew = !document;
  const [form, setForm] = useState(initial);
  const [baseline, setBaseline] = useState(initial);
  const [editing, setEditing] = useState(isNew);
  const [confirmation, setConfirmation] = useState<
    "complete" | "cancel" | null
  >(null);
  const [voidOpen, setVoidOpen] = useState(false);
  const [error, setError] = useState("");
  // แหล่งเดียวของ doc_version สำหรับทุกการเขียนในหน้า (บันทึกผลบรรทัดเพิ่มเวอร์ชันก่อน refetch เสร็จ)
  const versionRef = useRef(initial.version ?? 0);
  const version = () =>
    Math.max(versionRef.current, document?.doc_version ?? 0);
  const bump = (response: { data: { doc_version: number } }) => {
    versionRef.current = Math.max(
      versionRef.current,
      response.data.doc_version,
    );
  };

  const perms = PERMISSIONS.accounting.asset;
  const status = document?.status;
  const isDraft = isNew || status === "draft";
  const canEditDoc = canWrite && can(isNew ? perms.create : perms.update);
  const headerEditable = canEditDoc && isDraft;
  const readonly = !editing || !headerEditable;
  // บรรทัด/สแกน/ดึงรายการ/ปิดใบ ใช้สิทธิ์ update และต้องเป็นใบ draft ที่บันทึกแล้ว
  const linesEditable =
    !isNew && status === "draft" && canWrite && can(perms.update);
  const canVoid =
    !isNew &&
    (status === "draft" || status === "completed") &&
    canWrite &&
    can(perms.void);
  const pendingCount = document?.summary.pending ?? 0;
  const busy =
    create.isPending ||
    update.isPending ||
    refresh.isPending ||
    complete.isPending;
  const dirty = editing && JSON.stringify(form) !== JSON.stringify(baseline);
  useUnsavedChanges(dirty);
  useClaimFormPrimary(linesEditable);

  const set = <K extends keyof AssetCountForm>(
    key: K,
    value: AssetCountForm[K],
  ) => setForm((previous) => ({ ...previous, [key]: value }));

  function save(event: FormEvent) {
    event.preventDefault();
    if (!headerEditable || !editing || busy) return;
    if (!form.countDate) return setError(t("errors.countDateRequired"));
    if (isNew && !form.locationId)
      return setError(t("errors.locationRequired"));
    setError("");
    const auditCycle = form.auditCycle.trim() || null;
    const remark = form.remark.trim() || null;
    if (isNew)
      create.mutate(
        {
          count_date: form.countDate,
          audit_cycle: auditCycle,
          asset_location_id: form.locationId,
          asset_category_id: form.categoryId || null,
          asset_department_id: form.departmentId || null,
          remark,
        },
        {
          onSuccess: (response) => {
            setEditing(false);
            setBaseline(form);
            toast.success(t("saved"));
            navigate(`${ASSET_COUNT_PATH}/${response.data.id}`, {
              replace: true,
            });
          },
        },
      );
    else if (document)
      update.mutate(
        {
          id: document.id,
          doc_version: version(),
          count_date: form.countDate,
          audit_cycle: auditCycle,
          remark,
        },
        {
          onSuccess: (response) => {
            bump(response);
            setEditing(false);
            setBaseline(form);
            toast.success(t("saved"));
          },
        },
      );
  }
  function cancel() {
    if (isNew) navigate(ASSET_COUNT_PATH);
    else {
      setForm(baseline);
      setEditing(false);
      setError("");
    }
    setConfirmation(null);
  }
  function confirmAction() {
    if (confirmation === "complete" && document)
      complete.mutate(
        { id: document.id, doc_version: version() },
        {
          onSuccess: (response) => {
            bump(response);
            toast.success(t("actions.completed"));
            setConfirmation(null);
          },
          onError: () => setConfirmation(null),
        },
      );
    else cancel();
  }

  const completeButton = (
    <Button
      type="button"
      size="sm"
      disabled={busy || pendingCount > 0}
      onClick={() => setConfirmation("complete")}
    >
      <Check />
      {t("actions.complete")}
    </Button>
  );

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-4 px-4">
      <FormToolbar
        title={document?.doc_no ?? t("newCountTitle")}
        mode={editing ? (isNew ? "add" : "edit") : "view"}
        formId={FORM_ID}
        isPending={create.isPending || update.isPending}
        activity={
          document ? { id: document.id, label: document.doc_no } : undefined
        }
        flush
        badges={
          status && (
            <StatusChip status={status} label={t(`statuses.${status}`)} />
          )
        }
        onBack={() =>
          dirty ? setConfirmation("cancel") : navigate(ASSET_COUNT_PATH)
        }
        onCancel={() => (dirty ? setConfirmation("cancel") : cancel())}
        onEdit={
          !editing && !isNew && headerEditable
            ? () => setEditing(true)
            : undefined
        }
      >
        {document && linesEditable && !editing && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            title={t("actions.refreshLines")}
            onClick={() =>
              refresh.mutate(
                { id: document.id, doc_version: version() },
                {
                  onSuccess: (response) => {
                    bump(response);
                    toast.success(
                      t("actions.refreshed", { count: response.data.added }),
                    );
                  },
                },
              )
            }
          >
            <RefreshCw />
            <ToolbarLabel>{t("actions.refreshLines")}</ToolbarLabel>
          </Button>
        )}
        {canVoid && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={DESTRUCTIVE_ACTION}
            disabled={busy}
            title={t("actions.void")}
            onClick={() => setVoidOpen(true)}
          >
            <Ban />
            <ToolbarLabel>{t("actions.void")}</ToolbarLabel>
          </Button>
        )}
      </FormToolbar>
      {status === "void" && document?.void_reason && (
        <p role="status" className="text-muted-foreground text-xs">
          {t("voidedBecause", { reason: document.void_reason })}
        </p>
      )}
      <form id={FORM_ID} onSubmit={save} className="min-w-0">
        {error && (
          <p role="alert" className="text-destructive mb-3 text-xs">
            {error}
          </p>
        )}
        <CompactSection title={t("sections.general")} first>
          <FieldGrid dense={readonly}>
            <Cell
              label={t("docNo")}
              readonly
              value={document?.doc_no ?? t("docNoDraft")}
            />
            <Cell
              label={t("countDate")}
              readonly={readonly}
              value={
                form.countDate ? formatDate(form.countDate, dateFormat) : ""
              }
              required
            >
              <FieldDatePicker
                className="w-full"
                value={form.countDate}
                onValueChange={(value) =>
                  set("countDate", isoToDateInput(value))
                }
                hideClear
              />
            </Cell>
            <Cell
              label={t("location")}
              // ขอบเขตเลือกได้ตอนสร้างเท่านั้น — ใบ draft แก้ได้แค่วันที่/รอบ/หมายเหตุ
              readonly={readonly || !isNew}
              value={refText(document?.asset_location)}
              htmlFor="asset-count-location"
              required
            >
              <LookupAssetLocation
                id="asset-count-location"
                value={form.locationId || null}
                onValueChange={(value) => set("locationId", value ?? "")}
                allowDeselect={false}
                modal
              />
            </Cell>
            <Cell
              label={t("category")}
              readonly={readonly || !isNew}
              value={refText(document?.asset_category)}
              htmlFor="asset-count-category"
            >
              <LookupAssetCategory
                id="asset-count-category"
                value={form.categoryId || null}
                onValueChange={(value) => set("categoryId", value ?? "")}
                modal
              />
            </Cell>
            <Cell
              label={t("department")}
              readonly={readonly || !isNew}
              value={refText(document?.asset_department)}
              htmlFor="asset-count-department"
            >
              <LookupAssetDepartment
                id="asset-count-department"
                value={form.departmentId || null}
                onValueChange={(value) => set("departmentId", value ?? "")}
                modal
              />
            </Cell>
            <Cell
              label={t("auditCycle")}
              readonly={readonly}
              value={form.auditCycle}
              htmlFor="asset-count-cycle"
            >
              <FieldInput
                id="asset-count-cycle"
                value={form.auditCycle}
                maxLength={100}
                onChange={(event) => set("auditCycle", event.target.value)}
              />
            </Cell>
            <Cell
              label={t("remark")}
              readonly={readonly}
              value={form.remark}
              htmlFor="asset-count-remark"
              wide
            >
              <Textarea
                id="asset-count-remark"
                value={form.remark}
                rows={2}
                maxLength={1000}
                onChange={(event) => set("remark", event.target.value)}
              />
            </Cell>
          </FieldGrid>
        </CompactSection>
      </form>
      {document && (
        <>
          {linesEditable && (
            <CompactSection title={t("sections.scan")}>
              <AssetCountScanBox countId={document.id} />
            </CompactSection>
          )}
          <CompactSection
            title={t("sections.lines")}
            count={document.summary.line_count}
          >
            <AssetCountLines
              count={document}
              editable={linesEditable}
              versionRef={versionRef}
            />
          </CompactSection>
        </>
      )}
      <CompactSection title={t("sections.attachments")}>
        <AssetCountAttachments
          countId={document?.id}
          attachments={document?.attachments ?? []}
          editable={!isNew && canEditDoc && status !== "void"}
        />
      </CompactSection>
      {document && (
        <SummaryFooterBar
          hasRecord
          items={[
            {
              key: "total",
              label: t("summaryTotal"),
              value: document.summary.line_count,
            },
            {
              key: "pending",
              label: t("resultLabels.pending"),
              value: document.summary.pending,
            },
            {
              key: "matched",
              label: t("resultLabels.matched"),
              value: document.summary.matched,
              valueClassName: "text-positive-ink",
            },
            {
              key: "wrong_location",
              label: t("resultLabels.wrong_location"),
              value: document.summary.wrong_location,
              valueClassName: "text-warning-ink",
            },
            {
              key: "not_found",
              label: t("resultLabels.not_found"),
              value: document.summary.not_found,
              valueClassName: "text-negative-ink",
            },
          ]}
        >
          {linesEditable &&
            (pendingCount > 0 ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span tabIndex={0}>{completeButton}</span>
                </TooltipTrigger>
                <TooltipContent>
                  {t("actions.completeBlocked", { count: pendingCount })}
                </TooltipContent>
              </Tooltip>
            ) : (
              completeButton
            ))}
        </SummaryFooterBar>
      )}
      <ConfirmDialog
        open={confirmation !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmation(null);
        }}
        title={
          confirmation === "complete"
            ? t("actions.completeConfirm")
            : t("discardConfirm")
        }
        description={
          confirmation === "complete"
            ? t("actions.completeHint")
            : t("discardHint")
        }
        isPending={complete.isPending}
        onConfirm={confirmAction}
      />
      {document && (
        <AssetCountVoidDialog
          open={voidOpen}
          onOpenChange={setVoidOpen}
          countId={document.id}
          getVersion={version}
        />
      )}
    </div>
  );
}
