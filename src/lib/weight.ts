import { roundToOneDecimal } from "@/lib/calories";
import { isValidDateString } from "@/lib/diary";
import { createUuid } from "@/lib/id";
import { parseOneDecimalInRange } from "@/lib/number-input";
import type {
  AppState,
  UserProfile,
  WeightEntry,
  WeightProgress,
} from "@/types/domain";

/** Значення полів форми зважування так, як їх ввів користувач. */
export interface WeightFormValues {
  date: string;
  weightKg: string;
}

export type WeightField = keyof WeightFormValues;

export type WeightErrors = Partial<Record<WeightField, string>>;

export interface WeightInput {
  date: string;
  weightKg: number;
}

export type WeightValidationResult =
  | { ok: true; input: WeightInput }
  | { ok: false; errors: WeightErrors };

export const WEIGHT_ERROR_MESSAGES = {
  date: "Оберіть дату.",
  weightKg: "Вага — від 30 до 300 кг, не більше одного знака після коми.",
} as const satisfies Record<WeightField, string>;

/** Перевіряє форму зважування за межами з docs/DATA_MODEL.md. */
export function validateWeightForm(
  values: WeightFormValues,
): WeightValidationResult {
  const errors: WeightErrors = {};
  if (!isValidDateString(values.date)) {
    errors.date = WEIGHT_ERROR_MESSAGES.date;
  }
  const weightKg = parseOneDecimalInRange(values.weightKg, 30, 300);
  if (weightKg === null) {
    errors.weightKg = WEIGHT_ERROR_MESSAGES.weightKg;
  }
  if (weightKg === null || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, input: { date: values.date, weightKg } };
}

/**
 * Зберігає зважування: одна дата — один запис, повторне збереження дати
 * замінює вагу. Запис за сьогодні або пізнішу дату оновлює
 * profile.currentWeightKg, якщо в журналі немає новішого зважування.
 */
export function saveWeightEntry(
  state: AppState,
  input: WeightInput,
  today: string,
  now: Date = new Date(),
  createId: () => string = createUuid,
): AppState {
  const existing = state.weightEntries.find((entry) => entry.date === input.date);
  const weightEntries: WeightEntry[] = existing
    ? state.weightEntries.map((entry) =>
        entry.date === input.date ? { ...entry, weightKg: input.weightKg } : entry,
      )
    : [
        ...state.weightEntries,
        {
          id: createId(),
          date: input.date,
          weightKg: input.weightKg,
          createdAt: now.toISOString(),
        },
      ];

  const hasNewer = weightEntries.some((entry) => entry.date > input.date);
  const updatesProfile =
    state.profile !== null && input.date >= today && !hasNewer;

  return {
    ...state,
    weightEntries,
    profile:
      updatesProfile && state.profile
        ? {
            ...state.profile,
            currentWeightKg: input.weightKg,
            updatedAt: now.toISOString(),
          }
        : state.profile,
  };
}

/** Журнал від давнішої дати до новішої. */
export function sortWeightEntries(entries: readonly WeightEntry[]): WeightEntry[] {
  return [...entries].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Прогрес до цілі: остання вага — запис із найбільшою датою, різниця до цілі
 * та зміна від найдавнішого запису. Без записів різниці — null, а не 0.
 */
export function calculateWeightProgress(
  profile: UserProfile,
  entries: readonly WeightEntry[],
): WeightProgress {
  const sorted = sortWeightEntries(entries);
  const first = sorted.at(0);
  const latest = sorted.at(-1);

  return {
    targetWeightKg: profile.targetWeightKg,
    latestWeightKg: latest ? latest.weightKg : null,
    remainingKg: latest
      ? roundToOneDecimal(latest.weightKg - profile.targetWeightKg)
      : null,
    changeFromStartKg:
      latest && first ? roundToOneDecimal(latest.weightKg - first.weightKg) : null,
    entries: sorted,
  };
}

/** Різниця ваги зі знаком: «+3 кг», «−2 кг», «0 кг». */
export function formatSignedKg(value: number): string {
  if (value > 0) {
    return `+${value} кг`;
  }
  if (value < 0) {
    return `−${Math.abs(value)} кг`;
  }
  return "0 кг";
}

/** Дата YYYY-MM-DD у вигляді ДД.ММ.РРРР. */
export function formatDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}.${month}.${year}`;
}
