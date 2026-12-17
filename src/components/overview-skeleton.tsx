import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Скелетон головного екрана: привітання й картка добової норми з кільцем. */
export function OverviewSkeleton() {
  return (
    <div data-testid="overview-skeleton" aria-busy="true" className="flex flex-col gap-8">
      <span className="sr-only">Завантаження…</span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-6 w-72 max-w-full" />
      </div>
      <Card className="flex flex-col gap-6 p-7">
        <Skeleton className="h-7 w-56" />
        <div className="flex flex-col items-center gap-8 sm:flex-row sm:justify-center sm:gap-14">
          <div
            aria-hidden="true"
            className="size-48 shrink-0 animate-pulse rounded-full border-14 border-border"
          />
          <div className="flex flex-col gap-4">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex flex-col gap-1">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-6 w-20" />
              </div>
            ))}
          </div>
        </div>
        <Skeleton className="h-5 w-64 max-w-full" />
      </Card>
    </div>
  );
}
