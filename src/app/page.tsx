import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { PageTitle } from "@/components/ui/heading";
import { OverviewSummary } from "@/components/overview-summary";
import { ProfileRequired } from "@/components/profile-required";

export default function OverviewPage() {
  return (
    <section className="flex flex-col gap-4">
      <PageTitle>Головна</PageTitle>
      <Suspense fallback={<Loading />}>
        <ProfileRequired>
          <OverviewSummary />
        </ProfileRequired>
      </Suspense>
    </section>
  );
}
