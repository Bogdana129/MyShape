import { calculateCaloriePlan } from "@/lib/calories";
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
    <section
      data-testid="calorie-plan"
      aria-labelledby="calorie-plan-title"
      className="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <h2 id="calorie-plan-title" className="text-lg font-semibold">
        Добова норма калорій
      </h2>
      <p className="text-3xl font-bold text-emerald-700 dark:text-emerald-400">
        <span data-testid="plan-target">{plan.targetCalories} ккал</span>
      </p>
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {rows.map((row) => (
          <div key={row.testId} className="flex flex-col">
            <dt className="text-sm text-zinc-500 dark:text-zinc-400">{row.label}</dt>
            <dd data-testid={row.testId} className="font-medium">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Розрахунок за формулою Mifflin–St Jeor.
      </p>
    </section>
  );
}
