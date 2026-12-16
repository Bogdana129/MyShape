"use client";

import { use, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import { toLocalDateString } from "@/lib/diary";
import { getAppState, saveAppState } from "@/lib/data";
import { WeightProgressCard } from "@/components/weight-progress-card";
import {
  calculateWeightProgress,
  formatDate,
  saveWeightEntry,
  sortWeightEntries,
  validateWeightForm,
  type WeightErrors,
  type WeightField,
} from "@/lib/weight";
import type { AppState } from "@/types/domain";

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base aria-invalid:border-red-600 dark:border-zinc-700 dark:bg-zinc-900";

function errorProps(field: WeightField, errors: WeightErrors) {
  return errors[field]
    ? { "aria-invalid": true, "aria-describedby": `weight-${field}-error` }
    : {};
}

function FieldError({ field, errors }: { field: WeightField; errors: WeightErrors }) {
  if (!errors[field]) {
    return null;
  }
  return (
    <p id={`weight-${field}-error`} className="text-sm text-red-700 dark:text-red-400">
      {errors[field]}
    </p>
  );
}

/** Журнал зважувань. Показується лише з профілем. */
export function ProgressView() {
  use(browser("Журнал ваги зберігається в localStorage браузера."));

  const [state, setState] = useState<AppState>(() => getAppState());
  const [date, setDate] = useState(() => toLocalDateString(new Date()));
  const [weightKg, setWeightKg] = useState("");
  const [errors, setErrors] = useState<WeightErrors>({});
  const [saved, setSaved] = useState(false);

  const entries = sortWeightEntries(state.weightEntries);
  const progress = state.profile
    ? calculateWeightProgress(state.profile, state.weightEntries)
    : null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateWeightForm({ date, weightKg });
    if (!result.ok) {
      setErrors(result.errors);
      setSaved(false);
      return;
    }
    const next = saveWeightEntry(getAppState(), result.input, toLocalDateString(new Date()));
    saveAppState(next);
    setState(next);
    setWeightKg("");
    setErrors({});
    setSaved(true);
  }

  return (
    <div className="flex flex-col gap-8">
      {progress && <WeightProgressCard progress={progress} />}

      <section aria-labelledby="weight-form-title" className="flex flex-col gap-3">
        <h2 id="weight-form-title" className="text-lg font-semibold">Додати зважування</h2>
        <form noValidate onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
          <div className="flex flex-col gap-1">
            <label htmlFor="weight-date" className="font-medium">Дата зважування</label>
            <input
              id="weight-date"
              type="date"
              className={inputClass}
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setSaved(false);
              }}
              {...errorProps("date", errors)}
            />
            <FieldError field="date" errors={errors} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="weight-weightKg" className="font-medium">Вага, кг</label>
            <input
              id="weight-weightKg"
              type="text"
              inputMode="decimal"
              className={inputClass}
              value={weightKg}
              onChange={(event) => {
                setWeightKg(event.target.value);
                setSaved(false);
              }}
              {...errorProps("weightKg", errors)}
            />
            <FieldError field="weightKg" errors={errors} />
          </div>
          <div className="flex flex-col gap-1 sm:pt-7">
            <button
              type="submit"
              className="rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              Зберегти зважування
            </button>
          </div>
        </form>
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
          {saved ? "Зважування збережено." : ""}
        </p>
        {state.profile && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Поточна вага в профілі:{" "}
            <span data-testid="profile-current-weight">{state.profile.currentWeightKg} кг</span>
          </p>
        )}
      </section>

      <section aria-labelledby="weight-log-title" className="flex flex-col gap-3">
        <h2 id="weight-log-title" className="text-lg font-semibold">Журнал зважувань</h2>
        {entries.length === 0 ? (
          <p className="text-zinc-600 dark:text-zinc-400">Записів ще немає.</p>
        ) : (
          <ul
            aria-labelledby="weight-log-title"
            className="flex flex-col divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900"
          >
            {entries.map((entry) => (
              <li
                key={entry.id}
                data-testid="weight-entry"
                data-date={entry.date}
                className="flex justify-between px-4 py-2"
              >
                <span>{formatDate(entry.date)}</span>
                <span data-testid="weight-value" className="font-medium">{entry.weightKg} кг</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
