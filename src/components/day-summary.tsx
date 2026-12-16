import { Card } from "@/components/ui/card";
import { SectionTitle } from "@/components/ui/heading";
import { Stat } from "@/components/ui/stat";
import type { DailySummary } from "@/types/domain";

/** Спожите за обраний день проти добової норми. */
export function DaySummary({ summary }: { summary: DailySummary }) {
  const overrun = summary.remainingCalories < 0;

  const macros = [
    { label: "Білки", value: summary.protein, testId: "summary-protein" },
    { label: "Жири", value: summary.fat, testId: "summary-fat" },
    { label: "Вуглеводи", value: summary.carbs, testId: "summary-carbs" },
  ];

  return (
    <Card
      as="section"
      data-testid="day-summary"
      aria-labelledby="day-summary-title"
      className="flex flex-col gap-3 p-5"
    >
      <SectionTitle id="day-summary-title">Підсумок дня</SectionTitle>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Спожито" testId="summary-consumed">
          {summary.consumedCalories} ккал
        </Stat>
        <Stat label="Норма" testId="summary-target">
          {summary.targetCalories} ккал
        </Stat>
        <Stat
          label="Залишок"
          testId="summary-remaining"
          valueClassName={overrun ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}
        >
          {summary.remainingCalories} ккал
        </Stat>
      </dl>
      {overrun && (
        <p
          data-testid="summary-overrun"
          role="alert"
          className="rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-800 dark:bg-red-950 dark:text-red-200"
        >
          Перевищення норми на {-summary.remainingCalories} ккал.
        </p>
      )}
      <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        {macros.map((macro) => (
          <div key={macro.testId} className="flex gap-1">
            <dt className="text-zinc-500 dark:text-zinc-400">{macro.label}:</dt>
            <dd data-testid={macro.testId} className="font-medium">{macro.value} г</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
