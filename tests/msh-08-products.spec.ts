import { test, expect, type Page } from "@playwright/test";
import { CATALOG_PRODUCTS } from "../src/lib/catalog";
import type { Product } from "../src/types/domain";
import { readState, seedState } from "./helpers/app-state";

// Критерії MSH-08 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-08.N — N-й пункт розділу MSH-08.
// Тести працюють через браузер Chromium на сервері npm run dev.

const CUSTOM: Product = {
  id: "3b241101-e2bb-4255-8caf-4136c566a962",
  name: "Курячий бульйон домашній",
  caloriesPer100g: 36,
  proteinPer100g: 4.8,
  fatPer100g: 1.2,
  carbsPer100g: 0.4,
  source: "custom",
};

const LABELS = {
  name: "Назва",
  caloriesPer100g: "Калорії на 100 г, ккал",
  proteinPer100g: "Білки на 100 г, г",
  fatPer100g: "Жири на 100 г, г",
  carbsPer100g: "Вуглеводи на 100 г, г",
} as const;

type FormValues = Record<keyof typeof LABELS, string>;

const VALID: FormValues = {
  name: "Сирники домашні",
  caloriesPer100g: "220",
  proteinPer100g: "14.5",
  fatPer100g: "9",
  carbsPer100g: "21,3",
};

function list(page: Page) {
  return page.getByRole("list", { name: "Список продуктів" });
}

function search(page: Page) {
  return page.getByLabel("Пошук продукту");
}

async function openProducts(page: Page) {
  await page.goto("/products");
  await expect(search(page)).toBeVisible();
}

async function fillProduct(page: Page, values: FormValues) {
  for (const [field, label] of Object.entries(LABELS)) {
    await page.getByLabel(label, { exact: true }).fill(values[field as keyof FormValues]);
  }
}

async function submit(page: Page) {
  await page.getByRole("button", { name: "Додати продукт" }).click();
}

test.describe("MSH-08. Пошук і додавання продуктів", () => {
  test("MSH-08.1: пошук без урахування регістру знаходить продукт за частиною назви", async ({ page }) => {
    await seedState(page, { products: [CUSTOM] }, "/products");

    for (const query of ["кур", "КУР", "  Кур  ", "філе"]) {
      await search(page).fill(query);
      const items = list(page).getByRole("listitem");
      await expect(items.first(), query).toBeVisible();

      const names = await items.getByTestId("product-name").allTextContents();
      const needle = query.trim().toLocaleLowerCase("uk");
      expect(names.length, query).toBeGreaterThan(0);
      for (const name of names) {
        expect(name.toLocaleLowerCase("uk"), query).toContain(needle);
      }
    }

    await search(page).fill("кур");
    await expect(list(page)).toContainText("Куряче філе варене");
    await expect(list(page)).toContainText(CUSTOM.name);
    await expect(list(page)).not.toContainText("Банан");
  });

  test("MSH-08.2: порожній пошук показує каталог і власні продукти", async ({ page }) => {
    await seedState(page, { products: [CUSTOM] }, "/products");

    await search(page).fill("банан");
    await search(page).fill("");
    const items = list(page).getByRole("listitem");
    await expect(items).toHaveCount(CATALOG_PRODUCTS.length + 1);
    await expect(list(page).locator('[data-source="catalog"]')).toHaveCount(CATALOG_PRODUCTS.length);
    await expect(list(page).locator('[data-source="custom"]')).toHaveCount(1);
    await expect(list(page)).toContainText(CUSTOM.name);
  });

  test("MSH-08.3: запит без збігів показує порожній результат і не приховує форму додавання", async ({ page }) => {
    await openProducts(page);

    await search(page).fill("неіснуючийпродукт");
    await expect(page.getByTestId("no-results")).toHaveText("Нічого не знайдено.");
    await expect(list(page)).toHaveCount(0);
    await expect(page.getByRole("form", { name: "Додати власний продукт" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Додати продукт" })).toBeEnabled();
  });

  test("MSH-08.4: власний продукт у межах зберігається з source custom і лишається після перезавантаження", async ({ page }) => {
    await openProducts(page);

    await fillProduct(page, VALID);
    await submit(page);
    await expect(page.locator("main").getByRole("status")).toHaveText("Продукт «Сирники домашні» додано.");
    await expect(list(page).locator('[data-source="custom"]')).toContainText("Сирники домашні");

    const saved = (await readState(page))!.products.find((p) => p.name === "Сирники домашні");
    expect(saved).toMatchObject({
      name: "Сирники домашні",
      caloriesPer100g: 220,
      proteinPer100g: 14.5,
      fatPer100g: 9,
      carbsPer100g: 21.3,
      source: "custom",
    });
    expect(saved!.id).toMatch(/^[0-9a-f-]{36}$/);

    // Межові значення приймаються.
    await fillProduct(page, {
      name: "Я".repeat(80),
      caloriesPer100g: "900",
      proteinPer100g: "100",
      fatPer100g: "0",
      carbsPer100g: "0.1",
    });
    await submit(page);
    await expect(page.locator("main").getByRole("status")).toContainText("додано");

    await page.reload();
    await search(page).fill("сирники");
    await expect(list(page).locator('[data-source="custom"]')).toContainText("Сирники домашні");
    await search(page).fill("");
    await expect(list(page).locator('[data-source="custom"]')).toHaveCount(2);
  });

  test("MSH-08.5: значення поза межами не потрапляють у список", async ({ page }) => {
    await openProducts(page);

    const invalid: { name: string; field: keyof FormValues; value: string }[] = [
      { name: "порожня назва", field: "name", value: "   " },
      { name: "назва з 81 символу", field: "name", value: "Я".repeat(81) },
      { name: "калорії 901", field: "caloriesPer100g", value: "901" },
      { name: "калорії -1", field: "caloriesPer100g", value: "-1" },
      { name: "калорії дробові", field: "caloriesPer100g", value: "100.5" },
      { name: "білки 100.1", field: "proteinPer100g", value: "100.1" },
      { name: "жири 101", field: "fatPer100g", value: "101" },
      { name: "вуглеводи -0.1", field: "carbsPer100g", value: "-0.1" },
      { name: "вуглеводи 1.25", field: "carbsPer100g", value: "1.25" },
      { name: "білки не число", field: "proteinPer100g", value: "багато" },
    ];

    for (const testCase of invalid) {
      await fillProduct(page, { ...VALID, [testCase.field]: testCase.value });
      await submit(page);

      const input = page.getByLabel(LABELS[testCase.field], { exact: true });
      await expect(input, testCase.name).toHaveAttribute("aria-invalid", "true");
      await expect(page.locator(`#product-${testCase.field}-error`), testCase.name).toBeVisible();
      await expect(page.locator("main").getByRole("status"), testCase.name).toHaveText("");
    }

    await search(page).fill("");
    await expect(list(page).locator('[data-source="custom"]')).toHaveCount(0);
    expect(await readState(page)).toBeNull();
  });

  test("MSH-08.6: у каталожного продукту немає дій зміни та видалення", async ({ page }) => {
    await openProducts(page);

    const catalogItems = list(page).locator('[data-source="catalog"]');
    await expect(catalogItems).toHaveCount(CATALOG_PRODUCTS.length);
    await expect(catalogItems.getByRole("button")).toHaveCount(0);
    await expect(catalogItems.getByRole("link")).toHaveCount(0);
    await expect(catalogItems.locator("input, select, textarea")).toHaveCount(0);
    await expect(list(page)).not.toContainText(/Змінити|Редагувати|Видалити/);
  });
});
