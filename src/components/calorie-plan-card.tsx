import { calculateCaloriePlan } from "@/lib/calories";
import { Card } from "@/components/ui/card";
import { SectionTitle } from "@/components/ui/heading";
import { Stat } from "@/components/ui/stat";
import type { CalorieAdjustment, UserProfile } from "@/types/domain";

const ADJUSTMENT_LABELS: Record<CalorieAdjustment, string> = {
  deficit: "дефіцит",
  maintain: "утримання",
  surplus: "профіцит",
};

/** Добова норма, розрахована з профілю. Показується лише за наявності профілю. */
export function CaloriePlanCard({ profile }: { profile: UserProfile }) {
  const plan = calculateCaloriePlan(profile);

  const rows = [
    { label: "Базовий обмін (BMR)", value: `${plan.bmr} ккал`, testId: "plan-bmr" },
    { label: "Добова витрата (TDEE)", value: `${plan.tdee} ккал`, testId: "plan-tdee" },
    { label: "Режим", value: ADJUSTMENT_LABELS[plan.adjustment], testId: "plan-adjustment" },
  ];

  return (
    <Card
      as="section"
      data-testid="calorie-plan"
      aria-labelledby="calorie-plan-title"
      className="flex flex-col gap-3 p-5"
    >
      <SectionTitle id="calorie-plan-title">Добова норма калорій</SectionTitle>
      <p className="text-3xl font-bold text-emerald-700 dark:text-emerald-400">
        <span data-testid="plan-target">{plan.targetCalories} ккал</span>
      </p>
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {rows.map((row) => (
          <Stat key={row.testId} label={row.label} testId={row.testId} size="default">
            {row.value}
          </Stat>
        ))}
      </dl>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Розрахунок за формулою Mifflin–St Jeor.
      </p>
    </Card>
  );
}
