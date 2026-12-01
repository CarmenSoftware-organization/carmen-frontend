import { useTranslations } from "use-intl";
import { useSrTemplateById } from "../shared/use-sr-template";
import { SrtForm } from "./srt-form";
import { ErrorState } from "@/components/ui/error-state";
import { SrtFormSkeleton } from "./srt-form-skeleton";

export function SrtEditContent({ id }: { id: string }) {
  const t = useTranslations("storeOperation.storeRequisitionTemplate");
  const { data: template, isLoading, error, refetch } = useSrTemplateById(id);

  if (isLoading) return <SrtFormSkeleton />;
  if (error || !template)
    return (
      <ErrorState
        error={error}
        notFoundMessage={t("notFound")}
        onRetry={() => refetch()}
        backTo="/store-operation/store-requisition-template"
      />
    );

  return <SrtForm template={template} />;
}
