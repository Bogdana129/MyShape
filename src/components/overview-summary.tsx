"use client";

import { use } from "react";
import { browser } from "react-dom";
import { CaloriePlanCard } from "@/components/calorie-plan-card";
import { Card } from "@/components/ui/card";
import { loadOverviewData, useAppState } from "@/lib/data";

/**
 * Чекає на дані головного екрана: поки вони завантажуються, Suspense показує
 * скелетон, а помилку перехоплює межа помилок. Сам нічого не показує.
 */
export function OverviewDataLoader() {
  use(loadOverviewData());
  return null;
}

/** Дані профілю й добова норма на огляді. Показується лише всередині ProfileRequired. */
export function OverviewSummary() {
  use(browser("Профіль зберігається в localStorage браузера."));

  const { profile } = useAppState();
  if (!profile) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-2 p-5">
        <p className="text-lg font-semibold">Вітаємо, {profile.displayName}!</p>
        <p>
          Поточна вага: {profile.currentWeightKg} кг. Ціль: {profile.targetWeightKg} кг.
        </p>
      </Card>
      <CaloriePlanCard profile={profile} />
    </div>
  );
}
