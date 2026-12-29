import { Controller, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "use-intl";
import { Check, Shield } from "lucide-react";
import { PagedChecklist } from "@/components/lookup/paged-checklist";
import { cn } from "@/lib/utils";
import type { Role } from "@/types/role";
import { useRole } from "../shared/use-role";
import { CompactSection } from "@/components/share/compact-section";
import type { UserRoleAssignment } from "@/types/user";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import { PendingChanges } from "./user-assigned-changes";
import { EmptyState } from "./user-assigned-ui";
import type { UserAssignedFormValues } from "./user-assigned-form-schema";

/** คำอธิบายที่แค่ทวนชื่อ ("HOD" → "HOD role") ไม่บอกอะไรเพิ่ม — ไม่แสดง (กติกาข้อ 9) */
function usefulDescription(name: string, description?: string | null) {
  const text = description?.trim();
  if (!text) return undefined;
  const plain = text.toLowerCase().replace(/\s+role$/, "");
  return plain === name.trim().toLowerCase() ? undefined : text;
}

/* ------------------------------------------------------------------ */
/* RoleToggleCard — single role pickable card                          */
/* ------------------------------------------------------------------ */

interface RoleToggleCardProps {
  readonly role: Role;
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly onChange: (checked: boolean) => void;
}

function RoleToggleCard({
  role,
  checked,
  disabled,
  onChange,
}: RoleToggleCardProps) {
  const description = usefulDescription(role.name, role.description);
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      // การ์ดอยู่ใต้ cmdk Command ซึ่ง preventDefault ทุก Enter ที่ bubble ถึง root —
      // หยุดที่ปุ่มเพื่อให้ Enter ยัง click การ์ดตามปกติ
      onKeyDown={(e) => {
        if (e.key === "Enter") e.stopPropagation();
      }}
      disabled={disabled}
      aria-pressed={checked}
      className={cn(
        "group flex w-full items-center gap-3 px-3 py-2 text-left transition-colors",
        checked ? "bg-primary/5" : "hover:bg-muted/40",
        disabled && "cursor-not-allowed opacity-60 hover:bg-transparent",
      )}
    >
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate text-xs",
            checked ? "text-foreground font-medium" : "text-foreground/90",
          )}
        >
          {role.name}
        </p>
        {description && (
          <p className="text-muted-foreground text-micro line-clamp-1">
            {description}
          </p>
        )}
      </div>
      <div
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
          checked
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border group-hover:border-foreground/30 bg-transparent",
        )}
        aria-hidden="true"
      >
        {checked && <Check className="size-3" strokeWidth={3} />}
      </div>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* RolesSection — form section wrapping all roles                      */
/* ------------------------------------------------------------------ */

interface RolesSectionProps {
  readonly form: UseFormReturn<UserAssignedFormValues>;
  /** โหมดดู — แสดงเฉพาะบทบาทที่ถืออยู่ ไม่ใช่รายการให้ติ๊กที่ถูก disable */
  readonly isView: boolean;
  readonly isPending: boolean;
  readonly count: number;
  /** บทบาทตอนเปิดฟอร์ม กับที่เลือกอยู่ — ใช้บอกส่วนต่างที่ยังไม่บันทึก */
  readonly initialIds: string[];
  readonly currentIds: string[];
  /** บทบาทที่มากับตัวผู้ใช้ (มีชื่อกับคำอธิบายครบ) — ใช้ในโหมดดู ไม่ต้องยิงทะเบียนบทบาท */
  readonly assignedRoles: readonly UserRoleAssignment[];
}

// เส้นคั่นระหว่างการ์ด — แถว virtual เป็นลูกของ div ภายใน VirtualCommandList
// `divide-y` บนกรอบจึงไม่ถึง ต้องเลือกแถวด้วย data-index แทน
const ROLE_LIST_CLASS =
  "rounded-lg [&_[data-index]]:border-border/60 [&_[data-index]:not(:last-child)]:border-b";

export function RolesSection({
  form,
  isView,
  isPending,
  count,
  initialIds,
  currentIds,
  assignedRoles,
}: RolesSectionProps) {
  const t = useTranslations("systemAdmin.user");
  const tc = useTranslations("common");
  const tl = useTranslations("lookup");
  const tsr = useTranslations("systemAdmin.role");
  const { dateFormat } = useProfile();

  let body;
  if (isView && assignedRoles.length === 0) {
    body = (
      <EmptyState
        icon={Shield}
        title={t("noRolesAssigned")}
        desc={t("noRolesAssignedDesc")}
      />
    );
  } else if (isView) {
    // โหมดดู: เฉพาะบทบาทที่ถืออยู่ หนึ่งแถวต่อบทบาท (ชื่อ · ตั้งแต่เมื่อไร) — เดิมโชว์ทะเบียน
    // บทบาททั้ง BU แบบ disabled ให้ไล่หาเองว่าแถวไหนติ๊ก และต้องยิงทะเบียนทั้งที่แค่เปิดดู
    body = (
      <ul className="divide-border/60 -my-2 divide-y">
        {assignedRoles.map((role) => {
          const description = usefulDescription(
            role.application_role_name,
            role.application_role_description,
          );
          return (
            <li
              key={role.application_role_id}
              className="flex items-baseline justify-between gap-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <div className="font-medium break-words">
                  {role.application_role_name}
                </div>
                {description && (
                  <div className="text-muted-foreground mt-0.5 line-clamp-2">
                    {description}
                  </div>
                )}
              </div>
              {role.assigned_at && (
                <span className="text-muted-foreground shrink-0 tabular-nums">
                  {t("roleSince", {
                    date: formatDate(role.assigned_at, dateFormat),
                  })}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    );
  } else {
    body = (
      <Controller
        control={form.control}
        name="role_ids"
        render={({ field }) => (
          // กว้างไม่เกิน 42rem: แถวของบทบาทมีชื่อชิดซ้าย เครื่องหมายติ๊กชิดขวา — ปล่อยเต็มการ์ด
          // บนจอกว้างแล้วติ๊กอยู่ห่างจากชื่อเป็นพันพิกเซล
          <div role="group" aria-label={tsr("title")} className="max-w-2xl">
            {/* การ์ดแสดงสถานะติ๊กเองจึงปิด badge — role ที่ assign ไว้แต่ยังไม่อยู่ในหน้าที่โหลด
                (ปิดใช้งาน/หลังหน้าแรก) PagedChecklist ปักไว้บนสุดให้เห็นและเอาออกได้ */}
            <PagedChecklist<Role>
              useListHook={useRole}
              getId={(r) => r.id}
              getLabel={(r) => r.name}
              value={field.value ?? []}
              onChange={field.onChange}
              disabled={isPending}
              showSelectedBadges={false}
              maxHeight={360}
              searchPlaceholder={tl("search", { entity: tsr("entity") })}
              estimateSize={52}
              className={ROLE_LIST_CLASS}
              renderItem={(role, checked, toggle) => (
                <RoleToggleCard
                  role={role}
                  checked={checked}
                  disabled={isPending}
                  onChange={() => toggle()}
                />
              )}
              emptyMessage={
                <EmptyState
                  icon={Shield}
                  title={t("noRolesAvailable")}
                  desc={t("noRolesAvailableDesc")}
                />
              }
              noResultMessage={
                <span className="text-muted-foreground text-xs">
                  {tc("noSearchResult")}
                </span>
              }
            />
          </div>
        )}
      />
    );
  }

  return (
    <CompactSection
      title={tsr("title")}
      description={t("assignRolesDesc")}
      count={count}
      action={
        !isView && <PendingChanges initial={initialIds} current={currentIds} />
      }
    >
      {body}
    </CompactSection>
  );
}
