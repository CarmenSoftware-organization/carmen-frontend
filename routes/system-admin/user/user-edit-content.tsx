import { useTranslations } from "use-intl";
import { useUserById } from "@/hooks/use-user";
import { UserAssignedForm } from "./user-assigned-form";
import { ErrorState } from "@/components/ui/error-state";
import { FormPageHeaderSkeleton } from "@/components/loader/form-page-skeleton";
import { CompactSectionSkeleton } from "@/components/share/compact-section";
import { USER_LAYOUT } from "./user-assigned-layout";
import { FormPageShell } from "@/components/share/form-page-shell";

export function UserEditContent({ id }: { id: string }) {
  const tErr = useTranslations("systemAdmin.user");
  const { data: user, isLoading, error, refetch } = useUserById(id);

  // โครงเดียวกับหน้าจริง: (ข้อมูล · บทบาท) | คลัง — เนื้อหาไม่กระโดดตอนข้อมูลมา
  if (isLoading)
    return (
      <FormPageShell width="wide" header={<FormPageHeaderSkeleton />}>
        <div className={USER_LAYOUT.container}>
          <div className={USER_LAYOUT.grid}>
            <div className={USER_LAYOUT.aside}>
              <CompactSectionSkeleton first className="h-28" />
              <CompactSectionSkeleton className="h-40" />
            </div>
            <div className={USER_LAYOUT.main}>
              <CompactSectionSkeleton first className="h-96" />
            </div>
          </div>
        </div>
      </FormPageShell>
    );
  if (error || !user)
    return (
      <ErrorState
        error={error}
        notFoundMessage={tErr("notFound")}
        onRetry={() => refetch()}
        backTo="/system-admin/user"
      />
    );

  return <UserAssignedForm user={user} />;
}
