import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { ProfileForm } from "@/components/profile-form";

export default function ProfilePage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Профіль</h1>
      <Suspense fallback={<Loading />}>
        <ProfileForm />
      </Suspense>
    </section>
  );
}
