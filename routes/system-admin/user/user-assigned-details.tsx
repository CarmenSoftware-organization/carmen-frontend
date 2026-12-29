import { Controller, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "use-intl";
import { LookupDepartment } from "@/components/lookup/lookup-department";
import { CompactSection, FieldGrid } from "@/components/share/compact-section";
import { SettingField } from "@/components/share/setting-field";
import type { UserDetail } from "@/types/user";
import type { UserAssignedFormValues } from "./user-assigned-form-schema";

interface DetailsSectionProps {
  readonly form: UseFormReturn<UserAssignedFormValues>;
  readonly user: UserDetail;
  readonly isView: boolean;
  readonly isPending: boolean;
}

/**
 * ข้อมูลของผู้ใช้ + แผนกที่สังกัด (**เลือกได้ค่าเดียว** จึงเป็น lookup ไม่ใช่ checkbox)
 *
 * แก้ได้ช่องเดียวคือแผนก ที่เหลือเป็นบัญชีของเจ้าตัว (แก้ที่หน้า Profile ของเขาเอง) จึงแสดงเป็น
 * ข้อความทั้งสองโหมด · โหมดดูใช้ชื่อแผนกที่มากับตัวผู้ใช้ ไม่ต้องยิงทะเบียนแผนก
 */
export function DetailsSection({
  form,
  user,
  isView,
  isPending,
}: DetailsSectionProps) {
  const t = useTranslations("systemAdmin.user");
  const tfl = useTranslations("field");
  const account = user.user;

  return (
    <CompactSection
      first
      title={t("detailsTitle")}
      description={t("detailsDesc")}
    >
      <FieldGrid>
        {isView ? (
          <SettingField label={t("department")} value={user.department?.name} />
        ) : (
          <div className="min-w-0">
            <div
              className="text-foreground mb-1 text-xs font-semibold"
              aria-hidden="true"
            >
              {t("department")}
            </div>
            <Controller
              control={form.control}
              name="department_id"
              render={({ field }) => (
                <LookupDepartment
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isPending}
                  className="w-full"
                  ariaLabel={t("department")}
                />
              )}
            />
          </div>
        )}
        <SettingField label={tfl("username")} value={account.username} />
        <SettingField label={tfl("phone")} value={account.telephone} />
      </FieldGrid>
    </CompactSection>
  );
}
