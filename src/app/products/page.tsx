import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { ProductsBrowser } from "@/components/products-browser";

export default function ProductsPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Продукти</h1>
      <Suspense fallback={<Loading />}>
        <ProductsBrowser />
      </Suspense>
    </section>
  );
}
