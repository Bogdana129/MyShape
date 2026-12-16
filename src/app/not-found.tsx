import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Сторінку не знайдено — MyShape",
};

/** Сторінка 404 для невідомих адрес; меню зі спільного макета лишається видимим. */
export default function NotFound() {
  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-bold">Сторінку не знайдено</h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        Такої сторінки в MyShape немає. Перевірте адресу або оберіть розділ у меню.
      </p>
      <Link
        href="/"
        className="rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
      >
        На головну
      </Link>
    </section>
  );
}
