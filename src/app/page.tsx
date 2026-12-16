import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { OverviewSummary } from "@/components/overview-summary";
import { ProfileRequired } from "@/components/profile-required";

export default function OverviewPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Головна</h1>
      <Suspense fallback={<Loading />}>
        <ProfileRequired>
          <OverviewSummary />
        </ProfileRequired>
      </Suspense>
    </section>
  );
}
