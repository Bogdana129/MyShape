import { useSyncExternalStore } from "react";
import { calculateCaloriePlan, calculatePortion } from "@/lib/calories";
import { CATALOG_PRODUCTS, PRODUCT_CATEGORIES, isCatalogId, mergeCatalog } from "@/lib/catalog";
import { toLocalDateString } from "@/lib/date";
import { summarizeDay } from "@/lib/diary";
import {
  STORAGE_KEY,
  createEmptyState,
  loadState,
  parseState,
  readStoredText,
  saveState,
} from "@/lib/storage";
import { calculateWeightProgress } from "@/lib/weight";
import type {
  AppState,
  CaloriePlan,
  DailySummary,
  FoodEntry,
  MealType,
  Product,
  ProductCategory,
  UserProfile,
  WeightEntry,
  WeightProgress,
} from "@/types/domain";

/*
 * Єдиний шар доступу до даних для екранів (MSH-16).
 *
 * - Екрани читають і зберігають стан лише через функції цього модуля; сховище
 *   (`@/lib/storage`, ключ myshape.v1) напряму не використовують.
 * - Мок-записи — демонстраційні дані українською. Вони потрапляють у сховище лише
 *   в деморежимі: адреса з `?demo=1` і порожнє сховище. Дані користувача
 *   ніколи не затираються.
 * - CaloriePlan, DailySummary і WeightProgress не мають мок-записів і не
 *   зберігаються: функції нижче обчислюють їх із поточного стану.
 * - Клієнтські компоненти читають стан хуком `useAppState()`, а не копіюють його
 *   у власний `useState`: з `cacheComponents` Next.js ховає сторінку під час
 *   переходу разом зі станом React, і така копія застаріла б. `saveAppState`
 *   повідомляє всі відкриті екрани, тож кожен бачить актуальні дані.
 */

/* ------------------------------------------------------------------ */
/* Мок-записи                                                          */
/* ------------------------------------------------------------------ */

/**
 * Демонстраційні профілі. Перший — профіль деморежиму; перші два — контрольні
 * профілі А і Б з docs/ACCEPTANCE_CRITERIA.md.
 */
const PROFILES: UserProfile[] = [
  {
    id: "0f8fad5b-d9cb-469f-a165-70867728950e",
    displayName: "Олена",
    sex: "female",
    ageYears: 30,
    heightCm: 165,
    currentWeightKg: 70,
    targetWeightKg: 65,
    activityLevel: "moderate",
    updatedAt: "2026-12-10T09:00:00.000Z",
  },
  {
    id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    displayName: "Андрій",
    sex: "male",
    ageYears: 25,
    heightCm: 180,
    currentWeightKg: 80,
    targetWeightKg: 80,
    activityLevel: "moderate",
    updatedAt: "2026-12-10T09:00:00.000Z",
  },
  {
    id: "3b2f6c1e-8d4a-4f7b-a1c2-9e5d7f3a6b14",
    displayName: "Ірина",
    sex: "female",
    ageYears: 42,
    heightCm: 170,
    currentWeightKg: 82.5,
    targetWeightKg: 74,
    activityLevel: "light",
    updatedAt: "2026-12-11T18:20:00.000Z",
  },
  {
    id: "a6d1e2f3-4b5c-4d7e-8f90-1a2b3c4d5e6f",
    displayName: "Максим",
    sex: "male",
    ageYears: 35,
    heightCm: 176,
    currentWeightKg: 92,
    targetWeightKg: 84,
    activityLevel: "active",
    updatedAt: "2026-12-12T07:45:00.000Z",
  },
  {
    id: "c4e8a2b6-1d3f-4a5c-9e7b-2f6d8a0c3e51",
    displayName: "Софія",
    sex: "female",
    ageYears: 23,
    heightCm: 163,
    currentWeightKg: 51.5,
    targetWeightKg: 55,
    activityLevel: "sedentary",
    updatedAt: "2026-12-13T21:10:00.000Z",
  },
];

export const MOCK_PROFILES: readonly Readonly<UserProfile>[] = Object.freeze(
  PROFILES.map((profile) => Object.freeze(profile)),
);

/** Профіль, який отримує деморежим. */
export const DEMO_PROFILE: Readonly<UserProfile> = MOCK_PROFILES[0];

/**
 * Власні продукти користувача; каталог береться з `@/lib/catalog` і тут не дублюється.
 * «Узвар без цукру» свідомо без категорії: так видно фільтр «Без категорії».
 */
export const MOCK_CUSTOM_PRODUCTS: readonly Readonly<Product>[] = Object.freeze([
  { id: "8e1c4a7b-2f3d-4e5a-9b6c-0d1e2f3a4b01", name: "Сирники домашні", caloriesPer100g: 220, proteinPer100g: 15.4, fatPer100g: 9.8, carbsPer100g: 17.6, categorySlug: "dishes" },
  { id: "8e1c4a7b-2f3d-4e5a-9b6c-0d1e2f3a4b02", name: "Вареники з картоплею", caloriesPer100g: 148, proteinPer100g: 4.2, fatPer100g: 3.4, carbsPer100g: 25.1, categorySlug: "dishes" },
  { id: "8e1c4a7b-2f3d-4e5a-9b6c-0d1e2f3a4b03", name: "Салат з буряком і часником", caloriesPer100g: 96, proteinPer100g: 1.6, fatPer100g: 6.9, carbsPer100g: 7.2, categorySlug: "vegetables" },
  { id: "8e1c4a7b-2f3d-4e5a-9b6c-0d1e2f3a4b04", name: "Голубці з м'ясом і рисом", caloriesPer100g: 132, proteinPer100g: 7.6, fatPer100g: 7.1, carbsPer100g: 9.4, categorySlug: "dishes" },
  { id: "8e1c4a7b-2f3d-4e5a-9b6c-0d1e2f3a4b05", name: "Котлета куряча на пару", caloriesPer100g: 168, proteinPer100g: 19.5, fatPer100g: 8.3, carbsPer100g: 3.9, categorySlug: "meat-fish-eggs" },
  { id: "8e1c4a7b-2f3d-4e5a-9b6c-0d1e2f3a4b06", name: "Узвар без цукру", caloriesPer100g: 24, proteinPer100g: 0.3, fatPer100g: 0, carbsPer100g: 5.8 },
].map((product) => Object.freeze<Product>({ ...product, source: "custom" })));

interface FoodEntryTemplate {
  id: string;
  daysAgo: number;
  time: string;
  mealType: MealType;
  productId: string;
  grams: number;
}

/** Порції щоденника: шість за сьогодні й одна за вчора. Дати рахуються від «сьогодні». */
const FOOD_ENTRY_TEMPLATES: readonly FoodEntryTemplate[] = [
  { id: "5e1f0d00-0000-4000-8000-000000000001", daysAgo: 1, time: "19:30", mealType: "dinner", productId: "8e1c4a7b-2f3d-4e5a-9b6c-0d1e2f3a4b01", grams: 150 },
  { id: "5e1f0d00-0000-4000-8000-000000000002", daysAgo: 0, time: "08:10", mealType: "breakfast", productId: "catalog-oat-flakes", grams: 60 },
  { id: "5e1f0d00-0000-4000-8000-000000000003", daysAgo: 0, time: "08:11", mealType: "breakfast", productId: "catalog-milk-2-5", grams: 200 },
  { id: "5e1f0d00-0000-4000-8000-000000000004", daysAgo: 0, time: "13:05", mealType: "lunch", productId: "catalog-borscht", grams: 300 },
  { id: "5e1f0d00-0000-4000-8000-000000000005", daysAgo: 0, time: "13:06", mealType: "lunch", productId: "8e1c4a7b-2f3d-4e5a-9b6c-0d1e2f3a4b05", grams: 120 },
  { id: "5e1f0d00-0000-4000-8000-000000000006", daysAgo: 0, time: "16:30", mealType: "snack", productId: "catalog-apple", grams: 150 },
  { id: "5e1f0d00-0000-4000-8000-000000000007", daysAgo: 0, time: "19:20", mealType: "dinner", productId: "catalog-buckwheat-boiled", grams: 180 },
];

/** Щотижневі зважування за шість тижнів; остання вага збігається з профілем деморежиму. */
const WEIGHT_ENTRY_TEMPLATES: readonly { id: string; daysAgo: number; weightKg: number }[] = [
  { id: "3e170000-0000-4000-8000-000000000001", daysAgo: 42, weightKg: 72.4 },
  { id: "3e170000-0000-4000-8000-000000000002", daysAgo: 35, weightKg: 72.1 },
  { id: "3e170000-0000-4000-8000-000000000003", daysAgo: 28, weightKg: 71.6 },
  { id: "3e170000-0000-4000-8000-000000000004", daysAgo: 21, weightKg: 71.2 },
  { id: "3e170000-0000-4000-8000-000000000005", daysAgo: 14, weightKg: 70.9 },
  { id: "3e170000-0000-4000-8000-000000000006", daysAgo: 7, weightKg: 70.4 },
  { id: "3e170000-0000-4000-8000-000000000007", daysAgo: 0, weightKg: 70 },
];

/** Дата `YYYY-MM-DD`, на `days` днів раніша за `date` (календарно, без впливу часових поясів). */
function daysBefore(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10);
}

/**
 * Мок-записи щоденника відносно дати `today` (`YYYY-MM-DD`). Назва й нутрієнти —
 * знімок продукту, розрахований так само, як під час звичайного додавання.
 */
export function createMockFoodEntries(today: string): FoodEntry[] {
  const products = [...CATALOG_PRODUCTS, ...MOCK_CUSTOM_PRODUCTS];
  return FOOD_ENTRY_TEMPLATES.map((template) => {
    const product = products.find((item) => item.id === template.productId);
    if (!product) {
      throw new Error(`Мок-продукт ${template.productId} не знайдено`);
    }
    const date = daysBefore(today, template.daysAgo);
    return {
      id: template.id,
      date,
      mealType: template.mealType,
      productId: product.id,
      productName: product.name,
      grams: template.grams,
      ...calculatePortion(product, template.grams),
      createdAt: `${date}T${template.time}:00.000Z`,
    };
  });
}

/** Мок-журнал зважувань відносно дати `today` (`YYYY-MM-DD`). */
export function createMockWeightEntries(today: string): WeightEntry[] {
  return WEIGHT_ENTRY_TEMPLATES.map((template) => {
    const date = daysBefore(today, template.daysAgo);
    return {
      id: template.id,
      date,
      weightKg: template.weightKg,
      createdAt: `${date}T07:00:00.000Z`,
    };
  });
}

/** Повний стан деморежиму: профіль, каталог із власними продуктами, щоденник і журнал ваги. */
export function createDemoState(today: string = toLocalDateString(new Date())): AppState {
  return {
    profile: { ...DEMO_PROFILE },
    products: mergeCatalog(MOCK_CUSTOM_PRODUCTS.map((product) => ({ ...product }))),
    foodEntries: createMockFoodEntries(today),
    weightEntries: createMockWeightEntries(today),
  };
}

/* ------------------------------------------------------------------ */
/* Деморежим                                                           */
/* ------------------------------------------------------------------ */

/** Параметр адреси, що вмикає деморежим: `?demo=1`. */
export const DEMO_QUERY_PARAM = "demo";

/** Чи немає в стані даних користувача: профілю, записів і власних продуктів. */
export function isUserDataEmpty(state: AppState): boolean {
  return (
    state.profile === null &&
    state.foodEntries.length === 0 &&
    state.weightEntries.length === 0 &&
    state.products.every((product) => isCatalogId(product.id))
  );
}

/**
 * Записує демо-дані, лише якщо в сховищі немає даних користувача.
 * Повертає true, якщо дані записано, і false, якщо наявний стан не чіпали.
 */
export function loadDemoData(
  storage?: Storage | null,
  today: string = toLocalDateString(new Date()),
): boolean {
  if (!isUserDataEmpty(loadState(storage))) {
    return false;
  }
  saveState(createDemoState(today), storage);
  return true;
}

/** Чи відкрито сторінку з `?demo=1`. Поза браузером — ні. */
function isDemoRequested(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return new URLSearchParams(window.location.search).get(DEMO_QUERY_PARAM) === "1";
}

/* ------------------------------------------------------------------ */
/* Імітація станів екрана (лише в режимі розробки)                     */
/* ------------------------------------------------------------------ */

/** Параметр адреси, що вмикає імітацію стану: `?simulate=slow|error|empty`. */
export const SIMULATE_QUERY_PARAM = "simulate";

export type Simulation = "slow" | "error" | "empty";

const SIMULATIONS: readonly Simulation[] = ["slow", "error", "empty"];

/** Затримка імітації `?simulate=slow`, мс. */
const SIMULATED_DELAY_MS = 2000;

/**
 * Імітація, задана в адресі. Працює лише в браузері й лише при
 * NODE_ENV === "development"; в інших випадках — null.
 */
export function getSimulation(): Simulation | null {
  if (process.env.NODE_ENV !== "development" || typeof window === "undefined") {
    return null;
  }
  const value = new URLSearchParams(window.location.search).get(SIMULATE_QUERY_PARAM);
  return SIMULATIONS.find((simulation) => simulation === value) ?? null;
}

let screenLoad: { simulation: Simulation | null; promise: Promise<void> } | null = null;

/**
 * Завантаження даних екрана (головна, щоденник) для `use()`: та сама обіцянка, доки
 * імітація не змінилася. `?simulate=slow` — затримка 2 с, `?simulate=error` —
 * помилка; інакше обіцянка виконується одразу. Після помилки наступний виклик
 * починає нову спробу (кнопка «Спробувати ще раз»).
 */
export function loadScreenData(): Promise<void> {
  const simulation = getSimulation();
  if (screenLoad?.simulation === simulation) {
    return screenLoad.promise;
  }
  const promise = new Promise<void>((resolve, reject) => {
    if (simulation === "slow") {
      setTimeout(resolve, SIMULATED_DELAY_MS);
    } else if (simulation === "error") {
      reject(new Error("Не вдалося завантажити дані."));
    } else {
      resolve();
    }
  });
  const load = { simulation, promise };
  screenLoad = load;
  promise.catch(() => {
    if (screenLoad === load) {
      screenLoad = null;
    }
  });
  return promise;
}

/* ------------------------------------------------------------------ */
/* Отримання й збереження даних екранами                               */
/* ------------------------------------------------------------------ */

/**
 * Поточний стан застосунку. На сторінці з `?demo=1` спершу заповнює порожнє
 * сховище демо-даними; наявні дані користувача лишаються як є.
 */
export function getAppState(storage?: Storage | null): AppState {
  if (isDemoRequested()) {
    loadDemoData(storage);
  }
  return loadState(storage);
}

/** Подія вікна, якою saveAppState повідомляє екрани про новий стан. */
const STATE_CHANGE_EVENT = "myshape:state-change";

/**
 * Зберігає весь стан застосунку й повідомляє екрани, що читають його через
 * useAppState. Якщо сховище не прийняло запис, кидає виняток і нікого не повідомляє.
 */
export function saveAppState(state: AppState, storage?: Storage | null): void {
  saveState(state, storage);
  if (storage === undefined && typeof window !== "undefined") {
    window.dispatchEvent(new Event(STATE_CHANGE_EVENT));
  }
}

/** Підписка на зміни стану: збереження на цій вкладці й в інших вкладках. */
function subscribeAppState(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      onChange();
    }
  };
  window.addEventListener(STATE_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(STATE_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

let snapshot: { key: string; state: AppState } | null = null;

/**
 * Поточний стан для useSyncExternalStore: той самий об'єкт, доки збережений
 * текст не змінився. На сторінці з `?demo=1` спершу заповнює порожнє сховище.
 */
function getAppStateSnapshot(): AppState {
  const demo = isDemoRequested();
  const snapshotKey = () => {
    const raw = readStoredText();
    return { raw, key: `${demo ? "demo" : "user"}|${raw === null ? "null" : `text:${raw}`}` };
  };
  let { raw, key } = snapshotKey();
  if (snapshot?.key === key) {
    return snapshot.state;
  }
  if (demo && loadDemoData()) {
    ({ raw, key } = snapshotKey());
  }
  snapshot = { key, state: parseState(raw) };
  return snapshot.state;
}

const SERVER_SNAPSHOT: AppState = createEmptyState();

/** Порожній стан для `?simulate=empty`; сховище при цьому не змінюється. */
const SIMULATED_EMPTY_SNAPSHOT: AppState = createEmptyState();

/**
 * Актуальний стан застосунку для клієнтських компонентів. Оновлюється після
 * кожного saveAppState (і збереження в іншій вкладці), зокрема на сторінках,
 * які Next.js приховав під час переходу і показав знову. З `?simulate=empty`
 * (лише в режимі розробки) показує порожній стан; getAppState і saveAppState
 * працюють зі справжніми даними.
 */
export function useAppState(): AppState {
  return useSyncExternalStore(
    subscribeAppState,
    () => (getSimulation() === "empty" ? SIMULATED_EMPTY_SNAPSHOT : getAppStateSnapshot()),
    () => SERVER_SNAPSHOT,
  );
}

/** Збережений профіль або null. */
export function getProfile(storage?: Storage | null): UserProfile | null {
  return getAppState(storage).profile;
}

/** Каталог і власні продукти. */
export function getProducts(storage?: Storage | null): Product[] {
  return getAppState(storage).products;
}

/** Довідник категорій продуктів у порядку sortOrder. */
export function getCategories(): readonly Readonly<ProductCategory>[] {
  return PRODUCT_CATEGORIES;
}

/** Записи щоденника; з `date` — лише записи цієї дати. */
export function getFoodEntries(date?: string, storage?: Storage | null): FoodEntry[] {
  const entries = getAppState(storage).foodEntries;
  return date === undefined ? entries : entries.filter((entry) => entry.date === date);
}

/** Журнал зважувань. */
export function getWeightEntries(storage?: Storage | null): WeightEntry[] {
  return getAppState(storage).weightEntries;
}

/** Добова норма з профілю; без профілю — null. */
export function getCaloriePlan(storage?: Storage | null): CaloriePlan | null {
  const profile = getProfile(storage);
  return profile ? calculateCaloriePlan(profile) : null;
}

/** Підсумок дня `date` зі стану (наприклад, з useAppState); без профілю — null. */
export function selectDailySummary(state: AppState, date: string): DailySummary | null {
  return state.profile
    ? summarizeDay(state.foodEntries, date, calculateCaloriePlan(state.profile).targetCalories)
    : null;
}

/** Прогрес до цільової ваги зі стану (наприклад, з useAppState); без профілю — null. */
export function selectWeightProgress(state: AppState): WeightProgress | null {
  return state.profile ? calculateWeightProgress(state.profile, state.weightEntries) : null;
}

/** Підсумок дня `date`; без профілю — null. */
export function getDailySummary(date: string, storage?: Storage | null): DailySummary | null {
  return selectDailySummary(getAppState(storage), date);
}

/** Прогрес до цільової ваги; без профілю — null. */
export function getWeightProgress(storage?: Storage | null): WeightProgress | null {
  return selectWeightProgress(getAppState(storage));
}
