import { test, expect, type Page } from "@playwright/test";
import type { FoodEntry, Product } from "../src/types/domain";
import { PROFILE_A, readState, seedState } from "./helpers/app-state";

// Критерії MSH-11 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-11.N — N-й пункт розділу MSH-11.
// Тести працюють через браузер Chromium на сервері npm run dev.

const DATE = "2026-12-10";

/** 150 г контрольного продукту 165 ккал/100 г. */
const CHICKEN_150: FoodEntry = {
  id: "11111111-1111-4111-8111-111111111111",
  date: DATE,
  mealType: "lunch",
  productId: "catalog-chicken-breast",
  productName: "Куряче філе варене",
  grams: 150,
  calories: 248,
  protein: 46.5,
  fat: 5.4,
  carbs: 0,
  createdAt: `${DATE}T12:00:00.000Z`,
};

const APPLE_100: FoodEntry = {
  id: "22222222-2222-4222-8222-222222222222",
  date: DATE,
  mealType: "snack",
  productId: "catalog-apple",
  productName: "Яблуко",
  grams: 100,
  calories: 47,
  protein: 0.4,
  fat: 0.4,
  carbs: 9.8,
  createdAt: `${DATE}T15:00:00.000Z`,
};

async function openDiary(page: Page, entries: FoodEntry[], products: Product[] = []) {
  await seedState(page, { profile: PROFILE_A, products, foodEntries: entries }, "/diary");
  await page.getByLabel("Дата").fill(DATE);
}

function row(page: Page, entryId: string) {
  return page.locator(`[data-entry-id="${entryId}"]`);
}

function consumed(page: Page) {
  return page.getByTestId("summary-consumed");
}

async function storedEntry(page: Page, entryId: string) {
  return (await readState(page))!.foodEntries.find((entry) => entry.id === entryId);
}

test.describe("MSH-11. Зміна та видалення записів щоденника", () => {
  test("MSH-11.1: зміна порції зі 150 г на 100 г дає 165 ккал, підсумок дня зменшується на 83 ккал", async ({ page }) => {
    await openDiary(page, [CHICKEN_150, APPLE_100]);
    await expect(consumed(page)).toHaveText("295 ккал");

    await row(page, CHICKEN_150.id).getByRole("button", { name: "Змінити" }).click();
    await row(page, CHICKEN_150.id).getByLabel("Нова вага, г").fill("100");
    await row(page, CHICKEN_150.id).getByRole("button", { name: "Зберегти зміни" }).click();

    await expect(row(page, CHICKEN_150.id).getByTestId("entry-calories")).toHaveText("165 ккал");
    await expect(row(page, CHICKEN_150.id)).toContainText("100 г · Б 31 · Ж 3.6 · В 0 г");
    await expect(consumed(page)).toHaveText(`${295 - 83} ккал`);

    expect(await storedEntry(page, CHICKEN_150.id)).toMatchObject({
      grams: 100,
      calories: 165,
      protein: 31,
      fat: 3.6,
      carbs: 0,
      mealType: "lunch",
      date: DATE,
    });
  });

  test("MSH-11.1: зміна грамів перераховує знімок із поточного продукту за productId", async ({ page }) => {
    const product: Product = {
      id: "33333333-3333-4333-8333-333333333333",
      name: "Сирники домашні",
      caloriesPer100g: 220,
      proteinPer100g: 14.5,
      fatPer100g: 9,
      carbsPer100g: 21.3,
      source: "custom",
    };
    // Знімок зроблено, коли продукт мав іншу назву й нутрієнти.
    const oldSnapshot: FoodEntry = {
      ...CHICKEN_150,
      id: "44444444-4444-4444-8444-444444444444",
      productId: product.id,
      productName: "Сирники",
      grams: 200,
      calories: 400,
      protein: 20,
      fat: 20,
      carbs: 40,
    };
    await openDiary(page, [oldSnapshot], [product]);

    await row(page, oldSnapshot.id).getByRole("button", { name: "Змінити" }).click();
    await row(page, oldSnapshot.id).getByLabel("Нова вага, г").fill("100");
    await row(page, oldSnapshot.id).getByRole("button", { name: "Зберегти зміни" }).click();

    await expect(row(page, oldSnapshot.id).getByTestId("entry-calories")).toHaveText("220 ккал");
    expect(await storedEntry(page, oldSnapshot.id)).toMatchObject({
      productName: "Сирники домашні",
      grams: 100,
      calories: 220,
      protein: 14.5,
      fat: 9,
      carbs: 21.3,
    });
  });

  test("MSH-11.2: зміна прийому їжі переносить запис у відповідну групу того самого дня", async ({ page }) => {
    await openDiary(page, [CHICKEN_150]);
    await expect(page.getByTestId("meal-lunch").getByTestId("food-entry")).toHaveCount(1);

    await row(page, CHICKEN_150.id).getByRole("button", { name: "Змінити" }).click();
    await row(page, CHICKEN_150.id).getByLabel("Новий прийом їжі").selectOption("dinner");
    await row(page, CHICKEN_150.id).getByRole("button", { name: "Зберегти зміни" }).click();

    await expect(page.getByTestId("meal-lunch").getByTestId("food-entry")).toHaveCount(0);
    await expect(page.getByTestId("meal-dinner").getByTestId("food-entry")).toHaveCount(1);
    await expect(page.getByTestId("meal-dinner").getByTestId("entry-calories")).toHaveText("248 ккал");

    const saved = await storedEntry(page, CHICKEN_150.id);
    expect(saved).toEqual({ ...CHICKEN_150, mealType: "dinner" });
  });

  test("MSH-11.3: видалення прибирає запис зі сторінки, з суми дня і зі сховища після перезавантаження", async ({ page }) => {
    await openDiary(page, [CHICKEN_150, APPLE_100]);
    await expect(consumed(page)).toHaveText("295 ккал");

    await row(page, CHICKEN_150.id).getByRole("button", { name: "Видалити" }).click();

    await expect(row(page, CHICKEN_150.id)).toHaveCount(0);
    await expect(consumed(page)).toHaveText("47 ккал");

    await page.reload();
    await page.getByLabel("Дата").fill(DATE);
    await expect(row(page, CHICKEN_150.id)).toHaveCount(0);
    await expect(row(page, APPLE_100.id)).toHaveCount(1);
    await expect(consumed(page)).toHaveText("47 ккал");
    expect((await readState(page))!.foodEntries.map((entry) => entry.id)).toEqual([APPLE_100.id]);
  });

  test("MSH-11.4: скасування редагування залишає попередній знімок без змін", async ({ page }) => {
    await openDiary(page, [CHICKEN_150]);

    await row(page, CHICKEN_150.id).getByRole("button", { name: "Змінити" }).click();
    await row(page, CHICKEN_150.id).getByLabel("Нова вага, г").fill("50");
    await row(page, CHICKEN_150.id).getByLabel("Новий прийом їжі").selectOption("snack");
    await row(page, CHICKEN_150.id).getByRole("button", { name: "Скасувати" }).click();

    await expect(row(page, CHICKEN_150.id).getByLabel("Нова вага, г")).toHaveCount(0);
    await expect(page.getByTestId("meal-lunch").getByTestId("entry-calories")).toHaveText("248 ккал");
    await expect(consumed(page)).toHaveText("248 ккал");
    expect(await storedEntry(page, CHICKEN_150.id)).toEqual(CHICKEN_150);

    // Недопустима нова вага теж не змінює знімок.
    await row(page, CHICKEN_150.id).getByRole("button", { name: "Змінити" }).click();
    await row(page, CHICKEN_150.id).getByLabel("Нова вага, г").fill("0");
    await row(page, CHICKEN_150.id).getByRole("button", { name: "Зберегти зміни" }).click();
    await expect(row(page, CHICKEN_150.id).getByLabel("Нова вага, г")).toHaveAttribute("aria-invalid", "true");
    expect(await storedEntry(page, CHICKEN_150.id)).toEqual(CHICKEN_150);
  });
});
