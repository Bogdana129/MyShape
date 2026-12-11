"use client";

import { useId, useState, type FormEvent } from "react";
import {
  MEAL_LABELS,
  MEAL_TYPES,
  type FoodEntryChanges,
} from "@/lib/diary";
import type { FoodEntry, MealType } from "@/types/domain";

type EditErrors = Partial<Record<"grams" | "mealType", string>>;

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base aria-invalid:border-red-600 dark:border-zinc-700 dark:bg-zinc-900";

const secondaryButton =
  "rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";

/** Запис щоденника з діями зміни та видалення. */
export function FoodEntryRow({
  entry,
  onSave,
  onDelete,
}: {
  entry: FoodEntry;
  /** Повертає помилки або null, якщо зміни збережено. */
  onSave: (changes: FoodEntryChanges) => EditErrors | null;
  onDelete: () => void;
}) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [grams, setGrams] = useState("");
  const [mealType, setMealType] = useState<MealType | "">(entry.mealType);
  const [errors, setErrors] = useState<EditErrors>({});

  function startEditing() {
    setGrams(String(entry.grams));
    setMealType(entry.mealType);
    setErrors({});
    setEditing(true);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = onSave({ grams, mealType });
    if (result) {
      setErrors(result);
      return;
    }
    setEditing(false);
  }

  return (
    <li
      data-testid="food-entry"
      data-entry-id={entry.id}
      className="flex flex-col gap-2 py-2"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col">
          <span className="font-medium">{entry.productName}</span>
          <span className="text-sm text-zinc-600 dark:text-zinc-400">
            {entry.grams} г · Б {entry.protein} · Ж {entry.fat} · В {entry.carbs} г
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span data-testid="entry-calories" className="font-semibold">
            {entry.calories} ккал
          </span>
          {!editing && (
            <>
              <button type="button" className={secondaryButton} onClick={startEditing}>
                Змінити
              </button>
              <button
                type="button"
                className={`${secondaryButton} text-red-700 dark:text-red-400`}
                onClick={onDelete}
              >
                Видалити
              </button>
            </>
          )}
        </div>
      </div>

      {editing && (
        <form
          noValidate
          onSubmit={handleSubmit}
          aria-label={`Зміна запису: ${entry.productName}`}
          className="grid gap-3 rounded-md bg-zinc-50 p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end dark:bg-zinc-800"
        >
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-grams`} className="text-sm font-medium">Нова вага, г</label>
            <input
              id={`${id}-grams`}
              type="text"
              inputMode="decimal"
              className={inputClass}
              value={grams}
              onChange={(event) => setGrams(event.target.value)}
              {...(errors.grams
                ? { "aria-invalid": true, "aria-describedby": `${id}-grams-error` }
                : {})}
            />
            {errors.grams && (
              <p id={`${id}-grams-error`} className="text-sm text-red-700 dark:text-red-400">
                {errors.grams}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-meal`} className="text-sm font-medium">Новий прийом їжі</label>
            <select
              id={`${id}-meal`}
              className={inputClass}
              value={mealType}
              onChange={(event) => setMealType(event.target.value as MealType | "")}
              {...(errors.mealType
                ? { "aria-invalid": true, "aria-describedby": `${id}-meal-error` }
                : {})}
            >
              {MEAL_TYPES.map((type) => (
                <option key={type} value={type}>{MEAL_LABELS[type]}</option>
              ))}
            </select>
            {errors.mealType && (
              <p id={`${id}-meal-error`} className="text-sm text-red-700 dark:text-red-400">
                {errors.mealType}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Зберегти зміни
            </button>
            <button type="button" className={secondaryButton} onClick={() => setEditing(false)}>
              Скасувати
            </button>
          </div>
        </form>
      )}
    </li>
  );
}
