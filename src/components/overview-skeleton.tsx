import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Скелетон головного екрана: картка привітання й картка добової норми. */
export function OverviewSkeleton() {
  return (
    <div data-testid="overview-skeleton" aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Завантаження…</span>
      <Card className="flex flex-col gap-2 p-5">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-6 w-72 max-w-full" />
      </Card>
      <Card className="flex flex-col gap-3 p-5">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-9 w-36" />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="flex flex-col gap-1">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-6 w-20" />
            </div>
          ))}
        </div>
        <Skeleton className="h-4 w-64 max-w-full" />
      </Card>
    </div>
  );
}
