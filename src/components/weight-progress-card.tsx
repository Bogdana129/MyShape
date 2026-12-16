import { formatSignedKg } from "@/lib/weight";
import { Card } from "@/components/ui/card";
import { SectionTitle } from "@/components/ui/heading";
import { Stat } from "@/components/ui/stat";
import type { WeightProgress } from "@/types/domain";

/** Прогрес до цільової ваги. Без зважувань різниці не показуються. */
export function WeightProgressCard({ progress }: { progress: WeightProgress }) {
  const { latestWeightKg, remainingKg, changeFromStartKg } = progress;
  const hasEntries =
    latestWeightKg !== null && remainingKg !== null && changeFromStartKg !== null;

  return (
    <Card
      as="section"
      data-testid="weight-progress"
      aria-labelledby="weight-progress-title"
      className="flex flex-col gap-3 p-5"
    >
      <SectionTitle id="weight-progress-title">Прогрес до цілі</SectionTitle>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Stat label="Цільова вага" testId="progress-target">
          {progress.targetWeightKg} кг
        </Stat>
        {hasEntries && (
          <>
            <Stat label="Остання вага" testId="progress-latest">
              {latestWeightKg} кг
            </Stat>
            <Stat label="Різниця до цілі" testId="progress-remaining">
              {formatSignedKg(remainingKg)}
            </Stat>
            <Stat label="Зміна від першого запису" testId="progress-change">
              {formatSignedKg(changeFromStartKg)}
            </Stat>
          </>
        )}
      </dl>
      {!hasEntries && (
        <p data-testid="progress-empty" className="text-zinc-600 dark:text-zinc-400">
          Додайте перше зважування, щоб бачити, скільки залишилося до цілі.
        </p>
      )}
    </Card>
  );
}
