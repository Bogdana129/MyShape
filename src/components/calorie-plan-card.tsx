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
      className="flex flex-col gap-6 p-7"
    >
      <SectionTitle id="calorie-plan-title">Добова норма калорій</SectionTitle>
      <div className="flex flex-col items-center gap-8 sm:flex-row sm:justify-center sm:gap-14">
        {/* Кільце, як «Баланс калорій» у прототипі: норма в центрі. */}
        <div className="flex size-48 shrink-0 flex-col items-center justify-center rounded-full border-14 border-primary-soft text-center">
          <span data-testid="plan-target" className="flex flex-col items-center">
            <span className="text-page-title font-bold text-ink">{plan.targetCalories}</span>{" "}
            <span className="text-sm text-ink-muted">ккал</span>
          </span>
        </div>
        <dl className="grid grid-cols-1 gap-4">
          {rows.map((row) => (
            <Stat key={row.testId} label={row.label} testId={row.testId} size="default">
              {row.value}
            </Stat>
          ))}
        </dl>
      </div>
      <p className="border-t border-border pt-4 text-sm text-ink-muted">
        Розрахунок за формулою Mifflin–St Jeor.
      </p>
    </Card>
  );
}
