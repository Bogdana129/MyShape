import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { calculatePortion } from "../src/lib/calories";
import { CATALOG_PRODUCTS } from "../src/lib/catalog";
import {
  DEMO_PROFILE,
  MOCK_CUSTOM_PRODUCTS,
  MOCK_PROFILES,
  createDemoState,
  createMockFoodEntries,
  createMockWeightEntries,
  getAppState,
  getCaloriePlan,
  getDailySummary,
  getFoodEntries,
  getWeightProgress,
  loadDemoData,
} from "../src/lib/data";
import { validateProductForm } from "../src/lib/products";
import { profileToFormValues, validateProfileForm } from "../src/lib/profile";
import { STORAGE_KEY, loadState, saveState } from "../src/lib/storage";
import { validateWeightForm } from "../src/lib/weight";
import type { AppState } from "../src/types/domain";
import { PROFILE_B, readState, seedState } from "./helpers/app-state";
import { MemoryStorage } from "./helpers/memory-storage";

// Критерії MSH-16 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-16.N — N-й пункт розділу MSH-16.

const TODAY = "2026-12-16";
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const CYRILLIC = /[А-ЩЬЮЯҐЄІЇа-щьюяґєії]/;

function idsAreUnique(records: readonly { id: string }[]) {
  return new Set(records.map((record) => record.id)).size === records.length;
}

test.describe("MSH-16. Мок-дані та єдиний шар доступу до даних (без браузера)", () => {
  test("MSH-16.1: для кожної збережуваної сутності є 5–7 мок-записів українською", () => {
    const counts = {
      UserProfile: MOCK_PROFILES.length,
      Product: MOCK_CUSTOM_PRODUCTS.length,
      FoodEntry: createMockFoodEntries(TODAY).length,
      WeightEntry: createMockWeightEntries(TODAY).length,
    };
    for (const [entity, count] of Object.entries(counts)) {
      expect(count, entity).toBeGreaterThanOrEqual(5);
      expect(count, entity).toBeLessThanOrEqual(7);
    }

    for (const profile of MOCK_PROFILES) {
      expect(profile.displayName).toMatch(CYRILLIC);
    }
    for (const product of MOCK_CUSTOM_PRODUCTS) {
      expect(product.name).toMatch(CYRILLIC);
    }
  });

  test("MSH-16.2: мок-записи відповідають межам моделі даних", () => {
    for (const profile of MOCK_PROFILES) {
      expect(profile.id, profile.displayName).toMatch(UUID_V4);
      expect(validateProfileForm(profileToFormValues(profile)).ok, profile.displayName).toBe(true);
    }
    expect(idsAreUnique(MOCK_PROFILES)).toBe(true);

    for (const product of MOCK_CUSTOM_PRODUCTS) {
      expect(product.id, product.name).toMatch(UUID_V4);
      expect(product.source).toBe("custom");
      const result = validateProductForm({
        name: product.name,
        caloriesPer100g: String(product.caloriesPer100g),
        proteinPer100g: String(product.proteinPer100g),
        fatPer100g: String(product.fatPer100g),
        carbsPer100g: String(product.carbsPer100g),
        categorySlug: product.categorySlug ?? "",
      });
      expect(result.ok, product.name).toBe(true);
    }
    expect(idsAreUnique([...CATALOG_PRODUCTS, ...MOCK_CUSTOM_PRODUCTS])).toBe(true);

    const weights = createMockWeightEntries(TODAY);
    for (const entry of weights) {
      expect(entry.id).toMatch(UUID_V4);
      expect(validateWeightForm({ date: entry.date, weightKg: String(entry.weightKg) }).ok).toBe(true);
    }
    expect(idsAreUnique(weights)).toBe(true);
    expect(new Set(weights.map((entry) => entry.date)).size).toBe(weights.length);

    const foods = createMockFoodEntries(TODAY);
    for (const entry of foods) {
      expect(entry.id).toMatch(UUID_V4);
      expect(entry.grams).toBeGreaterThanOrEqual(1);
      expect(entry.grams).toBeLessThanOrEqual(2000);
    }
    expect(idsAreUnique(foods)).toBe(true);
  });

  test("MSH-16.3: знімок запису щоденника збігається з розрахунком порції продукту", () => {
    const products = [...CATALOG_PRODUCTS, ...MOCK_CUSTOM_PRODUCTS];
    for (const entry of createMockFoodEntries(TODAY)) {
      const product = products.find((item) => item.id === entry.productId);
      expect(product, entry.productId).toBeDefined();
      expect(entry.productName).toBe(product!.name);
      expect({
        calories: entry.calories,
        protein: entry.protein,
        fat: entry.fat,
        carbs: entry.carbs,
      }).toEqual(calculatePortion(product!, entry.grams));
    }
  });

  test("MSH-16.4: демостан узгоджений: дати від «сьогодні», остання вага — поточна вага профілю", () => {
    const state = createDemoState(TODAY);

    expect(state.profile).toEqual(DEMO_PROFILE);
    expect(state.foodEntries.filter((entry) => entry.date === TODAY)).toHaveLength(6);
    expect(state.foodEntries.every((entry) => entry.date <= TODAY)).toBe(true);
    expect(state.products.length).toBe(CATALOG_PRODUCTS.length + MOCK_CUSTOM_PRODUCTS.length);

    const latest = [...state.weightEntries].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
    expect(latest?.date).toBe(TODAY);
    expect(latest?.weightKg).toBe(DEMO_PROFILE.currentWeightKg);

    // Перехід через межу місяця рахується календарно.
    expect(createMockWeightEntries("2026-03-01")[0].date).toBe("2026-01-18");
  });

  test("MSH-16.5: демо-дані записуються лише в порожнє сховище", () => {
    const empty = new MemoryStorage();
    expect(loadDemoData(empty, TODAY)).toBe(true);
    expect(loadState(empty)).toEqual(createDemoState(TODAY));

    const withUserData = new MemoryStorage();
    const userState: AppState = { ...loadState(withUserData), profile: { ...PROFILE_B } };
    saveState(userState, withUserData);
    const before = withUserData.getItem(STORAGE_KEY);

    expect(loadDemoData(withUserData, TODAY)).toBe(false);
    expect(withUserData.getItem(STORAGE_KEY)).toBe(before);

    // Без ?demo=1 (і поза браузером) читання нічого не записує.
    const untouched = new MemoryStorage();
    getAppState(untouched);
    expect(untouched.getItem(STORAGE_KEY)).toBeNull();
  });

  test("MSH-16.6: обчислювані сутності отримуються з даних, а без профілю — null", () => {
    const storage = new MemoryStorage();
    expect(getCaloriePlan(storage)).toBeNull();
    expect(getDailySummary(TODAY, storage)).toBeNull();
    expect(getWeightProgress(storage)).toBeNull();

    loadDemoData(storage, TODAY);
    expect(getCaloriePlan(storage)?.targetCalories).toBe(1871);

    const todayEntries = getFoodEntries(TODAY, storage);
    const summary = getDailySummary(TODAY, storage);
    expect(summary?.consumedCalories).toBe(
      todayEntries.reduce((total, entry) => total + entry.calories, 0),
    );
    expect(summary?.remainingCalories).toBe(1871 - summary!.consumedCalories);

    const progress = getWeightProgress(storage);
    expect(progress?.latestWeightKg).toBe(70);
    expect(progress?.remainingKg).toBe(5);
    expect(progress?.changeFromStartKg).toBe(-2.4);
  });

  test("MSH-16.7: екрани не звертаються до сховища напряму, лише через lib/data.ts", () => {
    const files = ["src/app", "src/components"].flatMap((dir) =>
      readdirSync(dir, { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".tsx") || file.endsWith(".ts"))
        .map((file) => join(dir, file)),
    );
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const source = readFileSync(file, "utf8");
      // Шукаємо імпорт сховища й виклики, а не згадки в коментарях.
      expect(source, file).not.toMatch(
        /@\/lib\/storage|localStorage\.(getItem|setItem|removeItem|clear)\b|\bloadState\(|\bsaveState\(/,
      );
    }
  });
});

test.describe("MSH-16. Деморежим ?demo=1 у браузері", () => {
  test("MSH-16.8: з порожнім сховищем ?demo=1 показує мок-дані на всіх екранах", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-16T12:00:00"));
    await page.goto("/?demo=1");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Головна");
    await expect(page.locator("main")).toContainText("Вітаємо, Олена!");
    await expect(page.getByTestId("plan-target")).toHaveText("1871 ккал");

    await page.getByRole("navigation", { name: "Розділи" }).getByRole("link", { name: "Щоденник" }).click();
    await expect(page.getByTestId("food-entry")).toHaveCount(6);
    await expect(page.getByTestId("summary-consumed")).toHaveText("925 ккал");

    await page.getByRole("navigation", { name: "Розділи" }).getByRole("link", { name: "Каталог" }).click();
    await page.getByLabel("Пошук продукту").fill("сирники");
    await expect(page.getByTestId("product-name")).toHaveText(["Сирники домашні"]);

    await page.getByRole("navigation", { name: "Розділи" }).getByRole("link", { name: "Прогрес" }).click();
    await expect(page.getByTestId("weight-entry")).toHaveCount(7);
    await expect(page.getByTestId("progress-latest")).toContainText("70");
  });

  test("MSH-16.9: ?demo=1 не змінює наявні дані користувача", async ({ page }) => {
    await seedState(page, { profile: PROFILE_B });
    const before = await readState(page);

    await page.goto("/?demo=1");
    await expect(page.locator("main")).toContainText("Вітаємо, Андрій!");
    await page.goto("/diary?demo=1");
    await expect(page.getByTestId("food-entry")).toHaveCount(0);

    expect(await readState(page)).toEqual(before);
  });

  test("MSH-16.10: без ?demo=1 порожнє сховище лишається порожнім і видно запрошення", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByTestId("profile-invitation")).toBeVisible();
    expect(await readState(page)).toBeNull();
  });
});
