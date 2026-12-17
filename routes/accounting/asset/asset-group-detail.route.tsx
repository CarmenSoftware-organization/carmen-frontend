import { PrintDocumentButton } from "@/components/print-document-button";
import { useState, type FormEvent, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { LookupAssetCategory } from "@/components/lookup/lookup-asset-category";
import { LookupAssetDepartment } from "@/components/lookup/lookup-asset-department";
import { LookupAssetLocation } from "@/components/lookup/lookup-asset-location";
import { CompactSection, FieldGrid } from "@/components/share/compact-section";
import { FormToolbar } from "@/components/share/form-toolbar";
import { SettingField } from "@/components/share/setting-field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ErrorState } from "@/components/ui/error-state";
import {
  Field,
  FieldInput,
  FieldLabel,
  FieldSelect,
} from "@/components/ui/field";
import { SelectContent, SelectItem } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Textarea } from "@/components/ui/textarea";
import { PERMISSIONS } from "@/constant/permissions";
import { useBuCode } from "@/hooks/use-bu-code";
import { useCan } from "@/hooks/use-can";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import {
  ASSET_GROUP_NAME_MAX,
  ASSET_GROUP_PATH,
  groupFromDocument,
  groupViolation,
  newAssetGroup,
  refText,
  toCreatePayload,
  toUpdatePayload,
  type AssetGroupForm,
} from "./asset-group-model";
import { AttachmentsPanel } from "@/routes/accounting/shared/attachments-panel";
import { useStagedAttachments } from "@/routes/accounting/shared/use-staged-attachments";
import { AssetGroupAddMembers, AssetGroupMembers } from "./asset-group-members";
import {
  ASSET_GROUP_STATUS,
  useAssetGroup,
  useCreateAssetGroup,
  useDeleteAssetGroup,
  useUpdateAssetGroup,
  type AssetGroup,
  type AssetGroupStatus,
} from "./use-asset-group";

const FORM_ID = "asset-group-form";

export function Component() {
  const bu = useBuCode();
  const { id = "new" } = useParams();
  return bu ? <GroupDetail key={`${bu}:${id}`} id={id} /> : null;
}

function GroupDetail({ id }: { readonly id: string }) {
  const t = useTranslations("accounting.assetGroup");
  const isNew = id === "new";
  const doc = useAssetGroup(isNew ? undefined : id);
  if (isNew)
    return <GroupForm initial={newAssetGroup()} isNew document={undefined} />;
  if (doc.isPending) return <Skeleton className="h-40 w-full" />;
  if (doc.error || !doc.data)
    return (
      <ErrorState
        error={doc.error}
        notFoundMessage={t("notFound")}
        backTo={ASSET_GROUP_PATH}
        onRetry={() => doc.refetch()}
      />
    );
  return (
    <GroupForm
      key={`${doc.data.id}:${doc.data.doc_version}`}
      initial={groupFromDocument(doc.data)}
      isNew={false}
      document={doc.data}
    />
  );
}

/**
 * ช่องเดียวที่สลับโหมดได้ในตำแหน่งเดิม — โหมดดูเป็นป้ายจาง+ค่าเด่น (`SettingField`)
 * โหมดแก้เป็นช่องกรอกจริง (สลับด้วย flag `readonly` ไม่ใช่ `disabled`)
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

function Stat({
  label,
  value,
  strong,
}: {
  readonly label: string;
  readonly value: string | number;
  readonly strong?: boolean;
}) {
  return (
    <div className="min-w-0">
      <div className="text-muted-foreground text-xs">{label}</div>
      <div
        className={`text-sm font-medium tabular-nums ${strong ? "font-semibold" : ""}`}
      >
        {value}
      </div>
    </div>
  );
}

function GroupForm({
  initial,
  isNew,
  document,
}: {
  readonly initial: AssetGroupForm;
  readonly isNew: boolean;
  readonly document: AssetGroup | undefined;
}) {
  const t = useTranslations("accounting.assetGroup");
  const money = useAmountFormatter();
  const navigate = useNavigate();
  const { defaultCurrencyCode } = useProfile();
  const { can, canWrite } = useCan();
  const create = useCreateAssetGroup();
  const update = useUpdateAssetGroup();
  const remove = useDeleteAssetGroup();
  const [form, setForm] = useState(initial);
  const [baseline, setBaseline] = useState(initial);
  const [editing, setEditing] = useState(isNew);
  const [confirmation, setConfirmation] = useState<"delete" | "cancel" | null>(
    null,
  );
  const [error, setError] = useState("");
  // ไฟล์รออัปโหลดจนกด Save · ฟอร์มถูก remount ตาม doc_version หลังบันทึก จึงได้ลิสต์ใหม่เอง
  const files = useStagedAttachments(document?.attachments ?? []);
  const perms = PERMISSIONS.accounting.asset_group;
  const canEditDoc = canWrite && can(isNew ? perms.create : perms.update);
  const readonly = !editing || !canEditDoc;
  const busy =
    create.isPending || update.isPending || remove.isPending || files.uploading;
  const dirty =
    editing &&
    (JSON.stringify(form) !== JSON.stringify(baseline) ||
      files.files.length > 0 ||
      files.attachments.length !== (document?.attachments ?? []).length);
  useUnsavedChanges(dirty);
  const summary = document?.summary;
  const currency = defaultCurrencyCode ?? "";
  // เพิ่ม/ถอดสมาชิกใช้สิทธิ์ update — ทำได้เฉพาะกลุ่มที่บันทึกแล้ว และไม่ระหว่างแก้หัวกลุ่ม
  const canMembers = !isNew && canWrite && can(perms.update) && !editing;

  const set = <K extends keyof AssetGroupForm>(
    key: K,
    value: AssetGroupForm[K],
  ) => setForm((previous) => ({ ...previous, [key]: value }));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!canEditDoc || !editing || busy) return;
    const invalid = groupViolation(form, isNew);
    if (invalid) {
      setError(t(`errors.${invalid}`));
      return;
    }
    setError("");
    let attachments;
    try {
      attachments = await files.prepare();
    } catch {
      return; // prepare แสดง toast เองแล้ว · ไฟล์ที่อัปโหลดสำเร็จถูกเก็บไว้ลองใหม่
    }
    if (isNew)
      create.mutate(
        { ...toCreatePayload(form), attachments },
        {
          onSuccess: (response) => {
            setEditing(false);
            setBaseline(form);
            toast.success(t("saved"));
            navigate(`${ASSET_GROUP_PATH}/${response.data.id}`, {
              replace: true,
            });
          },
        },
      );
    else if (form.version !== null)
      update.mutate(
        { ...toUpdatePayload(form, form.version), attachments },
        {
          onSuccess: () => {
            setEditing(false);
            toast.success(t("saved"));
          },
        },
      );
  }
  function cancel() {
    if (isNew) navigate(ASSET_GROUP_PATH);
    else {
      setForm(baseline);
      files.reset();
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
          navigate(ASSET_GROUP_PATH);
        },
        onError: () => setConfirmation(null),
      });
    else cancel();
  }

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-4 px-4">
      <FormToolbar
        title={form.code || t("newGroup")}
        mode={editing ? (isNew ? "add" : "edit") : "view"}
        formId={FORM_ID}
        isPending={create.isPending || update.isPending}
        activity={
          !isNew && document
            ? { id: document.id, label: document.code }
            : undefined
        }
        flush
        badges={
          !isNew && (
            <StatusChip
              status={form.status}
              label={t(`statuses.${form.status}`)}
            />
          )
        }
        onBack={() =>
          dirty ? setConfirmation("cancel") : navigate(ASSET_GROUP_PATH)
        }
        onCancel={() => (dirty ? setConfirmation("cancel") : cancel())}
        onEdit={
          !editing && !isNew && canWrite && can(perms.update)
            ? () => setEditing(true)
            : undefined
        }
        onDelete={
          !editing && !isNew && canWrite && can(perms.delete)
            ? () => setConfirmation("delete")
            : undefined
        }
        deleteIsPending={remove.isPending}
      >
        {!editing && !isNew && document && (
          <PrintDocumentButton
            documentType="ASSET_GROUP"
            documentId={document.id}
          />
        )}
      </FormToolbar>
      <form
        id={FORM_ID}
        onSubmit={(event) => void save(event)}
        className="min-w-0 flex-1"
      >
        {error && (
          <p role="alert" className="text-destructive mb-3 text-xs">
            {error}
          </p>
        )}
        <CompactSection title={t("sections.general")} first>
          <FieldGrid dense={readonly}>
            <Cell
              label={t("code")}
              readonly
              value={form.code || t("autoNumber")}
            />
            <Cell
              label={t("name")}
              readonly={readonly}
              value={form.name}
              htmlFor="asset-group-name"
              required
            >
              <FieldInput
                id="asset-group-name"
                value={form.name}
                maxLength={ASSET_GROUP_NAME_MAX}
                onChange={(event) => set("name", event.target.value)}
              />
            </Cell>
            <Cell
              label={t("mainCategory")}
              // หมวดหลักเลือกได้ตอนสร้างเท่านั้น (รหัสกลุ่มฝังรหัสหมวดไว้)
              readonly={readonly || !isNew}
              value={refText(document?.main_asset_category)}
              htmlFor="asset-group-category"
              required
              hint={
                !readonly && !isNew ? null : isNew ? t("categoryHint") : null
              }
            >
              <LookupAssetCategory
                id="asset-group-category"
                value={form.categoryId || null}
                onValueChange={(value) => set("categoryId", value ?? "")}
                allowDeselect={false}
                modal
              />
            </Cell>
            <Cell
              label={t("location")}
              readonly={readonly}
              value={refText(document?.asset_location)}
              htmlFor="asset-group-location"
              required
            >
              <LookupAssetLocation
                id="asset-group-location"
                value={form.locationId || null}
                onValueChange={(value) => set("locationId", value ?? "")}
                allowDeselect={false}
                modal
              />
            </Cell>
            <Cell
              label={t("department")}
              readonly={readonly}
              value={refText(document?.asset_department)}
              htmlFor="asset-group-department"
              required
            >
              <LookupAssetDepartment
                id="asset-group-department"
                value={form.departmentId || null}
                onValueChange={(value) => set("departmentId", value ?? "")}
                allowDeselect={false}
                modal
              />
            </Cell>
            <Cell
              label={t("status")}
              readonly={readonly}
              value={t(`statuses.${form.status}`)}
              htmlFor="asset-group-status"
              required
            >
              <FieldSelect
                id="asset-group-status"
                value={form.status}
                onValueChange={(value) =>
                  set("status", value as AssetGroupStatus)
                }
              >
                <SelectContent>
                  {ASSET_GROUP_STATUS.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(`statuses.${value}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </FieldSelect>
            </Cell>
            <Cell
              label={t("remark")}
              readonly={readonly}
              value={form.remark}
              htmlFor="asset-group-remark"
              wide
            >
              <Textarea
                id="asset-group-remark"
                value={form.remark}
                rows={2}
                maxLength={1000}
                onChange={(event) => set("remark", event.target.value)}
              />
            </Cell>
          </FieldGrid>
        </CompactSection>
        {summary && (
          <CompactSection
            title={t("sections.summary")}
            description={t("summaryCaption")}
          >
            <FieldGrid dense>
              <Stat label={t("members")} value={summary.member_count} />
              <Stat label={t("countedMembers")} value={summary.active_count} />
              <Stat
                label={t("cost") + (currency ? ` (${currency})` : "")}
                value={money(summary.total_cost)}
              />
              <Stat
                label={t("accumDep")}
                value={money(summary.total_accum_dep)}
              />
              <Stat label={t("nbv")} value={money(summary.total_nbv)} strong />
            </FieldGrid>
          </CompactSection>
        )}
        <CompactSection title={t("sections.attachments")}>
          <AttachmentsPanel
            state={files}
            editable={editing && canEditDoc}
            disabled={busy}
          />
        </CompactSection>
        {document && (
          <CompactSection
            title={t("sections.members")}
            count={document.members?.length ?? 0}
            action={
              canMembers ? (
                <AssetGroupAddMembers groupId={document.id} />
              ) : undefined
            }
          >
            <AssetGroupMembers
              groupId={document.id}
              members={document.members ?? []}
              canEdit={canMembers}
            />
          </CompactSection>
        )}
      </form>
      {busy && (
        <span className="sr-only" role="status">
          <Loader2 className="size-4 animate-spin" />
        </span>
      )}
      <ConfirmDialog
        open={confirmation !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmation(null);
        }}
        title={t(`${confirmation ?? "cancel"}Confirm`)}
        description={
          confirmation === "delete" ? t("deleteHint") : t("discardHint")
        }
        variant={confirmation === "delete" ? "destructive" : "default"}
        isPending={remove.isPending}
        onConfirm={confirmAction}
      />
    </div>
  );
}
