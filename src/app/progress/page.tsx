import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { ProfileRequired } from "@/components/profile-required";

export default function ProgressPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Прогрес</h1>
      <Suspense fallback={<Loading />}>
        <ProfileRequired>
          <p className="text-zinc-600 dark:text-zinc-400">
            Тут будуть журнал зважувань і прогрес до цільової ваги.
          </p>
        </ProfileRequired>
      </Suspense>
    </section>
  );
}
