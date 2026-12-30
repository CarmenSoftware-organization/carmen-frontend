import { useEffect, useState, type ReactNode } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "use-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { scrollToFirstInvalidField } from "@/lib/form-helpers";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SECRET_MASK,
  MICROSOFT_PRESETS,
  authTypeOf,
  isOAuthConnected,
  type EmailProfile,
  type EmailProfileAuthType,
} from "@/types/email-profile";
import {
  createEmailProfileSchema,
  fromEmailProfileFormValues,
  toEmailProfileFormValues,
  type EmailProfileFormValues,
} from "./email-profile-schema";
import { useServerFieldErrors } from "@/hooks/use-server-field-errors";

const OAUTH_GUIDE_URL =
  "https://github.com/CarmenSoftware-organization/carmen-frontend/blob/main/docs/email-profile-microsoft-oauth2.md";

/** พอร์ตมาตรฐานของการเข้ารหัสแต่ละแบบ — จับคู่ผิดคือสาเหตุที่ส่งไม่ออกบ่อยที่สุด */
const STARTTLS_PORT = 587;
const TLS_PORT = 465;

/** โปรไฟล์เดิมเป็น Microsoft 365 และมี client secret เก็บไว้แล้วหรือไม่ */
function hasStoredSecret(profile?: EmailProfile | null): boolean {
  return (
    !!profile &&
    authTypeOf(profile) === "oauth2_app" &&
    !!profile.smtp.oauth?.client_secret
  );
}

interface EmailProfileDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly profile?: EmailProfile | null;
  readonly onSave: (profile: EmailProfile) => void;
  readonly isSaving: boolean;
}

/**
 * ย้ายโฟกัสหลัง render รอบถัดไป — ปุ่ม "เปลี่ยนรหัสผ่าน" / "ใช้ของเดิม" หายไปเมื่อกด
 * ถ้าไม่ย้ายเอง ผู้ใช้คีย์บอร์ดจะหลุดไปต้น dialog
 */
function focusAfterRender(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

/** หัวข้อคั่นกลุ่มฟิลด์ — เส้นบาง ๆ แทนการซ้อนการ์ดในการ์ด เพื่อให้ dialog ยังอ่านรวดเดียวจบ */
function SectionLabel({
  id,
  children,
}: {
  readonly id: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <h3
        id={id}
        className="text-muted-foreground text-micro font-medium tracking-wide uppercase"
      >
        {children}
      </h3>
      <span className="bg-border h-px flex-1" aria-hidden="true" />
    </div>
  );
}

/**
 * Dialog สร้าง/แก้ไขโปรไฟล์อีเมลผู้ส่งหนึ่งรายการ
 *
 * **ไม่ถือ array `profiles[]` ทั้งชุด** — คืนแค่โปรไฟล์เดียวที่แก้เสร็จผ่าน `onSave`
 * ผู้เรียก (`email-profile-component.tsx`) เป็นคนประกอบเข้ากับ array เดิมก่อนบันทึกจริง เพราะ
 * save เป็นการเขียนทับ value ทั้งก้อน (ไม่ส่งของเดิมมาด้วย = รายการที่ไม่ได้แก้หายไปเงียบๆ)
 * backend จับคู่รหัสผ่านที่เก็บไว้ด้วย `id` ของโปรไฟล์ — โปรไฟล์ใหม่ (id ใหม่) จึงต้องมี
 * รหัสผ่านจริงเสมอ ห้ามส่ง mask กลับไป ไม่งั้น backend throw
 *
 * ฟอร์มถือเฉพาะ "ใครเป็นผู้ส่ง" กับ "ส่งผ่านเซิร์ฟเวอร์ไหน" — หัวเรื่อง/เนื้อความอีเมลย้ายไป
 * อยู่ที่คลังข้อความ (`/system-admin/email-template`) ทั้งหมดแล้ว ไม่ผูกกับโปรไฟล์ผู้ส่งอีก
 *
 * @param props.profile - โปรไฟล์ที่จะแก้ไข (ไม่ใส่ = สร้างใหม่)
 * @param props.onSave - callback รับโปรไฟล์ที่แก้เสร็จแล้ว
 * @returns React element ของ Dialog
 */
export function EmailProfileDialog({
  open,
  onOpenChange,
  profile,
  onSave,
  isSaving,
}: EmailProfileDialogProps) {
  const isEdit = !!profile;
  /**
   * มีรหัสผ่านเก็บไว้จริงเฉพาะเมื่อโปรไฟล์**เดิม** (prop) เป็นแบบรหัสผ่าน — โปรไฟล์ Microsoft
   * ที่สลับกลับมาเป็นรหัสผ่านไม่มีของเดิมให้ "ใช้ต่อ" (ส่ง mask ไป backend จะ 500)
   */
  const hasStoredPassword = !!profile && authTypeOf(profile) === "password";
  const t = useTranslations("systemAdmin.emailProfile");
  const tc = useTranslations("common");
  const tf = useTranslations("form");
  const tfl = useTranslations("field");
  const tv = useTranslations("validation");

  /**
   * โปรไฟล์เดิมมีรหัสผ่านเก็บไว้แล้ว ฟอร์มจึงไม่โชว์ช่องกรอกจนกว่าจะกด "เปลี่ยนรหัสผ่าน" —
   * ตราบใดที่ยังไม่กด ค่าที่ส่งกลับคือ `SECRET_MASK` ซึ่ง backend แปลว่า "ใช้ของเดิม"
   * โปรไฟล์ใหม่ไม่มีของเดิมให้ใช้ จึงเปิดช่องกรอกไว้ตั้งแต่แรกเสมอ
   */
  const [changingPassword, setChangingPassword] = useState(!isEdit);
  /** เหมือน `changingPassword` แต่สำหรับ client secret ของ Microsoft 365 */
  const [changingSecret, setChangingSecret] = useState(
    !hasStoredSecret(profile),
  );

  const form = useForm<EmailProfileFormValues>({
    // สร้าง schema ตอนตรวจ — ป้ายของช่องผู้ใช้เปลี่ยนตามวิธียืนยันตัวตนที่เลือกอยู่
    resolver: ((values, context, options) =>
      zodResolver(
        createEmailProfileSchema(tv, {
          name: t("dialog.profileName"),
          from_email: t("dialog.fromEmail"),
          smtp_host: t("dialog.host"),
          smtp_port: t("dialog.port"),
          smtp_username:
            values.smtp_auth_type === "password"
              ? tfl("username")
              : t("dialog.mailbox"),
          smtp_password: t("dialog.password"),
          oauth_tenant_id: t("dialog.tenantId"),
          oauth_client_id: t("dialog.clientId"),
          oauth_client_secret: t("dialog.clientSecret"),
        }),
      )(values, context, options as never)) as Resolver<EmailProfileFormValues>,
    defaultValues: toEmailProfileFormValues(),
  });
  useServerFieldErrors(form, { EMAIL_SENDER_PROFILE_NAME_EXISTS: "name" });

  useEffect(() => {
    if (open) {
      form.reset(toEmailProfileFormValues(profile ?? undefined));
      setChangingPassword(!profile);
      setChangingSecret(!hasStoredSecret(profile));
    }
  }, [open, profile, form]);

  const submit = form.handleSubmit(
    (values) => {
      onSave(fromEmailProfileFormValues(values, profile ?? undefined));
    },
    () => scrollToFirstInvalidField(),
  );

  /** ผูกช่องกับข้อความผิดพลาด/คำแนะนำของมัน ให้ screen reader อ่านพร้อมช่อง */
  const fieldAria = (
    name: keyof EmailProfileFormValues,
    id: string,
    { required = true, hint }: { required?: boolean; hint?: string } = {},
  ) => {
    const invalid = !!form.formState.errors[name];
    return {
      "aria-required": required || undefined,
      "aria-invalid": invalid,
      "aria-describedby":
        [invalid && `${id}-error`, hint].filter(Boolean).join(" ") || undefined,
    };
  };

  const enabled = form.watch("enabled");
  const smtpHost = form.watch("smtp_host");
  const secure = form.watch("smtp_secure");
  // ช่องพอร์ตคืนค่าเป็นสตริงระหว่างพิมพ์
  const port = Number(form.watch("smtp_port"));
  const portMismatch = port === (secure ? STARTTLS_PORT : TLS_PORT);
  const fromName = form.watch("from_name").trim();
  const fromEmail = form.watch("from_email").trim();

  const changeEncryption = (nextSecure: boolean) => {
    form.setValue("smtp_secure", nextSecure, { shouldDirty: true });
    // เปลี่ยนพอร์ตตามเฉพาะเมื่อเป็นพอร์ตมาตรฐานของอีกแบบ — พอร์ตที่ผู้ใช้ตั้งเองไม่แตะ
    if (port === (nextSecure ? STARTTLS_PORT : TLS_PORT)) {
      form.setValue("smtp_port", nextSecure ? TLS_PORT : STARTTLS_PORT, {
        shouldDirty: true,
        shouldValidate: form.formState.isSubmitted,
      });
    }
  };

  const authType = form.watch("smtp_auth_type");
  const isOAuth = authType !== "password";

  const changeAuthType = (next: EmailProfileAuthType) => {
    form.setValue("smtp_auth_type", next, { shouldDirty: true });
    form.clearErrors();
    if (next === "password") {
      // โปรไฟล์เดิมที่ไม่ใช่ password ไม่มีรหัสผ่านเก็บไว้ให้ใช้ — บังคับให้กรอกใหม่
      if (profile && authTypeOf(profile) !== "password") {
        form.setValue("smtp_password", "", { shouldDirty: true });
        setChangingPassword(true);
      }
      return;
    }
    if (next === "oauth2_app" && !hasStoredSecret(profile)) {
      form.setValue("oauth_client_secret", "", { shouldDirty: true });
      setChangingSecret(true);
    }
    // เติม preset เฉพาะช่องที่ยังว่าง หรือยังเป็น preset ของ Microsoft อีกแบบ (สลับส่วนตัว ↔
    // องค์กร) — ไม่เขียนทับค่าที่ผู้ใช้กรอกเอง
    const preset = MICROSOFT_PRESETS[next];
    const host = form.getValues("smtp_host").trim();
    if (
      !host ||
      Object.values(MICROSOFT_PRESETS).some((p) => p.host === host)
    ) {
      form.setValue("smtp_host", preset.host, { shouldDirty: true });
      form.setValue("smtp_port", preset.port, { shouldDirty: true });
      form.setValue("smtp_secure", false, { shouldDirty: true });
    }
    if (!form.getValues("smtp_username").trim()) {
      form.setValue("smtp_username", form.getValues("from_email"), {
        shouldDirty: true,
      });
    }
  };

  const startChangingSecret = () => {
    form.setValue("oauth_client_secret", "", { shouldDirty: true });
    setChangingSecret(true);
    focusAfterRender("ep-oauth-client-secret");
  };

  const cancelChangingSecret = () => {
    form.setValue("oauth_client_secret", SECRET_MASK, { shouldDirty: false });
    form.clearErrors("oauth_client_secret");
    setChangingSecret(false);
    focusAfterRender("ep-oauth-client-secret-change");
  };

  const startChangingPassword = () => {
    // ล้าง mask ออกก่อน ไม่งั้นผู้ใช้จะเห็นจุดไข่ปลาที่ไม่ใช่รหัสผ่านจริงค้างในช่อง
    form.setValue("smtp_password", "", { shouldDirty: true });
    setChangingPassword(true);
    focusAfterRender("ep-password");
  };

  const cancelChangingPassword = () => {
    form.setValue("smtp_password", SECRET_MASK, { shouldDirty: false });
    form.clearErrors("smtp_password");
    setChangingPassword(false);
    focusAfterRender("ep-password-change");
  };

  return (
    <Dialog open={open} onOpenChange={isSaving ? undefined : onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 gap-1 px-5 pt-5 pr-12 pb-4">
          <DialogTitle className="text-sm">
            {isEdit
              ? tf("editTitle", { entity: t("entity") })
              : tf("addTitle", { entity: t("entity") })}
          </DialogTitle>
          {/* บริบทที่เลื่อนหายไปกับฟอร์ม: เซิร์ฟเวอร์ที่ใช้ส่งและสถานะของโปรไฟล์นี้ */}
          <DialogDescription className="text-xs">
            {smtpHost ? (
              <>
                {smtpHost}
                <span aria-hidden="true"> · </span>
              </>
            ) : null}
            {enabled ? t("statusEnabled") : t("statusDisabled")}
          </DialogDescription>
        </DialogHeader>

        {/* หัว/ท้ายอยู่กับที่ เลื่อนเฉพาะฟอร์มตรงกลาง — ฟอร์มยาวจนปุ่มบันทึก
            เลื่อนหายถ้าปล่อยให้ทั้งกล่องเลื่อนด้วยกัน */}
        {/* noValidate: ไม่งั้นเบราว์เซอร์กัน submit ด้วยกล่องของตัวเอง (type=email) ข้อความของแอปไม่ขึ้น */}
        <form
          noValidate
          onSubmit={submit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto border-y px-5 py-4">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <Field data-invalid={!!form.formState.errors.name}>
                <FieldLabel htmlFor="ep-name" required>
                  {t("dialog.profileName")}
                </FieldLabel>
                <Input
                  id="ep-name"
                  {...form.register("name")}
                  {...fieldAria("name", "ep-name")}
                  placeholder={t("dialog.namePlaceholder")}
                  disabled={isSaving}
                />
                <FieldError id="ep-name-error">
                  {form.formState.errors.name?.message}
                </FieldError>
              </Field>
              <Field className="sm:w-32">
                <FieldLabel htmlFor="ep-enabled">
                  {t("table.status")}
                </FieldLabel>
                {/* กว้างคงที่ — สลับสถานะแล้วช่องชื่อไม่ขยับ */}
                <div className="flex min-h-8 items-center gap-2">
                  <Switch
                    id="ep-enabled"
                    checked={enabled}
                    onCheckedChange={(v) =>
                      form.setValue("enabled", v, { shouldDirty: true })
                    }
                    disabled={isSaving}
                  />
                  <span className="text-xs" aria-hidden="true">
                    {enabled ? t("statusEnabled") : t("statusDisabled")}
                  </span>
                </div>
              </Field>
            </div>

            <section aria-labelledby="ep-sender-section" className="space-y-3">
              <SectionLabel id="ep-sender-section">
                {t("dialog.senderSection")}
              </SectionLabel>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field data-invalid={!!form.formState.errors.from_email}>
                  <FieldLabel htmlFor="ep-from-email" required>
                    {t("dialog.fromEmail")}
                  </FieldLabel>
                  <Input
                    id="ep-from-email"
                    {...form.register("from_email")}
                    {...fieldAria("from_email", "ep-from-email")}
                    type="email"
                    placeholder="purchasing@example.com"
                    disabled={isSaving}
                  />
                  <FieldError id="ep-from-email-error">
                    {form.formState.errors.from_email?.message}
                  </FieldError>
                </Field>

                <Field data-invalid={!!form.formState.errors.from_name}>
                  <FieldLabel htmlFor="ep-from-name">
                    {t("dialog.fromName")}
                  </FieldLabel>
                  <Input
                    id="ep-from-name"
                    {...form.register("from_name")}
                    {...fieldAria("from_name", "ep-from-name", {
                      required: false,
                    })}
                    disabled={isSaving}
                  />
                  <FieldError id="ep-from-name-error">
                    {form.formState.errors.from_name?.message}
                  </FieldError>
                </Field>
              </div>
              {fromEmail && (
                <p className="text-muted-foreground text-xs break-words">
                  {t("dialog.senderPreview")}{" "}
                  <span className="text-foreground font-medium">
                    {fromName ? `${fromName} <${fromEmail}>` : fromEmail}
                  </span>
                </p>
              )}
            </section>

            <section aria-labelledby="ep-smtp-section" className="space-y-3">
              <SectionLabel id="ep-smtp-section">
                {t("dialog.smtpSection")}
              </SectionLabel>
              <Field>
                <FieldLabel htmlFor="ep-auth-type">
                  {t("dialog.authType")}
                </FieldLabel>
                <Select
                  value={authType}
                  onValueChange={(v) =>
                    changeAuthType(v as EmailProfileAuthType)
                  }
                  disabled={isSaving}
                >
                  <SelectTrigger
                    id="ep-auth-type"
                    aria-describedby={isOAuth ? "ep-auth-type-hint" : undefined}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="password">
                      {t("dialog.authPassword")}
                    </SelectItem>
                    <SelectItem value="oauth2_delegated">
                      {t("dialog.authMicrosoftPersonal")}
                    </SelectItem>
                    <SelectItem value="oauth2_app">
                      {t("dialog.authMicrosoft365")}
                    </SelectItem>
                  </SelectContent>
                </Select>
                {isOAuth && (
                  <p
                    id="ep-auth-type-hint"
                    className="text-muted-foreground text-micro"
                  >
                    {t("dialog.oauthGuideHint")}{" "}
                    <a
                      href={OAUTH_GUIDE_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="underline"
                    >
                      {t("dialog.oauthGuideLink")}
                    </a>
                  </p>
                )}
              </Field>
              <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 sm:grid-cols-[minmax(0,1fr)_6rem_10rem]">
                <Field
                  data-invalid={!!form.formState.errors.smtp_host}
                  className="col-span-2 sm:col-span-1"
                >
                  <FieldLabel htmlFor="ep-host" required>
                    {t("dialog.host")}
                  </FieldLabel>
                  <Input
                    id="ep-host"
                    {...form.register("smtp_host")}
                    {...fieldAria("smtp_host", "ep-host")}
                    placeholder="smtp.gmail.com"
                    disabled={isSaving}
                  />
                  <FieldError id="ep-host-error">
                    {form.formState.errors.smtp_host?.message}
                  </FieldError>
                </Field>

                <Field data-invalid={!!form.formState.errors.smtp_port}>
                  <FieldLabel htmlFor="ep-port" required>
                    {t("dialog.port")}
                  </FieldLabel>
                  <Input
                    id="ep-port"
                    {...form.register("smtp_port")}
                    {...fieldAria("smtp_port", "ep-port")}
                    type="number"
                    placeholder="587"
                    disabled={isSaving}
                  />
                  <FieldError id="ep-port-error">
                    {form.formState.errors.smtp_port?.message}
                  </FieldError>
                </Field>

                <Field>
                  <FieldLabel htmlFor="ep-encryption">
                    {t("dialog.encryption")}
                  </FieldLabel>
                  <Select
                    value={secure ? "tls" : "starttls"}
                    onValueChange={(v) => changeEncryption(v === "tls")}
                    disabled={isSaving}
                  >
                    <SelectTrigger
                      id="ep-encryption"
                      aria-describedby={
                        portMismatch ? "ep-encryption-mismatch" : undefined
                      }
                      className="w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="starttls">STARTTLS</SelectItem>
                      <SelectItem value="tls">SSL/TLS</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              {portMismatch && (
                <p
                  id="ep-encryption-mismatch"
                  className="text-warning-ink text-xs"
                >
                  {t("dialog.encryptionMismatch", {
                    port: String(port),
                    expected: secure ? "STARTTLS" : "SSL/TLS",
                  })}
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <Field data-invalid={!!form.formState.errors.smtp_username}>
                  <FieldLabel htmlFor="ep-username" required>
                    {isOAuth ? t("dialog.mailbox") : tfl("username")}
                  </FieldLabel>
                  <Input
                    id="ep-username"
                    {...form.register("smtp_username")}
                    {...fieldAria("smtp_username", "ep-username")}
                    disabled={isSaving}
                  />
                  <FieldError id="ep-username-error">
                    {form.formState.errors.smtp_username?.message}
                  </FieldError>
                </Field>

                {authType === "password" && (
                  <Field data-invalid={!!form.formState.errors.smtp_password}>
                    <FieldLabel
                      htmlFor="ep-password"
                      required={changingPassword}
                    >
                      {t("dialog.password")}
                    </FieldLabel>
                    {changingPassword ? (
                      <>
                        <Input
                          id="ep-password"
                          {...form.register("smtp_password")}
                          {...fieldAria("smtp_password", "ep-password")}
                          type="password"
                          autoComplete="new-password"
                          disabled={isSaving}
                        />
                        {hasStoredPassword && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            className="self-start px-0"
                            onClick={cancelChangingPassword}
                            disabled={isSaving}
                          >
                            {t("dialog.keepPassword")}
                          </Button>
                        )}
                      </>
                    ) : (
                      <div className="flex h-9 items-center gap-2">
                        <span className="text-muted-foreground text-xs">
                          {t("dialog.passwordIsSet")}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          id="ep-password-change"
                          onClick={startChangingPassword}
                          disabled={isSaving}
                        >
                          {t("dialog.changePassword")}
                        </Button>
                      </div>
                    )}
                    <FieldError id="ep-password-error">
                      {form.formState.errors.smtp_password?.message}
                    </FieldError>
                  </Field>
                )}

                {isOAuth && (
                  <Field data-invalid={!!form.formState.errors.oauth_client_id}>
                    <FieldLabel htmlFor="ep-oauth-client-id" required>
                      {t("dialog.clientId")}
                    </FieldLabel>
                    <Input
                      id="ep-oauth-client-id"
                      {...form.register("oauth_client_id")}
                      {...fieldAria("oauth_client_id", "ep-oauth-client-id", {
                        hint:
                          authType === "oauth2_delegated"
                            ? "ep-oauth-client-id-hint"
                            : undefined,
                      })}
                      disabled={isSaving}
                    />
                    <FieldError id="ep-oauth-client-id-error">
                      {form.formState.errors.oauth_client_id?.message}
                    </FieldError>
                    {authType === "oauth2_delegated" && (
                      <p
                        id="ep-oauth-client-id-hint"
                        className="text-muted-foreground text-xs"
                      >
                        {profile && isOAuthConnected(profile)
                          ? t("dialog.oauthConnected", {
                              account:
                                profile.smtp.oauth?.connected_account ?? "",
                            })
                          : isEdit
                            ? t("dialog.oauthNotConnected")
                            : t("dialog.oauthConnectAfterSave")}
                      </p>
                    )}
                  </Field>
                )}

                {authType === "oauth2_app" && (
                  <>
                    <Field
                      data-invalid={!!form.formState.errors.oauth_tenant_id}
                    >
                      <FieldLabel htmlFor="ep-oauth-tenant-id" required>
                        {t("dialog.tenantId")}
                      </FieldLabel>
                      <Input
                        id="ep-oauth-tenant-id"
                        {...form.register("oauth_tenant_id")}
                        {...fieldAria("oauth_tenant_id", "ep-oauth-tenant-id")}
                        placeholder="00000000-0000-0000-0000-000000000000"
                        disabled={isSaving}
                      />
                      <FieldError id="ep-oauth-tenant-id-error">
                        {form.formState.errors.oauth_tenant_id?.message}
                      </FieldError>
                    </Field>

                    <Field
                      data-invalid={!!form.formState.errors.oauth_client_secret}
                    >
                      <FieldLabel
                        htmlFor="ep-oauth-client-secret"
                        required={changingSecret}
                      >
                        {t("dialog.clientSecret")}
                      </FieldLabel>
                      {changingSecret ? (
                        <>
                          <Input
                            id="ep-oauth-client-secret"
                            {...form.register("oauth_client_secret")}
                            {...fieldAria(
                              "oauth_client_secret",
                              "ep-oauth-client-secret",
                            )}
                            type="password"
                            autoComplete="new-password"
                            disabled={isSaving}
                          />
                          {hasStoredSecret(profile) && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              className="self-start px-0"
                              onClick={cancelChangingSecret}
                              disabled={isSaving}
                            >
                              {t("dialog.keepSecret")}
                            </Button>
                          )}
                        </>
                      ) : (
                        <div className="flex h-9 items-center gap-2">
                          <span className="text-muted-foreground text-xs">
                            {t("dialog.secretIsSet")}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            id="ep-oauth-client-secret-change"
                            onClick={startChangingSecret}
                            disabled={isSaving}
                          >
                            {t("dialog.changeSecret")}
                          </Button>
                        </div>
                      )}
                      <FieldError id="ep-oauth-client-secret-error">
                        {form.formState.errors.oauth_client_secret?.message}
                      </FieldError>
                    </Field>
                  </>
                )}
              </div>
            </section>
          </div>

          <DialogFooter className="shrink-0 gap-2 px-5 py-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isSaving}
            >
              {tc("cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={isSaving}>
              {isSaving && isEdit && tf("saving")}
              {isSaving && !isEdit && tf("creating")}
              {!isSaving && isEdit && tc("save")}
              {!isSaving && !isEdit && tc("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
