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
    <section
      data-testid="day-summary"
      aria-labelledby="day-summary-title"
      className="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <h2 id="day-summary-title" className="text-lg font-semibold">Підсумок дня</h2>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col">
          <dt className="text-sm text-zinc-500 dark:text-zinc-400">Спожито</dt>
          <dd data-testid="summary-consumed" className="text-xl font-bold">
            {summary.consumedCalories} ккал
          </dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-sm text-zinc-500 dark:text-zinc-400">Норма</dt>
          <dd data-testid="summary-target" className="text-xl font-bold">
            {summary.targetCalories} ккал
          </dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-sm text-zinc-500 dark:text-zinc-400">Залишок</dt>
          <dd
            data-testid="summary-remaining"
            className={`text-xl font-bold ${overrun ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}`}
          >
            {summary.remainingCalories} ккал
          </dd>
        </div>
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
    </section>
  );
}
