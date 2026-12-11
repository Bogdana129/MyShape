import { test, expect, type Page } from "@playwright/test";
import { CATALOG_PRODUCTS } from "../src/lib/catalog";
import type { MealType, Product } from "../src/types/domain";
import { PROFILE_A, readState, seedState } from "./helpers/app-state";

// Критерії MSH-09 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-09.N — N-й пункт розділу MSH-09.
// Тести працюють через браузер Chromium на сервері npm run dev.

/** Контрольний продукт: 165 ккал, 31 г білка, 3.6 г жиру, 0 г вуглеводів на 100 г. */
const CHICKEN_ID = "catalog-chicken-breast";

const CUSTOM: Product = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  name: "Сирники домашні",
  caloriesPer100g: 220,
  proteinPer100g: 14.5,
  fatPer100g: 9,
  carbsPer100g: 21.3,
  source: "custom",
};

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Сніданок",
  lunch: "Обід",
  dinner: "Вечеря",
  snack: "Перекус",
};

async function openDiary(page: Page) {
  await seedState(page, { profile: PROFILE_A, products: [CUSTOM] }, "/diary");
  await expect(page.getByLabel("Вага порції, г")).toBeVisible();
}

async function addEntry(
  page: Page,
  entry: { date: string; meal: MealType; productId: string; grams: string },
) {
  await page.getByLabel("Дата").fill(entry.date);
  await page.getByLabel("Прийом їжі").selectOption(entry.meal);
  await page.getByLabel("Продукт", { exact: true }).selectOption(entry.productId);
  await page.getByLabel("Вага порції, г").fill(entry.grams);
  await page.getByRole("button", { name: "Додати до щоденника" }).click();
}

function meal(page: Page, type: MealType) {
  return page.getByTestId(`meal-${type}`);
}

test.describe("MSH-09. Запис у щоденнику харчування", () => {
  test("MSH-09.1: можна обрати дату, один із чотирьох прийомів їжі, продукт зі списку та вагу порції", async ({ page }) => {
    await openDiary(page);

    await expect(page.getByLabel("Дата")).toHaveAttribute("type", "date");

    const meals = page.getByLabel("Прийом їжі").locator("option");
    await expect(meals).toHaveText(Object.values(MEAL_LABELS));

    const products = page.getByLabel("Продукт", { exact: true }).locator("option");
    // Підказка + каталог + власний продукт.
    await expect(products).toHaveCount(1 + CATALOG_PRODUCTS.length + 1);
    await expect(page.getByLabel("Продукт", { exact: true })).toContainText(CUSTOM.name);

    await expect(page.getByLabel("Вага порції, г")).toBeEditable();
    for (const type of Object.keys(MEAL_LABELS) as MealType[]) {
      await expect(meal(page, type).getByRole("heading")).toHaveText(MEAL_LABELS[type]);
    }
  });

  test("MSH-09.2: порція 150 г контрольного продукту з'являється в обраному прийомі як 248 ккал", async ({ page }) => {
    await openDiary(page);

    await addEntry(page, { date: "2026-12-10", meal: "lunch", productId: CHICKEN_ID, grams: "150" });
    await expect(page.locator("main").getByRole("status")).toContainText("248 ккал");

    const lunch = meal(page, "lunch");
    await expect(lunch.getByTestId("food-entry")).toHaveCount(1);
    await expect(lunch.getByTestId("food-entry")).toContainText("Куряче філе варене");
    await expect(lunch.getByTestId("entry-calories")).toHaveText("248 ккал");
    await expect(lunch.getByTestId("food-entry")).toContainText("150 г · Б 46.5 · Ж 5.4 · В 0 г");

    for (const other of ["breakfast", "dinner", "snack"] as const) {
      await expect(meal(page, other).getByTestId("food-entry"), other).toHaveCount(0);
    }

    // Після перезавантаження запис у тій самій даті й прийомі їжі.
    await page.reload();
    await page.getByLabel("Дата").fill("2026-12-10");
    await expect(meal(page, "lunch").getByTestId("entry-calories")).toHaveText("248 ккал");
    await expect(meal(page, "breakfast").getByTestId("food-entry")).toHaveCount(0);
  });

  test("MSH-09.3: у збереженому записі є знімок назви, калорій, білків, жирів і вуглеводів", async ({ page }) => {
    await openDiary(page);
    await addEntry(page, { date: "2026-12-10", meal: "lunch", productId: CHICKEN_ID, grams: "150" });
    await expect(page.locator("main").getByRole("status")).toContainText("248 ккал");

    const entries = (await readState(page))!.foodEntries;
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      date: "2026-12-10",
      mealType: "lunch",
      productId: CHICKEN_ID,
      productName: "Куряче філе варене",
      grams: 150,
      calories: 248,
      protein: 46.5,
      fat: 5.4,
      carbs: 0,
    });
    expect(entries[0].id).toMatch(/^[0-9a-f-]{36}$/);
    expect(new Date(entries[0].createdAt).toISOString()).toBe(entries[0].createdAt);

    // Власний продукт теж дає знімок: 120 г × 220 ккал/100 г = 264 ккал.
    await addEntry(page, { date: "2026-12-10", meal: "snack", productId: CUSTOM.id, grams: "120" });
    await expect(meal(page, "snack").getByTestId("entry-calories")).toHaveText("264 ккал");
    const snack = (await readState(page))!.foodEntries.find((e) => e.mealType === "snack");
    expect(snack).toMatchObject({
      productName: CUSTOM.name,
      calories: 264,
      protein: 17.4,
      fat: 10.8,
      carbs: 25.6,
    });
  });

  test("MSH-09.4: запис іншої дати не з'являється у вибраному дні", async ({ page }) => {
    await openDiary(page);

    await addEntry(page, { date: "2026-12-09", meal: "dinner", productId: CHICKEN_ID, grams: "100" });
    await expect(meal(page, "dinner").getByTestId("entry-calories")).toHaveText("165 ккал");

    await page.getByLabel("Дата").fill("2026-12-10");
    await expect(page.getByTestId("food-entry")).toHaveCount(0);

    await page.getByLabel("Дата").fill("2026-12-09");
    await expect(meal(page, "dinner").getByTestId("food-entry")).toHaveCount(1);
  });

  test("MSH-09.5: грамаж 0 і 2001 не зберігається", async ({ page }) => {
    await openDiary(page);

    for (const grams of ["0", "2001", "2000.1", "-5", "150.25", ""]) {
      await addEntry(page, { date: "2026-12-10", meal: "breakfast", productId: CHICKEN_ID, grams });
      const input = page.getByLabel("Вага порції, г");
      await expect(input, grams).toHaveAttribute("aria-invalid", "true");
      await expect(page.locator("#entry-grams-error"), grams).toHaveText(/від 1 до 2000 г/);
      await expect(page.getByTestId("food-entry"), grams).toHaveCount(0);
    }
    expect((await readState(page))!.foodEntries).toEqual([]);

    // Межі 1 і 2000 приймаються.
    for (const grams of ["1", "2000"]) {
      await addEntry(page, { date: "2026-12-10", meal: "breakfast", productId: CHICKEN_ID, grams });
      await expect(page.locator("main").getByRole("status"), grams).toContainText(`${grams} г`);
    }
    await expect(meal(page, "breakfast").getByTestId("food-entry")).toHaveCount(2);
  });

  test("MSH-09.6: без профілю додати запис неможливо, видно запрошення заповнити профіль", async ({ page }) => {
    await seedState(page, { profile: null }, "/diary");

    await expect(page.getByTestId("profile-invitation")).toBeVisible();
    await expect(page.getByLabel("Вага порції, г")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Додати до щоденника" })).toHaveCount(0);
  });
});
