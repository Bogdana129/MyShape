import { calculatePortion, roundToOneDecimal } from "@/lib/calories";
import { createUuid } from "@/lib/id";
import { parseOneDecimalInRange } from "@/lib/number-input";
import type {
  AppState,
  DailySummary,
  FoodEntry,
  MealType,
  Product,
} from "@/types/domain";

/** Прийоми їжі в порядку показу. */
export const MEAL_TYPES: readonly MealType[] = [
  "breakfast",
  "lunch",
  "dinner",
  "snack",
];

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Сніданок",
  lunch: "Обід",
  dinner: "Вечеря",
  snack: "Перекус",
};

/** Значення полів форми запису так, як їх ввів користувач. */
export interface FoodEntryFormValues {
  date: string;
  mealType: MealType | "";
  productId: string;
  grams: string;
}

export type FoodEntryField = keyof FoodEntryFormValues;

export type FoodEntryErrors = Partial<Record<FoodEntryField, string>>;

/** Помилки форми зміни запису: лише вага порції й прийом їжі. */
export type FoodEntryEditErrors = Pick<FoodEntryErrors, "grams" | "mealType">;

export interface FoodEntryInput {
  date: string;
  mealType: MealType;
  product: Product;
  grams: number;
}

export type FoodEntryValidationResult =
  | { ok: true; input: FoodEntryInput }
  | { ok: false; errors: FoodEntryErrors };

export const FOOD_ENTRY_ERROR_MESSAGES = {
  date: "Оберіть дату.",
  mealType: "Оберіть прийом їжі.",
  productId: "Оберіть продукт зі списку.",
  grams: "Вага порції — від 1 до 2000 г, не більше одного знака після коми.",
} as const satisfies Record<FoodEntryField, string>;

/** Порядок полів форми запису на екрані: фокус переходить на перше неправильне. */
export const FOOD_ENTRY_FIELDS: readonly FoodEntryField[] = [
  "date",
  "mealType",
  "productId",
  "grams",
];

/** Прийом їжі з поля форми або null, якщо значення не з MEAL_TYPES. */
function parseMealType(value: string): MealType | null {
  return MEAL_TYPES.includes(value as MealType) ? (value as MealType) : null;
}

/** Вага порції з поля форми: від 1 до 2000 г, не більше одного знака після коми; інакше null. */
function parseGrams(value: string): number | null {
  return parseOneDecimalInRange(value, 1, 2000);
}

/** Помилка рівня форми: сховище браузера не прийняло запис. */
export const FOOD_ENTRY_SAVE_ERROR_MESSAGE = "Не вдалося зберегти запис. Спробуйте ще раз.";

/** Локальна дата у форматі YYYY-MM-DD. */
export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Чи є рядок справжньою календарною датою YYYY-MM-DD. */
export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Перевіряє форму запису за межами з docs/DATA_MODEL.md. */
export function validateFoodEntryForm(
  values: FoodEntryFormValues,
  products: readonly Product[],
): FoodEntryValidationResult {
  const errors: FoodEntryErrors = {};

  if (!isValidDateString(values.date)) {
    errors.date = FOOD_ENTRY_ERROR_MESSAGES.date;
  }

  const mealType = parseMealType(values.mealType);
  if (!mealType) {
    errors.mealType = FOOD_ENTRY_ERROR_MESSAGES.mealType;
  }

  const product = products.find((item) => item.id === values.productId) ?? null;
  if (!product) {
    errors.productId = FOOD_ENTRY_ERROR_MESSAGES.productId;
  }

  const grams = parseGrams(values.grams);
  if (grams === null) {
    errors.grams = FOOD_ENTRY_ERROR_MESSAGES.grams;
  }

  if (!mealType || !product || grams === null || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, input: { date: values.date, mealType, product, grams } };
}

/** Новий запис зі знімком назви й нутрієнтів продукту на момент додавання. */
export function createFoodEntry(
  input: FoodEntryInput,
  now: Date = new Date(),
  createId: () => string = createUuid,
): FoodEntry {
  return {
    id: createId(),
    date: input.date,
    mealType: input.mealType,
    productId: input.product.id,
    productName: input.product.name,
    grams: input.grams,
    ...calculatePortion(input.product, input.grams),
    createdAt: now.toISOString(),
  };
}

/** Додає запис до щоденника. Решта стану не змінюється. */
export function addFoodEntry(state: AppState, entry: FoodEntry): AppState {
  return { ...state, foodEntries: [...state.foodEntries, entry] };
}

export interface FoodEntryChanges {
  /** Нова вага порції як введений текст. */
  grams: string;
  mealType: MealType | "";
}

export type FoodEntryUpdateResult =
  | { ok: true; state: AppState }
  | { ok: false; errors: FoodEntryEditErrors };

export const PRODUCT_UNAVAILABLE_MESSAGE =
  "Продукту цього запису більше немає в списку, тож вагу змінити не можна.";

/**
 * Змінює вагу порції та/або прийом їжі запису. Зміна грамів перераховує
 * знімок із поточного продукту за productId; зміна лише прийому їжі знімок не чіпає.
 */
export function updateFoodEntry(
  state: AppState,
  entryId: string,
  changes: FoodEntryChanges,
): FoodEntryUpdateResult {
  const entry = state.foodEntries.find((item) => item.id === entryId);
  if (!entry) {
    return { ok: true, state };
  }

  const errors: FoodEntryEditErrors = {};
  const grams = parseGrams(changes.grams);
  if (grams === null) {
    errors.grams = FOOD_ENTRY_ERROR_MESSAGES.grams;
  }
  const mealType = parseMealType(changes.mealType);
  if (!mealType) {
    errors.mealType = FOOD_ENTRY_ERROR_MESSAGES.mealType;
  }
  if (grams === null || !mealType) {
    return { ok: false, errors };
  }

  let updated: FoodEntry = { ...entry, mealType };
  if (grams !== entry.grams) {
    const product = state.products.find((item) => item.id === entry.productId);
    if (!product) {
      return { ok: false, errors: { grams: PRODUCT_UNAVAILABLE_MESSAGE } };
    }
    updated = {
      ...updated,
      productName: product.name,
      grams,
      ...calculatePortion(product, grams),
    };
  }

  return {
    ok: true,
    state: {
      ...state,
      foodEntries: state.foodEntries.map((item) =>
        item.id === entryId ? updated : item,
      ),
    },
  };
}

/** Видаляє запис щоденника. */
export function deleteFoodEntry(state: AppState, entryId: string): AppState {
  return {
    ...state,
    foodEntries: state.foodEntries.filter((item) => item.id !== entryId),
  };
}

/**
 * Підсумок обраного дня: суми лише з записів цієї дати.
 * Від'ємний залишок означає перевищення норми.
 */
export function summarizeDay(
  entries: readonly FoodEntry[],
  date: string,
  targetCalories: number,
): DailySummary {
  const day = entries.filter((entry) => entry.date === date);
  const sum = (pick: (entry: FoodEntry) => number) =>
    day.reduce((total, entry) => total + pick(entry), 0);

  const consumedCalories = sum((entry) => entry.calories);
  return {
    date,
    consumedCalories,
    protein: roundToOneDecimal(sum((entry) => entry.protein)),
    fat: roundToOneDecimal(sum((entry) => entry.fat)),
    carbs: roundToOneDecimal(sum((entry) => entry.carbs)),
    targetCalories,
    remainingCalories: targetCalories - consumedCalories,
  };
}

/** Записи обраної дати в порядку додавання. */
export function entriesForDate(
  entries: readonly FoodEntry[],
  date: string,
): FoodEntry[] {
  return entries
    .filter((entry) => entry.date === date)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
