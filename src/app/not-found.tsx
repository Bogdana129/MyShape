import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { PageTitle } from "@/components/ui/heading";

export const metadata: Metadata = {
  title: "Сторінку не знайдено — MyShape",
};

/** Сторінка 404 для невідомих адрес; меню зі спільного макета лишається видимим. */
export default function NotFound() {
  return (
    <section className="flex flex-col items-start gap-4">
      <PageTitle>Сторінку не знайдено</PageTitle>
      <p className="text-zinc-600 dark:text-zinc-400">
        Такої сторінки в MyShape немає. Перевірте адресу або оберіть розділ у меню.
      </p>
      <ButtonLink href="/">На головну</ButtonLink>
    </section>
  );
}
