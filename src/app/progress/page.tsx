import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { PageTitle } from "@/components/ui/heading";
import { ProfileRequired } from "@/components/profile-required";
import { ProgressView } from "@/components/progress-view";

export default function ProgressPage() {
  return (
    <section className="flex flex-col gap-4">
      <PageTitle>Прогрес</PageTitle>
      <Suspense fallback={<Loading />}>
        <ProfileRequired>
          <ProgressView />
        </ProfileRequired>
      </Suspense>
    </section>
  );
}
