"use client";

import { use, useState } from "react";
import { browser } from "react-dom";
import { CaloriePlanCard } from "@/components/calorie-plan-card";
import { loadState } from "@/lib/storage";

/** Дані профілю й добова норма на огляді. Показується лише всередині ProfileRequired. */
export function OverviewSummary() {
  use(browser("Профіль зберігається в localStorage браузера."));

  const [profile] = useState(() => loadState().profile);
  if (!profile) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-lg font-semibold">Вітаємо, {profile.displayName}!</p>
        <p>
          Поточна вага: {profile.currentWeightKg} кг. Ціль: {profile.targetWeightKg} кг.
        </p>
      </div>
      <CaloriePlanCard profile={profile} />
    </div>
  );
}
