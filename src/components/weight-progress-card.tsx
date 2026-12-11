import { formatSignedKg } from "@/lib/weight";
import type { WeightProgress } from "@/types/domain";

/** Прогрес до цільової ваги. Без зважувань різниці не показуються. */
export function WeightProgressCard({ progress }: { progress: WeightProgress }) {
  const { latestWeightKg, remainingKg, changeFromStartKg } = progress;
  const hasEntries =
    latestWeightKg !== null && remainingKg !== null && changeFromStartKg !== null;

  return (
    <section
      data-testid="weight-progress"
      aria-labelledby="weight-progress-title"
      className="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <h2 id="weight-progress-title" className="text-lg font-semibold">Прогрес до цілі</h2>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col">
          <dt className="text-sm text-zinc-500 dark:text-zinc-400">Цільова вага</dt>
          <dd data-testid="progress-target" className="text-xl font-bold">
            {progress.targetWeightKg} кг
          </dd>
        </div>
        {hasEntries && (
          <>
            <div className="flex flex-col">
              <dt className="text-sm text-zinc-500 dark:text-zinc-400">Остання вага</dt>
              <dd data-testid="progress-latest" className="text-xl font-bold">
                {latestWeightKg} кг
              </dd>
            </div>
            <div className="flex flex-col">
              <dt className="text-sm text-zinc-500 dark:text-zinc-400">Різниця до цілі</dt>
              <dd data-testid="progress-remaining" className="text-xl font-bold">
                {formatSignedKg(remainingKg)}
              </dd>
            </div>
            <div className="flex flex-col">
              <dt className="text-sm text-zinc-500 dark:text-zinc-400">Зміна від першого запису</dt>
              <dd data-testid="progress-change" className="text-xl font-bold">
                {formatSignedKg(changeFromStartKg)}
              </dd>
            </div>
          </>
        )}
      </dl>
      {!hasEntries && (
        <p data-testid="progress-empty" className="text-zinc-600 dark:text-zinc-400">
          Додайте перше зважування, щоб бачити, скільки залишилося до цілі.
        </p>
      )}
    </section>
  );
}
