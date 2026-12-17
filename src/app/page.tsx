import { Suspense } from "react";
import { PageTitle } from "@/components/ui/heading";
import { OverviewErrorBoundary } from "@/components/overview-error-boundary";
import { OverviewSkeleton } from "@/components/overview-skeleton";
import { OverviewDataLoader, OverviewSummary } from "@/components/overview-summary";
import { ProfileRequired } from "@/components/profile-required";

export default function OverviewPage() {
  return (
    <section className="flex flex-col gap-4">
      <PageTitle>Головна</PageTitle>
      <OverviewErrorBoundary>
        <Suspense fallback={<OverviewSkeleton />}>
          <OverviewDataLoader />
          <ProfileRequired>
            <OverviewSummary />
          </ProfileRequired>
        </Suspense>
      </OverviewErrorBoundary>
    </section>
  );
}
