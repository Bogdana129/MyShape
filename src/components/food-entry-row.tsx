"use client";

import { useId, useState, type FormEvent } from "react";
import {
  MEAL_LABELS,
  MEAL_TYPES,
  type FoodEntryChanges,
} from "@/lib/diary";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Select, fieldErrorProps } from "@/components/ui/field";
import type { FoodEntry, MealType } from "@/types/domain";

type EditErrors = Partial<Record<"grams" | "mealType", string>>;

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
              <Button variant="secondary" onClick={startEditing}>
                Змінити
              </Button>
              <Button variant="danger" onClick={onDelete}>
                Видалити
              </Button>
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
            <Input
              id={`${id}-grams`}
              type="text"
              inputMode="decimal"
              value={grams}
              onChange={(event) => setGrams(event.target.value)}
              {...fieldErrorProps(errors.grams, `${id}-grams-error`)}
            />
            <FieldError id={`${id}-grams-error`} message={errors.grams} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-meal`} className="text-sm font-medium">Новий прийом їжі</label>
            <Select
              id={`${id}-meal`}
              value={mealType}
              onChange={(event) => setMealType(event.target.value as MealType | "")}
              {...fieldErrorProps(errors.mealType, `${id}-meal-error`)}
            >
              {MEAL_TYPES.map((type) => (
                <option key={type} value={type}>{MEAL_LABELS[type]}</option>
              ))}
            </Select>
            <FieldError id={`${id}-meal-error`} message={errors.mealType} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="primary-small">
              Зберегти зміни
            </Button>
            <Button variant="secondary" onClick={() => setEditing(false)}>
              Скасувати
            </Button>
          </div>
        </form>
      )}
    </li>
  );
}
