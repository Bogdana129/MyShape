"use client";

import { use } from "react";
import { browser } from "react-dom";
import { CaloriePlanCard } from "@/components/calorie-plan-card";
import { calculateCaloriePlan } from "@/lib/calories";
import { useAppState } from "@/lib/data";

/** Дані профілю й добова норма на огляді. Показується лише всередині ProfileRequired. */
export function OverviewSummary() {
  use(browser("Профіль зберігається в localStorage браузера."));

  const { profile } = useAppState();
  if (!profile) {
    return null;
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <p className="text-section-title font-semibold text-ink">Вітаємо, {profile.displayName}!</p>
        <p className="text-ink-muted">
          Поточна вага: {profile.currentWeightKg} кг. Ціль: {profile.targetWeightKg} кг.
        </p>
      </div>
      <CaloriePlanCard plan={calculateCaloriePlan(profile)} />
    </div>
  );
}
