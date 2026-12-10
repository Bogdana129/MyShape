import { test, expect } from "@playwright/test";
import {
  STORAGE_KEY,
  createEmptyState,
  loadState,
  resetState,
  saveState,
} from "../src/lib/storage";
import type { AppState } from "../src/types/domain";

// Критерії MSH-03 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-03.N — N-й пункт розділу MSH-03.
// Тести перевіряють функції напряму, без браузера: сховище замінене
// об'єктом у пам'яті, а «перезавантаження» — новим викликом loadState.

/** Сховище в пам'яті з тим самим інтерфейсом, що й localStorage. */
class MemoryStorage implements Storage {
  private readonly items = new Map<string, string>();

  get length(): number {
    return this.items.size;
  }

  clear(): void {
    this.items.clear();
  }

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }

  setItem(key: string, value: string): void {
    this.items.set(key, String(value));
  }
}

function filledState(): AppState {
  return {
    profile: {
      id: "5f0c6b1e-2a4d-4c8e-9b7a-1d2e3f4a5b6c",
      displayName: "Олена",
      sex: "female",
      ageYears: 30,
      heightCm: 165,
      currentWeightKg: 70,
      targetWeightKg: 65,
      activityLevel: "moderate",
      updatedAt: "2026-12-10T09:00:00.000Z",
    },
    products: [
      {
        id: "8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
        name: "Куряче філе",
        caloriesPer100g: 165,
        proteinPer100g: 31,
        fatPer100g: 3.6,
        carbsPer100g: 0,
        source: "custom",
      },
    ],
    foodEntries: [
      {
        id: "0b9c8d7e-6f5a-4b3c-9d2e-1f0a9b8c7d6e",
        date: "2026-12-10",
        mealType: "lunch",
        productId: "8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
        productName: "Куряче філе",
        grams: 150,
        calories: 248,
        protein: 46.5,
        fat: 5.4,
        carbs: 0,
        createdAt: "2026-12-10T12:30:00.000Z",
      },
    ],
    weightEntries: [
      {
        id: "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
        date: "2026-12-10",
        weightKg: 70,
        createdAt: "2026-12-10T07:00:00.000Z",
      },
    ],
  };
}

test.describe("MSH-03. Локальне сховище", () => {
  test("MSH-03.1: стан записується лише в ключ myshape.v1", () => {
    const storage = new MemoryStorage();

    saveState(filledState(), storage);

    expect(STORAGE_KEY).toBe("myshape.v1");
    expect(storage.length).toBe(1);
    expect(storage.key(0)).toBe("myshape.v1");
  });

  test("MSH-03.2: профіль, продукти, щоденник і журнал ваги читаються після перезавантаження", () => {
    const storage = new MemoryStorage();
    const state = filledState();

    saveState(state, storage);
    const reloaded = loadState(storage);

    expect(reloaded).toEqual(state);
    expect(reloaded.profile?.displayName).toBe("Олена");
    expect(reloaded.products).toHaveLength(1);
    expect(reloaded.foodEntries).toHaveLength(1);
    expect(reloaded.weightEntries).toHaveLength(1);
  });

  test("MSH-03.3: видалення ключа повертає стан без профілю і з порожніми журналами", () => {
    const storage = new MemoryStorage();
    saveState(filledState(), storage);

    storage.removeItem(STORAGE_KEY);
    const state = loadState(storage);

    expect(state.profile).toBeNull();
    expect(state.foodEntries).toEqual([]);
    expect(state.weightEntries).toEqual([]);
    expect(state).toEqual(createEmptyState());
  });

  test("MSH-03.4: не JSON або об'єкт без очікуваних масивів дає безпечний порожній стан", () => {
    const broken = [
      "не json",
      "{",
      "null",
      "42",
      '"рядок"',
      "[]",
      "{}",
      '{"profile":null}',
      '{"profile":null,"products":"x","foodEntries":[],"weightEntries":[]}',
      '{"profile":null,"products":[],"foodEntries":{},"weightEntries":[]}',
      '{"profile":null,"products":[],"foodEntries":[],"weightEntries":null}',
      '{"profile":"Олена","products":[],"foodEntries":[],"weightEntries":[]}',
    ];

    for (const raw of broken) {
      const storage = new MemoryStorage();
      storage.setItem(STORAGE_KEY, raw);

      expect(() => loadState(storage), raw).not.toThrow();
      expect(loadState(storage), raw).toEqual(createEmptyState());
    }
  });

  test("MSH-03.4: недоступне сховище не кидає виняток і дає порожній стан", () => {
    const throwing = new MemoryStorage();
    throwing.getItem = () => {
      throw new Error("SecurityError");
    };

    expect(() => loadState(throwing)).not.toThrow();
    expect(loadState(throwing)).toEqual(createEmptyState());
    expect(loadState(null)).toEqual(createEmptyState());
  });

  test("MSH-03.5: скидання очищає профіль, щоденник і вагу", () => {
    const storage = new MemoryStorage();
    const state = filledState();
    saveState(state, storage);

    const afterReset = resetState(storage);
    const reloaded = loadState(storage);

    for (const result of [afterReset, reloaded]) {
      expect(result.profile).toBeNull();
      expect(result.foodEntries).toEqual([]);
      expect(result.weightEntries).toEqual([]);
      // Погоджене рішення: список продуктів після скидання зберігається.
      expect(result.products).toEqual(state.products);
    }
  });
});
