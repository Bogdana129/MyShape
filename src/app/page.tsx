import { PageTitle } from "@/components/ui/heading";
import { OverviewSkeleton } from "@/components/overview-skeleton";
import { OverviewSummary } from "@/components/overview-summary";
import { ProfileRequired } from "@/components/profile-required";
import { ScreenStates } from "@/components/screen-states";

export default function OverviewPage() {
  return (
    <section className="flex flex-col gap-4">
      <PageTitle>Головна</PageTitle>
      <ScreenStates fallback={<OverviewSkeleton />}>
        <ProfileRequired>
          <OverviewSummary />
        </ProfileRequired>
      </ScreenStates>
    </section>
  );
}
