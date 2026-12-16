import { Suspense } from "react";
import { DiaryView } from "@/components/diary-view";
import { Loading } from "@/components/loading";
import { PageTitle } from "@/components/ui/heading";
import { ProfileRequired } from "@/components/profile-required";

export default function DiaryPage() {
  return (
    <section className="flex flex-col gap-4">
      <PageTitle>Щоденник</PageTitle>
      <Suspense fallback={<Loading />}>
        <ProfileRequired>
          <DiaryView />
        </ProfileRequired>
      </Suspense>
    </section>
  );
}
