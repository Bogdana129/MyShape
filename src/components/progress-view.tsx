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
} from "@/lib/weight";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldError, Input, fieldErrorProps } from "@/components/ui/field";
import { SectionTitle } from "@/components/ui/heading";
import { StatusMessage } from "@/components/ui/status-message";
import type { AppState } from "@/types/domain";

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
        <SectionTitle id="weight-form-title">Додати зважування</SectionTitle>
        <form noValidate onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
          <div className="flex flex-col gap-1">
            <label htmlFor="weight-date" className="font-medium">Дата зважування</label>
            <Input
              id="weight-date"
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setSaved(false);
              }}
              {...fieldErrorProps(errors.date, "weight-date-error")}
            />
            <FieldError id="weight-date-error" message={errors.date} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="weight-weightKg" className="font-medium">Вага, кг</label>
            <Input
              id="weight-weightKg"
              type="text"
              inputMode="decimal"
              value={weightKg}
              onChange={(event) => {
                setWeightKg(event.target.value);
                setSaved(false);
              }}
              {...fieldErrorProps(errors.weightKg, "weight-weightKg-error")}
            />
            <FieldError id="weight-weightKg-error" message={errors.weightKg} />
          </div>
          <div className="flex flex-col gap-1 sm:pt-7">
            <Button type="submit">
              Зберегти зважування
            </Button>
          </div>
        </form>
        <StatusMessage>{saved ? "Зважування збережено." : ""}</StatusMessage>
        {state.profile && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Поточна вага в профілі:{" "}
            <span data-testid="profile-current-weight">{state.profile.currentWeightKg} кг</span>
          </p>
        )}
      </section>

      <section aria-labelledby="weight-log-title" className="flex flex-col gap-3">
        <SectionTitle id="weight-log-title">Журнал зважувань</SectionTitle>
        {entries.length === 0 ? (
          <p className="text-zinc-600 dark:text-zinc-400">Записів ще немає.</p>
        ) : (
          <Card
            as="ul"
            aria-labelledby="weight-log-title"
            className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800"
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
          </Card>
        )}
      </section>
    </div>
  );
}
