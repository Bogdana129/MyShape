import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { ProfileRequired } from "@/components/profile-required";
import { ProgressView } from "@/components/progress-view";

export default function ProgressPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Прогрес</h1>
      <Suspense fallback={<Loading />}>
        <ProfileRequired>
          <ProgressView />
        </ProfileRequired>
      </Suspense>
    </section>
  );
}
