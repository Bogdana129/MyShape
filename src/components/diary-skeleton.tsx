import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Скелетон щоденника: дата, підсумок дня, форма «Додати порцію» і чотири прийоми їжі. */
export function DiarySkeleton() {
  return (
    <div data-testid="diary-skeleton" aria-busy="true" className="flex flex-col gap-8">
      <span className="sr-only">Завантаження…</span>
      <div className="flex flex-col gap-1 sm:max-w-xs">
        <Skeleton className="h-6 w-16" />
        <Skeleton className="h-11 w-full" />
      </div>
      <Card className="flex flex-col gap-3 p-5">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-16 w-full" />
      </Card>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-7 w-44" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="flex flex-col gap-1">
              <Skeleton className="h-6 w-28" />
              <Skeleton className="h-11 w-full" />
            </div>
          ))}
        </div>
        <Skeleton className="h-10 w-48" />
      </div>
      <div className="flex flex-col gap-4">
        {[0, 1, 2, 3].map((index) => (
          <Card key={index} className="flex flex-col gap-2 p-4">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-5 w-32" />
          </Card>
        ))}
      </div>
    </div>
  );
}
