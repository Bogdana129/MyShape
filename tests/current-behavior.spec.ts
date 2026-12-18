import { test, expect, type Page } from "@playwright/test";
import type { FoodEntry, Product } from "../src/types/domain";
import { PROFILE_A, STORAGE_KEY, readState, seedState } from "./helpers/app-state";

// Регресійні тести, що фіксують ПОТОЧНУ поведінку там, де її не перевіряли
// критерії MSH-XX: рядок ваги на головній, підсумок дня після додавання й
// видалення порції, пошук у каталозі. Код застосунку ці тести не змінюють.
// Профіль А: Олена, 70 кг, ціль 65 кг, норма 1871 ккал.

const TODAY = "2026-12-10";
const OTHER_DAY = "2026-12-09";

function entry(id: string, date: string, calories: number): FoodEntry {
  return {
    id,
    date,
    mealType: "lunch",
    productId: "catalog-chicken-breast",
    productName: "Куряче філе варене",
    grams: 100,
    calories,
    protein: 31,
    fat: 3.6,
    carbs: 0,
    createdAt: `${date}T12:00:00.000Z`,
  };
}

const ONLY_TODAY = entry("aaaaaaaa-0000-4000-8000-000000000001", TODAY, 165);
const ON_OTHER_DAY = entry("aaaaaaaa-0000-4000-8000-000000000002", OTHER_DAY, 248);

function consumed(page: Page) {
  return page.getByTestId("day-summary").getByTestId("summary-consumed");
}

function remaining(page: Page) {
  return page.getByTestId("day-summary").getByTestId("summary-remaining");
}

test.describe("Головна: поточна вага й ціль", () => {
  test("показує поточну вагу й ціль із профілю", async ({ page }) => {
    await seedState(page, { profile: PROFILE_A });
    await page.goto("/");

    await expect(page.locator("main")).toContainText("Поточна вага: 70 кг. Ціль: 65 кг.");
  });

  test("зважування за сьогодні змінює поточну вагу на головній, ціль лишається", async ({ page }) => {
    await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00.000Z`));
    await seedState(page, { profile: PROFILE_A }, "/progress");

    await page.getByLabel("Дата зважування").fill(TODAY);
    await page.getByLabel("Вага, кг").fill("68.5");
    await page.getByRole("button", { name: "Зберегти зважування" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText("Зважування збережено.");

    await page.goto("/");
    await expect(page.locator("main")).toContainText("Поточна вага: 68.5 кг. Ціль: 65 кг.");
  });
});

test.describe("Щоденник: підсумок дня після додавання й видалення", () => {
  test("порція, додана через форму, одразу змінює спожите й залишок", async ({ page }) => {
    await seedState(page, { profile: PROFILE_A }, "/diary");
    await page.getByLabel("Дата").fill(TODAY);
    await expect(consumed(page)).toHaveText("0 ккал");
    await expect(remaining(page)).toHaveText("1871 ккал");

    await page.getByLabel("Прийом їжі").selectOption("lunch");
    await page.getByLabel("Продукт", { exact: true }).selectOption("catalog-chicken-breast");
    await page.getByLabel("Вага порції, г").fill("150");
    await page.getByRole("button", { name: "Додати до щоденника" }).click();

    await expect(consumed(page)).toHaveText("248 ккал");
    await expect(remaining(page)).toHaveText("1623 ккал");
  });

  test("видалення останнього запису дня одразу показує порожній день, інші дні не змінюються", async ({ page }) => {
    await seedState(page, { profile: PROFILE_A, foodEntries: [ONLY_TODAY, ON_OTHER_DAY] }, "/diary");
    await page.getByLabel("Дата").fill(TODAY);
    await expect(consumed(page)).toHaveText("165 ккал");
    await expect(page.getByTestId("diary-empty")).toHaveCount(0);

    // Видалення відбувається одразу, без вікна підтвердження.
    await page.locator(`[data-entry-id="${ONLY_TODAY.id}"]`).getByRole("button", { name: "Видалити" }).click();

    await expect(page.getByTestId("food-entry")).toHaveCount(0);
    await expect(page.getByTestId("diary-empty")).toContainText("За цей день ще немає записів.");
    await expect(consumed(page)).toHaveText("0 ккал");
    await expect(remaining(page)).toHaveText("1871 ккал");

    expect((await readState(page))!.foodEntries).toEqual([ON_OTHER_DAY]);
    await page.getByLabel("Дата").fill(OTHER_DAY);
    await expect(consumed(page)).toHaveText("248 ккал");
  });
});

test.describe("Каталог: пошук", () => {
  const SEARCH = "Пошук продукту";

  function list(page: Page) {
    return page.getByRole("list", { name: "Список продуктів" });
  }

  test("пошук не змінює сховище й не зберігається після перезавантаження", async ({ page }) => {
    await seedState(page, {}, "/products");
    const before = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);

    await page.getByLabel(SEARCH).fill("банан");
    await expect(list(page).getByRole("listitem")).toHaveCount(1);
    expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe(before);

    await page.reload();
    await expect(page.getByLabel(SEARCH)).toHaveValue("");
    await expect(list(page)).toContainText("Куряче філе варене");
  });

  test("власний продукт, доданий під час пошуку, одразу видно в результатах, запит лишається", async ({ page }) => {
    const existing: Product = {
      id: "bbbbbbbb-0000-4000-8000-000000000001",
      name: "Сирний соус",
      caloriesPer100g: 250,
      proteinPer100g: 5,
      fatPer100g: 22,
      carbsPer100g: 6,
      source: "custom",
    };
    await seedState(page, { products: [existing] }, "/products");

    await page.getByLabel(SEARCH).fill("сирн");
    await expect(list(page).getByTestId("product-name")).toHaveText(["Сирний соус"]);

    await page.getByLabel("Назва", { exact: true }).fill("Сирники домашні");
    await page.getByLabel("Калорії на 100 г, ккал").fill("220");
    await page.getByLabel("Білки на 100 г, г").fill("14.5");
    await page.getByLabel("Жири на 100 г, г").fill("9");
    await page.getByLabel("Вуглеводи на 100 г, г").fill("21.3");
    await page.getByRole("button", { name: "Додати продукт" }).click();

    await expect(page.locator("main").getByRole("status")).toHaveText("Продукт «Сирники домашні» додано.");
    await expect(page.getByLabel(SEARCH)).toHaveValue("сирн");
    await expect(list(page).getByTestId("product-name")).toHaveText(["Сирний соус", "Сирники домашні"]);
  });
});
