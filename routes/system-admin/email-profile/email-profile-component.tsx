import { useState } from "react";
import { Link2, Loader2, Pencil, Send, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import { ListPageShell } from "@/components/share/list-page-shell";
import { DocumentListActions } from "@/components/share/document-list-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusDotBadge } from "@/components/ui/status-dot-badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  authTypeOf,
  isOAuthConnected,
  type EmailProfile,
  type EmailProfileAuthType,
} from "@/types/email-profile";
import { EmailProfileOAuthDialog } from "./email-profile-oauth-dialog";
import { EmailProfileDialog } from "./email-profile-dialog";
import { EmailProfileTestDialog } from "./email-profile-test-dialog";
import { useEmailProfiles } from "@/hooks/use-email-profiles";
import { useWriteGate } from "../shared/use-write-gate";
import { cn } from "@/lib/utils";

/** วิธีล็อกอินเข้าเซิร์ฟเวอร์ — ข้อความชุดเดียวกับตัวเลือกในฟอร์ม */
const AUTH_LABEL_KEY = {
  password: "dialog.authPassword",
  oauth2_delegated: "dialog.authMicrosoftPersonal",
  oauth2_app: "dialog.authMicrosoft365",
} as const satisfies Record<EmailProfileAuthType, string>;

/**
 * หน้าตั้งค่าโปรไฟล์อีเมลผู้ส่งของหน่วยธุรกิจ — สร้าง/แก้/ลบ/ตั้งค่าเริ่มต้น และทดสอบส่ง
 *
 * ทุกโปรไฟล์เก็บรวมกันเป็น array เดียวใน app-config key `email_profiles` (ไม่มี list
 * endpoint แยก ไม่มี pagination) จึงใช้ตาราง HTML ธรรมดาแทน `DataGrid`
 *
 * @returns React element ของหน้า email profile
 */
export default function EmailProfileComponent() {
  const t = useTranslations("systemAdmin.emailProfile");
  const tc = useTranslations("common");
  const tt = useTranslations("toast");

  const { value, isLoading, isError, save, isSaving, testProfile, isTesting } =
    useEmailProfiles();
  const { profiles, default_profile_id } = value;

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<EmailProfile | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<EmailProfile | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testTarget, setTestTarget] = useState<EmailProfile | null>(null);
  const [connectTarget, setConnectTarget] = useState<EmailProfile | null>(null);
  // ทุกการเขียนของหน้านี้คือ PUT/POST ที่ `config/app-config` ซึ่ง gateway ตรวจ
  // `configuration.app_config.update` — ไม่ใช่ `system_admin.config_email.update` ที่ไม่มี endpoint ไหนตรวจ
  const gate = useWriteGate("configuration.app_config");
  const writeDenied = !gate.allowed("update");
  const guarded = (fn: () => void) => () => {
    if (gate.pass("update")) fn();
  };

  const openAdd = () => {
    setEditingProfile(null);
    setDialogOpen(true);
  };

  const openEdit = (profile: EmailProfile) => {
    setEditingProfile(profile);
    setDialogOpen(true);
  };

  const handleSave = (profile: EmailProfile) => {
    const isEdit = profiles.some((p) => p.id === profile.id);

    // ── ประกอบ `profiles[]` ก่อนส่ง — ยังต้องส่งทั้งชุดเสมอ ──
    // save เป็นการเขียนทับ value ทั้งก้อน (ไม่ใช่ partial update) ไม่ส่งโปรไฟล์เดิมมาด้วย =
    // รายการที่ไม่ได้แก้หายไปเงียบๆ backend จับคู่รหัสผ่านที่เก็บไว้ด้วย `id` ของโปรไฟล์
    // (ไม่ใช่ตามตำแหน่งใน array แล้ว — Task B1 แก้เป็น id-based ใน commit 49162675a)
    // โปรไฟล์ที่ยังถือค่า mask แต่ `id` ไม่ตรงกับของที่เก็บไว้ backend จะ throw ดังนั้น
    // โปรไฟล์ใหม่ (id ใหม่) ต้องมีรหัสผ่านจริงเสมอ ห้ามส่ง mask — แก้ไข = map ทับที่ id เดิม,
    // เพิ่มใหม่ = append ต่อท้าย (ลำดับไม่มีผลต่อการจับคู่รหัสผ่านอีกแล้ว แต่ก็ไม่มีเหตุผลต้อง
    // สลับลำดับอยู่ดี)
    const nextProfiles = isEdit
      ? profiles.map((p) => (p.id === profile.id ? profile : p))
      : [...profiles, profile];
    // เหลือโปรไฟล์เดียว → เป็นค่าเริ่มต้นโดยอัตโนมัติ
    const nextDefault =
      nextProfiles.length === 1 ? nextProfiles[0].id : default_profile_id;

    save(
      { default_profile_id: nextDefault, profiles: nextProfiles },
      {
        onSuccess: () => {
          toast.success(
            isEdit
              ? tt("updateSuccess", { entity: t("entity") })
              : tt("createSuccess", { entity: t("entity") }),
          );
          setDialogOpen(false);
        },
      },
    );
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    // ลบแล้วลำดับของรายการที่เหลือเลื่อนตามธรรมชาติ — ไม่มีผลอะไร (backend จับคู่รหัสผ่าน
    // ด้วย `id` ไม่ใช่ตำแหน่ง) ใช้ `filter` ตรงไปตรงมา ไม่ต้องคิดเรื่องลำดับ
    const nextProfiles = profiles.filter((p) => p.id !== deleteTarget.id);
    const nextDefault =
      nextProfiles.length === 0
        ? null
        : nextProfiles.length === 1
          ? nextProfiles[0].id
          : default_profile_id;

    save(
      { default_profile_id: nextDefault, profiles: nextProfiles },
      {
        onSuccess: () => {
          toast.success(tt("deleteSuccess", { entity: t("entity") }));
          setDeleteTarget(null);
        },
      },
    );
  };

  const handleSetDefault = (profile: EmailProfile) => {
    // ไม่แตะ `profiles` เลย — ส่งอาเรย์เดิมกลับไปตามลำดับเดิม เปลี่ยนแค่ default_profile_id
    save(
      { default_profile_id: profile.id, profiles },
      {
        onSuccess: () =>
          toast.success(t("setDefaultSuccess", { name: profile.name })),
      },
    );
  };

  const handleTest = (profile: EmailProfile) => {
    setTestTarget(profile);
  };

  const handleTestSend = (to: string) => {
    const profile = testTarget;
    if (!profile) return;
    setTestingId(profile.id);
    testProfile(
      { profile_id: profile.id, to },
      {
        onSuccess: (response) => {
          // gateway ห่อผลลัพธ์ไว้ใต้ `data` เสมอ — อ่านระดับบนสุดจะได้ undefined
          // และ HTTP 200 เองก็ไม่ได้แปลว่าส่งสำเร็จ ต้องอ่าน `sent`/`error` ต่ออีกชั้น
          const result = response.data;
          if (result?.sent) {
            toast.success(
              t("testSentSuccess", { recipient: result.recipient ?? to }),
            );
            setTestTarget(null);
          } else {
            // ส่งไม่สำเร็จ → คงกล่องไว้ให้แก้ปลายทางแล้วลองใหม่ได้ทันที
            toast.error(result?.error || t("testSentFailure"));
          }
        },
        onSettled: () => setTestingId(null),
      },
    );
  };

  // ชิ้นส่วนของหนึ่งโปรไฟล์ — ใช้ทั้งในตาราง (กล่องกว้าง) และรายการแบบซ้อน (กล่องแคบ)
  const rows = profiles.map((profile) => {
    const isDefault = profile.id === default_profile_id;
    // ลบตัวที่เป็นค่าเริ่มต้นไม่ได้ถ้ายังมีตัวอื่น — ต้องตั้งตัวใหม่ก่อน
    const deleteDisabled = isDefault && profiles.length > 1;
    const isRowTesting = isTesting && testingId === profile.id;
    // ชื่อปุ่มบอกโปรไฟล์ด้วย — ไม่งั้น screen reader ได้ยิน "Edit" ซ้ำทุกแถว
    const labelFor = (action: string) => `${action}: ${profile.name}`;
    return {
      profile,
      name: (
        // ตัดบรรทัดได้เฉพาะในรายการแบบซ้อน — ในตารางคอลัมน์กว้างเท่าเนื้อหา (`w-px`) ถ้ายอมให้
        // ตัด คอลัมน์จะหดเหลือเท่าชิ้นที่กว้างสุดแล้วป้ายตกบรรทัดทั้งที่จอมีที่
        <div className="flex flex-wrap items-center gap-1.5 @min-[75rem]:flex-nowrap">
          <span className="font-medium">{profile.name}</span>
          {isDefault && (
            <Badge variant="success-light" size="xs">
              {t("defaultBadge")}
            </Badge>
          )}
        </div>
      ),
      // ที่ผู้ขายเห็นในกล่องจดหมาย: ชื่อผู้ส่งนำ ที่อยู่ตาม (ไม่ตั้งชื่อ = เห็นแค่ที่อยู่)
      sender: (
        <>
          {profile.from_name && (
            <div
              className="@min-[75rem]:max-w-72 @min-[75rem]:truncate"
              title={profile.from_name}
            >
              {profile.from_name}
            </div>
          )}
          <div
            className={cn(
              "break-all @min-[75rem]:max-w-72 @min-[75rem]:truncate",
              profile.from_name && "text-muted-foreground",
            )}
            title={profile.from_email}
          >
            {profile.from_email}
          </div>
        </>
      ),
      server: (
        <>
          <div className="truncate font-mono" title={profile.smtp.host}>
            {profile.smtp.host
              ? `${profile.smtp.host}:${profile.smtp.port}`
              : "—"}
          </div>
          <div className="text-muted-foreground truncate">
            {t(AUTH_LABEL_KEY[authTypeOf(profile)])}
          </div>
        </>
      ),
      status: (
        <div className="flex flex-wrap items-center gap-1 @min-[75rem]:flex-col @min-[75rem]:items-start">
          <StatusDotBadge tone={profile.enabled ? "success" : "neutral"}>
            {profile.enabled ? t("statusEnabled") : t("statusDisabled")}
          </StatusDotBadge>
          {authTypeOf(profile) === "oauth2_delegated" &&
            !isOAuthConnected(profile) && (
              <StatusDotBadge tone="warning">
                {t("badgeNotConnected")}
              </StatusDotBadge>
            )}
        </div>
      ),
      actions: (
        <div className="flex items-center justify-end gap-1">
          {!isDefault && (
            <Button
              variant="ghost"
              size="xs"
              onClick={guarded(() => handleSetDefault(profile))}
              disabled={isSaving}
              aria-label={labelFor(t("setDefault"))}
              {...gate.fade("update")}
            >
              <Star className="size-3" aria-hidden="true" />
              {t("setDefault")}
            </Button>
          )}
          {authTypeOf(profile) === "oauth2_delegated" && (
            <Button
              variant="ghost"
              size="xs"
              onClick={guarded(() => setConnectTarget(profile))}
              aria-label={labelFor(
                isOAuthConnected(profile) ? t("reconnect") : t("connect"),
              )}
              {...gate.fade("update")}
            >
              <Link2 className="size-3" aria-hidden="true" />
              {isOAuthConnected(profile) ? t("reconnect") : t("connect")}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={guarded(() => handleTest(profile))}
            disabled={isTesting}
            aria-label={labelFor(t("testSend"))}
            title={t("testSend")}
            aria-busy={isRowTesting || undefined}
            {...gate.fade("update")}
          >
            {isRowTesting ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="size-3.5" aria-hidden="true" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={guarded(() => openEdit(profile))}
            aria-label={labelFor(tc("edit"))}
            {...gate.fade("update")}
          >
            <Pencil className="size-3.5" aria-hidden="true" />
          </Button>
          {deleteDisabled ? (
            <Tooltip>
              <TooltipTrigger asChild>
                {/* aria-disabled แทน disabled — โฟกัสได้เอง tooltip ที่บอกเหตุผลจึงขึ้นตอนใช้คีย์บอร์ด */}
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={guarded(() => {})}
                  aria-disabled="true"
                  aria-label={labelFor(tc("delete"))}
                  className="opacity-50"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t("cannotDeleteDefaultTooltip")}</TooltipContent>
            </Tooltip>
          ) : (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={guarded(() => setDeleteTarget(profile))}
              aria-label={labelFor(tc("delete"))}
              {...gate.fade("update")}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      ),
    };
  });

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      actions={
        !isError && !isLoading ? (
          <DocumentListActions
            onAdd={guarded(openAdd)}
            addDisabled={writeDenied}
            addLabel={t("add")}
            hideExportPrint
          />
        ) : undefined
      }
    >
      {isError && <ErrorState message={t("loadError")} />}

      {!isError && isLoading && (
        <div role="status" aria-busy="true" className="space-y-2">
          <span className="sr-only">{tc("loading")}</span>
          <Skeleton className="h-9 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      )}

      {!isError && !isLoading && profiles.length === 0 && (
        <p className="text-muted-foreground text-xs">{t("empty")}</p>
      )}

      {!isError && !isLoading && profiles.length > 0 && (
        // `@container`: ตาราง ↔ รายการแบบซ้อน ตัดสินจากความกว้างของกล่องนี้ ไม่ใช่ของจอ
        <div className="@container">
          {/* กล่องแคบ: ซ้อนเป็นรายการ — ตาราง 5 คอลัมน์ไม่พอที่ ปุ่มของแถวจะหลุดไปนอกจอ */}
          <ul
            aria-label={t("title")}
            className="bg-card divide-y rounded-xl border @min-[75rem]:hidden"
          >
            {rows.map(({ profile, name, sender, server, status, actions }) => (
              <li key={profile.id} className="space-y-1.5 p-3 text-xs">
                {name}
                <div className="grid gap-x-5 gap-y-1.5 @xl:grid-cols-2">
                  <div className="min-w-0">{sender}</div>
                  <div className="min-w-0">{server}</div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {status}
                  {actions}
                </div>
              </li>
            ))}
          </ul>

          <div className="bg-card hidden overflow-x-auto rounded-xl border @min-[75rem]:block">
            <table aria-label={t("title")} className="w-full text-xs">
              {/* ทุกคอลัมน์กว้างเท่าเนื้อหา (`w-px` + nowrap) ยกเว้นเซิร์ฟเวอร์ที่รับที่เหลือและตัดด้วย … */}
              <thead className="bg-muted border-b">
                <tr>
                  <th
                    scope="col"
                    className="h-9 w-px px-3 pr-6 text-left font-medium whitespace-nowrap"
                  >
                    {t("table.name")}
                  </th>
                  <th
                    scope="col"
                    className="h-9 w-px px-3 pr-6 text-left font-medium whitespace-nowrap"
                  >
                    {t("table.from")}
                  </th>
                  <th
                    scope="col"
                    className="h-9 min-w-48 px-3 pr-6 text-left font-medium"
                  >
                    {t("table.server")}
                  </th>
                  <th
                    scope="col"
                    className="h-9 w-px px-3 pr-6 text-left font-medium whitespace-nowrap"
                  >
                    {t("table.status")}
                  </th>
                  <th
                    scope="col"
                    className="h-9 w-px px-3 text-right font-medium whitespace-nowrap"
                  >
                    {tc("rowActions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(
                  ({ profile, name, sender, server, status, actions }) => (
                    <tr key={profile.id} className="border-b last:border-0">
                      <th
                        scope="row"
                        className="px-3 py-2 pr-6 text-left font-normal whitespace-nowrap"
                      >
                        {name}
                      </th>
                      <td className="px-3 py-2 pr-6 whitespace-nowrap">
                        {sender}
                      </td>
                      <td className="w-full max-w-0 px-3 py-2 pr-6">
                        {server}
                      </td>
                      <td className="px-3 py-2 pr-6 whitespace-nowrap">
                        {status}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">{actions}</td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EmailProfileDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        profile={editingProfile}
        onSave={handleSave}
        isSaving={isSaving}
      />

      {/* mount เฉพาะตอนเปิด — ค่าตั้งต้นของช่องปลายทางจึงมาจาก initializer ไม่ต้องใช้ effect sync */}
      {testTarget && (
        <EmailProfileTestDialog
          open
          onOpenChange={(open) => !open && setTestTarget(null)}
          profile={testTarget}
          onSend={handleTestSend}
          isSending={isTesting}
        />
      )}

      {/* mount เฉพาะตอนเปิด — ปิด = unmount = poll หยุดทันที */}
      {connectTarget && (
        <EmailProfileOAuthDialog
          profile={connectTarget}
          onOpenChange={(open) => !open && setConnectTarget(null)}
        />
      )}

      <DeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && !isSaving && setDeleteTarget(null)}
        title={t("deleteTitle")}
        description={t("deleteConfirm", { name: deleteTarget?.name ?? "" })}
        isPending={isSaving}
        onConfirm={handleDelete}
      />
    </ListPageShell>
  );
}
