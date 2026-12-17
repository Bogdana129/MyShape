"use client";

import { use, useRef, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import {
  FOOD_ENTRY_FIELDS,
  FOOD_ENTRY_SAVE_ERROR_MESSAGE,
  MEAL_LABELS,
  MEAL_TYPES,
  addFoodEntry,
  createFoodEntry,
  deleteFoodEntry,
  entriesForDate,
  summarizeDay,
  updateFoodEntry,
  validateFoodEntryForm,
  type FoodEntryChanges,
  type FoodEntryErrors,
  type FoodEntryInput,
} from "@/lib/diary";
import { DaySummary } from "@/components/day-summary";
import { FoodEntryRow } from "@/components/food-entry-row";
import { calculateCaloriePlan } from "@/lib/calories";
import { toLocalDateString } from "@/lib/date";
import { getAppState, saveAppState, useAppState } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FieldError, FormError, Input, Select, fieldErrorProps } from "@/components/ui/field";
import { SectionTitle } from "@/components/ui/heading";
import { StatusMessage } from "@/components/ui/status-message";
import type { MealType } from "@/types/domain";

/** Дочекатися, поки браузер відмалює поточний стан (кнопку «Збереження…»). */
function waitForPaint(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

/** Щоденник обраного дня і форма додавання порції. Показується лише з профілем. */
export function DiaryView() {
  use(browser("Щоденник зберігається в localStorage браузера."));

  const state = useAppState();
  const [date, setDate] = useState(() => toLocalDateString(new Date()));
  const [mealType, setMealType] = useState<MealType | "">("breakfast");
  const [productId, setProductId] = useState("");
  const [grams, setGrams] = useState("");
  const [errors, setErrors] = useState<FoodEntryErrors>({});
  const [added, setAdded] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Синхронний прапорець: стан React оновлюється не миттєво, а повторне
  // надсилання (подвійний клік, Enter під час кліку) має бути відхилене одразу.
  const savingRef = useRef(false);

  const dayEntries = entriesForDate(state.foodEntries, date);
  const summary = state.profile
    ? summarizeDay(state.foodEntries, date, calculateCaloriePlan(state.profile).targetCalories)
    : null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) {
      return;
    }
    setAdded(null);
    setSaveError(null);

    const result = validateFoodEntryForm(
      { date, mealType, productId, grams },
      getAppState().products,
    );
    if (!result.ok) {
      // Введені значення лишаються в полях; фокус — на перше неправильне поле.
      setErrors(result.errors);
      const firstInvalid = FOOD_ENTRY_FIELDS.find((field) => result.errors[field]);
      if (firstInvalid) {
        document.getElementById(`entry-${firstInvalid}`)?.focus();
      }
      return;
    }

    setErrors({});
    savingRef.current = true;
    setSaving(true);
    void saveEntry(result.input);
  }

  async function saveEntry(input: FoodEntryInput) {
    try {
      await waitForPaint();
      const entry = createFoodEntry(input);
      const next = addFoodEntry(getAppState(), entry);
      saveAppState(next);
      setGrams("");
      setAdded(`${entry.productName}, ${entry.grams} г — ${entry.calories} ккал`);
    } catch {
      // Значення полів не скидаються, щоб можна було повторити.
      setSaveError(FOOD_ENTRY_SAVE_ERROR_MESSAGE);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function handleUpdate(entryId: string, changes: FoodEntryChanges) {
    const result = updateFoodEntry(getAppState(), entryId, changes);
    if (!result.ok) {
      return result.errors;
    }
    saveAppState(result.state);
    setAdded(null);
    return null;
  }

  function handleDelete(entryId: string) {
    const next = deleteFoodEntry(getAppState(), entryId);
    saveAppState(next);
    setAdded(null);
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1 sm:max-w-xs">
        <label htmlFor="entry-date" className="font-medium">Дата</label>
        <Input
          id="entry-date"
          type="date"
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            setAdded(null);
          }}
          {...fieldErrorProps(errors.date, "entry-date-error")}
        />
        <FieldError id="entry-date-error" message={errors.date} />
      </div>

      {summary && <DaySummary summary={summary} />}

      <section aria-labelledby="add-entry-title" className="flex flex-col gap-3">
        <SectionTitle id="add-entry-title">Додати порцію</SectionTitle>
        <form noValidate onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="entry-mealType" className="font-medium">Прийом їжі</label>
            <Select
              id="entry-mealType"
              value={mealType}
              onChange={(event) => setMealType(event.target.value as MealType | "")}
              {...fieldErrorProps(errors.mealType, "entry-mealType-error")}
            >
              {MEAL_TYPES.map((type) => (
                <option key={type} value={type}>{MEAL_LABELS[type]}</option>
              ))}
            </Select>
            <FieldError id="entry-mealType-error" message={errors.mealType} />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="entry-productId" className="font-medium">Продукт</label>
            <Select
              id="entry-productId"
              value={productId}
              onChange={(event) => setProductId(event.target.value)}
              {...fieldErrorProps(errors.productId, "entry-productId-error")}
            >
              <option value="">Оберіть продукт</option>
              {state.products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} ({product.caloriesPer100g} ккал/100 г)
                </option>
              ))}
            </Select>
            <FieldError id="entry-productId-error" message={errors.productId} />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="entry-grams" className="font-medium">Вага порції, г</label>
            <Input
              id="entry-grams"
              type="text"
              inputMode="decimal"
              value={grams}
              onChange={(event) => {
                setGrams(event.target.value);
                setAdded(null);
              }}
              {...fieldErrorProps(errors.grams, "entry-grams-error")}
            />
            <FieldError id="entry-grams-error" message={errors.grams} />
          </div>

          <div className="flex items-center gap-4 sm:col-span-3">
            <Button type="submit" disabled={saving} aria-busy={saving}>
              {saving ? "Збереження…" : "Додати до щоденника"}
            </Button>
            <StatusMessage>{added ? `Додано: ${added}.` : ""}</StatusMessage>
            <FormError message={saveError} />
          </div>
        </form>
      </section>

      {dayEntries.length === 0 && (
        <EmptyState
          testId="diary-empty"
          action={
            <Button onClick={() => document.getElementById("entry-productId")?.focus()}>
              Додати першу порцію
            </Button>
          }
        >
          За цей день ще немає записів.
        </EmptyState>
      )}

      <div className="flex flex-col gap-4">
        {MEAL_TYPES.map((type) => {
          const meal = dayEntries.filter((entry) => entry.mealType === type);
          return (
            <Card
              as="section"
              key={type}
              data-testid={`meal-${type}`}
              aria-labelledby={`meal-${type}-title`}
              className="flex flex-col gap-2 p-4"
            >
              <SectionTitle id={`meal-${type}-title`} size="small">{MEAL_LABELS[type]}</SectionTitle>
              {meal.length === 0 ? (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">Записів немає.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
                  {meal.map((entry) => (
                    <FoodEntryRow
                      key={entry.id}
                      entry={entry}
                      onSave={(changes) => handleUpdate(entry.id, changes)}
                      onDelete={() => handleDelete(entry.id)}
                    />
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
