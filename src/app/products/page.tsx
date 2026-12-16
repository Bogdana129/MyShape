import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { PageTitle } from "@/components/ui/heading";
import { ProductsBrowser } from "@/components/products-browser";

export default function ProductsPage() {
  return (
    <section className="flex flex-col gap-4">
      <PageTitle>Каталог</PageTitle>
      <Suspense fallback={<Loading />}>
        <ProductsBrowser />
      </Suspense>
    </section>
  );
}
