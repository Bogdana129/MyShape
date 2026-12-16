"use client";

import { use, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import {
  MEAL_LABELS,
  MEAL_TYPES,
  addFoodEntry,
  createFoodEntry,
  deleteFoodEntry,
  entriesForDate,
  summarizeDay,
  toLocalDateString,
  updateFoodEntry,
  validateFoodEntryForm,
  type FoodEntryChanges,
  type FoodEntryErrors,
  type FoodEntryField,
} from "@/lib/diary";
import { DaySummary } from "@/components/day-summary";
import { FoodEntryRow } from "@/components/food-entry-row";
import { calculateCaloriePlan } from "@/lib/calories";
import { getAppState, saveAppState } from "@/lib/data";
import type { AppState, MealType } from "@/types/domain";

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base aria-invalid:border-red-600 dark:border-zinc-700 dark:bg-zinc-900";

function errorProps(field: FoodEntryField, errors: FoodEntryErrors) {
  return errors[field]
    ? { "aria-invalid": true, "aria-describedby": `entry-${field}-error` }
    : {};
}

function FieldError({ field, errors }: { field: FoodEntryField; errors: FoodEntryErrors }) {
  if (!errors[field]) {
    return null;
  }
  return (
    <p id={`entry-${field}-error`} className="text-sm text-red-700 dark:text-red-400">
      {errors[field]}
    </p>
  );
}

/** Щоденник обраного дня і форма додавання порції. Показується лише з профілем. */
export function DiaryView() {
  use(browser("Щоденник зберігається в localStorage браузера."));

  const [state, setState] = useState<AppState>(() => getAppState());
  const [date, setDate] = useState(() => toLocalDateString(new Date()));
  const [mealType, setMealType] = useState<MealType | "">("breakfast");
  const [productId, setProductId] = useState("");
  const [grams, setGrams] = useState("");
  const [errors, setErrors] = useState<FoodEntryErrors>({});
  const [added, setAdded] = useState<string | null>(null);

  const dayEntries = entriesForDate(state.foodEntries, date);
  const summary = state.profile
    ? summarizeDay(state.foodEntries, date, calculateCaloriePlan(state.profile).targetCalories)
    : null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = getAppState();
    const result = validateFoodEntryForm(
      { date, mealType, productId, grams },
      current.products,
    );
    if (!result.ok) {
      setErrors(result.errors);
      setAdded(null);
      return;
    }
    const entry = createFoodEntry(result.input);
    const next = addFoodEntry(current, entry);
    saveAppState(next);
    setState(next);
    setGrams("");
    setErrors({});
    setAdded(`${entry.productName}, ${entry.grams} г — ${entry.calories} ккал`);
  }

  function handleUpdate(entryId: string, changes: FoodEntryChanges) {
    const result = updateFoodEntry(getAppState(), entryId, changes);
    if (!result.ok) {
      return result.errors;
    }
    saveAppState(result.state);
    setState(result.state);
    setAdded(null);
    return null;
  }

  function handleDelete(entryId: string) {
    const next = deleteFoodEntry(getAppState(), entryId);
    saveAppState(next);
    setState(next);
    setAdded(null);
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1 sm:max-w-xs">
        <label htmlFor="entry-date" className="font-medium">Дата</label>
        <input
          id="entry-date"
          type="date"
          className={inputClass}
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            setAdded(null);
          }}
          {...errorProps("date", errors)}
        />
        <FieldError field="date" errors={errors} />
      </div>

      {summary && <DaySummary summary={summary} />}

      <section aria-labelledby="add-entry-title" className="flex flex-col gap-3">
        <h2 id="add-entry-title" className="text-lg font-semibold">Додати порцію</h2>
        <form noValidate onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="entry-mealType" className="font-medium">Прийом їжі</label>
            <select
              id="entry-mealType"
              className={inputClass}
              value={mealType}
              onChange={(event) => setMealType(event.target.value as MealType | "")}
              {...errorProps("mealType", errors)}
            >
              {MEAL_TYPES.map((type) => (
                <option key={type} value={type}>{MEAL_LABELS[type]}</option>
              ))}
            </select>
            <FieldError field="mealType" errors={errors} />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="entry-productId" className="font-medium">Продукт</label>
            <select
              id="entry-productId"
              className={inputClass}
              value={productId}
              onChange={(event) => setProductId(event.target.value)}
              {...errorProps("productId", errors)}
            >
              <option value="">Оберіть продукт</option>
              {state.products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} ({product.caloriesPer100g} ккал/100 г)
                </option>
              ))}
            </select>
            <FieldError field="productId" errors={errors} />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="entry-grams" className="font-medium">Вага порції, г</label>
            <input
              id="entry-grams"
              type="text"
              inputMode="decimal"
              className={inputClass}
              value={grams}
              onChange={(event) => {
                setGrams(event.target.value);
                setAdded(null);
              }}
              {...errorProps("grams", errors)}
            />
            <FieldError field="grams" errors={errors} />
          </div>

          <div className="flex items-center gap-4 sm:col-span-3">
            <button
              type="submit"
              className="rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              Додати до щоденника
            </button>
            <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
              {added ? `Додано: ${added}.` : ""}
            </p>
          </div>
        </form>
      </section>

      <div className="flex flex-col gap-4">
        {MEAL_TYPES.map((type) => {
          const meal = dayEntries.filter((entry) => entry.mealType === type);
          return (
            <section
              key={type}
              data-testid={`meal-${type}`}
              aria-labelledby={`meal-${type}-title`}
              className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <h2 id={`meal-${type}-title`} className="font-semibold">{MEAL_LABELS[type]}</h2>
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
            </section>
          );
        })}
      </div>
    </div>
  );
}
