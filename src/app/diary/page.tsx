import { DiarySkeleton } from "@/components/diary-skeleton";
import { DiaryView } from "@/components/diary-view";
import { PageTitle } from "@/components/ui/heading";
import { ProfileRequired } from "@/components/profile-required";
import { ScreenStates } from "@/components/screen-states";

export default function DiaryPage() {
  return (
    <section className="flex flex-col gap-4">
      <PageTitle>Щоденник</PageTitle>
      <ScreenStates fallback={<DiarySkeleton />}>
        <ProfileRequired>
          <DiaryView />
        </ProfileRequired>
      </ScreenStates>
    </section>
  );
}
