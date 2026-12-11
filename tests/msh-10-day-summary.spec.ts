import { test, expect, type Page } from "@playwright/test";
import type { FoodEntry, MealType } from "../src/types/domain";
import { PROFILE_A, seedState } from "./helpers/app-state";

// Критерії MSH-10 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-10.N — N-й пункт розділу MSH-10.
// Тести працюють через браузер Chromium на сервері npm run dev.
// Профіль А має норму 1871 ккал.

let counter = 0;

/** Запис щоденника зі знімком (для підготовки стану). */
function entry(
  date: string,
  calories: number,
  macros: { protein: number; fat: number; carbs: number },
  mealType: MealType = "lunch",
): FoodEntry {
  counter += 1;
  return {
    id: `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`,
    date,
    mealType,
    productId: "catalog-chicken-breast",
    productName: "Куряче філе варене",
    grams: 100,
    calories,
    ...macros,
    createdAt: `${date}T0${counter % 10}:00:00.000Z`,
  };
}

async function openDiaryOn(page: Page, entries: FoodEntry[], date: string) {
  await seedState(page, { profile: PROFILE_A, foodEntries: entries }, "/diary");
  await page.getByLabel("Дата").fill(date);
}

function summary(page: Page) {
  return page.getByTestId("day-summary");
}

test.describe("MSH-10. Підсумок споживання за день", () => {
  test("MSH-10.1: сума калорій, білків, жирів і вуглеводів рахується лише з записів вибраної дати", async ({ page }) => {
    await openDiaryOn(
      page,
      [
        entry("2026-12-10", 248, { protein: 46.5, fat: 5.4, carbs: 0 }, "breakfast"),
        entry("2026-12-10", 165, { protein: 31, fat: 3.6, carbs: 0 }, "dinner"),
        entry("2026-12-09", 900, { protein: 10, fat: 50, carbs: 80 }),
        entry("2026-12-11", 400, { protein: 5, fat: 5, carbs: 5 }),
      ],
      "2026-12-10",
    );

    await expect(summary(page).getByTestId("summary-consumed")).toHaveText("413 ккал");
    await expect(summary(page).getByTestId("summary-protein")).toHaveText("77.5 г");
    await expect(summary(page).getByTestId("summary-fat")).toHaveText("9 г");
    await expect(summary(page).getByTestId("summary-carbs")).toHaveText("0 г");
  });

  test("MSH-10.2 і MSH-10.3: записи 100 і 250 ккал дають 350 спожитих, для норми 1871 залишок 1521", async ({ page }) => {
    await openDiaryOn(
      page,
      [
        entry("2026-12-10", 100, { protein: 1, fat: 1, carbs: 1 }),
        entry("2026-12-10", 250, { protein: 2, fat: 2, carbs: 2 }),
      ],
      "2026-12-10",
    );

    await expect(summary(page).getByTestId("summary-consumed")).toHaveText("350 ккал");
    await expect(summary(page).getByTestId("summary-target")).toHaveText("1871 ккал");
    await expect(summary(page).getByTestId("summary-remaining")).toHaveText("1521 ккал");
    await expect(page.getByTestId("summary-overrun")).toHaveCount(0);
  });

  test("MSH-10.4: якщо сума більша за норму, залишок від'ємний і є позначка перевищення", async ({ page }) => {
    await openDiaryOn(
      page,
      [
        entry("2026-12-10", 1500, { protein: 50, fat: 50, carbs: 50 }),
        entry("2026-12-10", 500, { protein: 10, fat: 10, carbs: 10 }),
      ],
      "2026-12-10",
    );

    await expect(summary(page).getByTestId("summary-consumed")).toHaveText("2000 ккал");
    await expect(summary(page).getByTestId("summary-remaining")).toHaveText("-129 ккал");
    await expect(page.getByTestId("summary-overrun")).toHaveText("Перевищення норми на 129 ккал.");
  });

  test("MSH-10.5: перемикання дати змінює суму, день без записів показує 0 спожитих і повну норму як залишок", async ({ page }) => {
    await openDiaryOn(
      page,
      [
        entry("2026-12-10", 100, { protein: 1, fat: 1, carbs: 1 }),
        entry("2026-12-09", 600, { protein: 6, fat: 6, carbs: 6 }),
      ],
      "2026-12-10",
    );
    await expect(summary(page).getByTestId("summary-consumed")).toHaveText("100 ккал");

    await page.getByLabel("Дата").fill("2026-12-09");
    await expect(summary(page).getByTestId("summary-consumed")).toHaveText("600 ккал");
    await expect(summary(page).getByTestId("summary-remaining")).toHaveText("1271 ккал");

    await page.getByLabel("Дата").fill("2026-12-01");
    await expect(summary(page).getByTestId("summary-consumed")).toHaveText("0 ккал");
    await expect(summary(page).getByTestId("summary-remaining")).toHaveText("1871 ккал");
    await expect(page.getByTestId("summary-overrun")).toHaveCount(0);

    // Новий запис одразу оновлює підсумок дня.
    await page.getByLabel("Прийом їжі").selectOption("lunch");
    await page.getByLabel("Продукт", { exact: true }).selectOption("catalog-chicken-breast");
    await page.getByLabel("Вага порції, г").fill("150");
    await page.getByRole("button", { name: "Додати до щоденника" }).click();
    await expect(summary(page).getByTestId("summary-consumed")).toHaveText("248 ккал");
    await expect(summary(page).getByTestId("summary-remaining")).toHaveText("1623 ккал");
  });
});
