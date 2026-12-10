import { Suspense } from "react";
import { DiaryView } from "@/components/diary-view";
import { Loading } from "@/components/loading";
import { ProfileRequired } from "@/components/profile-required";

export default function DiaryPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Щоденник</h1>
      <Suspense fallback={<Loading />}>
        <ProfileRequired>
          <DiaryView />
        </ProfileRequired>
      </Suspense>
    </section>
  );
}
