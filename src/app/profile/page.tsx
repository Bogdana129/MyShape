import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { PageTitle } from "@/components/ui/heading";
import { ProfileForm } from "@/components/profile-form";

export default function ProfilePage() {
  return (
    <section className="flex flex-col gap-4">
      <PageTitle>Профіль</PageTitle>
      <Suspense fallback={<Loading />}>
        <ProfileForm />
      </Suspense>
    </section>
  );
}
