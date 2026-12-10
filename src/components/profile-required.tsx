"use client";

import Link from "next/link";
import { use, useState, type ReactNode } from "react";
import { browser } from "react-dom";
import { loadState } from "@/lib/storage";

/**
 * Показує вміст лише за наявності збереженого профілю,
 * інакше — запрошення заповнити профіль. Працює лише в браузері.
 */
export function ProfileRequired({ children }: { children: ReactNode }) {
  use(browser("Профіль зберігається в localStorage браузера."));

  const [hasProfile] = useState(() => loadState().profile !== null);

  if (hasProfile) {
    return children;
  }

  return (
    <div
      data-testid="profile-invitation"
      className="flex flex-col items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-900 dark:bg-emerald-950"
    >
      <p className="text-emerald-900 dark:text-emerald-100">
        Спершу заповніть профіль: без нього MyShape не може розрахувати норму
        калорій, вести щоденник і показувати прогрес.
      </p>
      <Link
        href="/profile"
        className="rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
      >
        Заповнити профіль
      </Link>
    </div>
  );
}
