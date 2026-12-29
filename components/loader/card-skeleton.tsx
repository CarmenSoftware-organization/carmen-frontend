import { useTranslations } from "use-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

function CardSkeletonItem() {
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="px-4 py-3">
        <Skeleton className="h-4 w-32" />
        <div className="flex items-center justify-between">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-4 w-20 rounded-full" />
        </div>
      </CardHeader>
      <Separator />
      <CardContent className="space-y-2 px-4 py-3">
        <div className="flex items-center gap-2">
          <Skeleton className="size-3 rounded-full" />
          <Skeleton className="h-3 w-24" />
        </div>
        <div className="flex items-start gap-2">
          <Skeleton className="mt-0.5 size-3 rounded-full" />
          <div className="space-y-1">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3.5 w-28" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface CardSkeletonGridProps {
  readonly count?: number;
}

export function CardSkeletonGrid({ count = 8 }: CardSkeletonGridProps) {
  const tc = useTranslations("common");
  return (
    <div
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">{tc("loading")}</span>
      {Array.from({ length: count }, (_, i) => (
        <CardSkeletonItem key={i} />
      ))}
    </div>
  );
}
