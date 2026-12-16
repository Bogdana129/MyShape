import { readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { CATALOG_PRODUCTS, PRODUCT_CATEGORIES, findCategory } from "../src/lib/catalog";
import { MOCK_CUSTOM_PRODUCTS, getCategories } from "../src/lib/data";
import {
  ALL_CATEGORIES,
  EMPTY_PRODUCT_FILTERS,
  EMPTY_PRODUCT_FORM,
  WITHOUT_CATEGORY,
  filterProducts,
  productListState,
  validateProductForm,
} from "../src/lib/products";
import type { Product } from "../src/types/domain";
import { PROFILE_A, readState, seedState } from "./helpers/app-state";

// Критерії MSH-18 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-18.N — N-й пункт розділу MSH-18.

const PRODUCTS: Product[] = [...CATALOG_PRODUCTS, ...MOCK_CUSTOM_PRODUCTS];

function names(products: readonly Product[]): string[] {
  return products.map((product) => product.name);
}

const UNKNOWN_CATEGORY: Product = {
  id: "9d1f2c3b-4a5e-4f60-8b7c-1d2e3f4a5b6c",
  name: "Хумус",
  caloriesPer100g: 166,
  proteinPer100g: 7.9,
  fatPer100g: 9.6,
  carbsPer100g: 14.3,
  source: "custom",
  categorySlug: "legumes",
};

test.describe("MSH-18. Пошук і фільтрація каталогу (функції)", () => {
  test("MSH-18.1: довідник має 7 категорій, кожен каталожний продукт належить одній із них", () => {
    expect(PRODUCT_CATEGORIES).toHaveLength(7);
    expect(getCategories()).toBe(PRODUCT_CATEGORIES);
    expect(new Set(PRODUCT_CATEGORIES.map((c) => c.slug)).size).toBe(7);
    expect(new Set(PRODUCT_CATEGORIES.map((c) => c.name)).size).toBe(7);
    const orders = PRODUCT_CATEGORIES.map((c) => c.sortOrder);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    for (const category of PRODUCT_CATEGORIES) {
      expect(category.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(category.name.length).toBeGreaterThanOrEqual(1);
      expect(category.name.length).toBeLessThanOrEqual(50);
      expect(category.name).toMatch(/[А-Яа-яІіЇїЄєҐґ]/);
    }
    for (const product of CATALOG_PRODUCTS) {
      expect(findCategory(product.categorySlug), product.name).toBeDefined();
    }
  });

  test("MSH-18.2: фільтр за категорією лишає лише продукти цієї категорії", () => {
    expect(names(filterProducts(PRODUCTS, { query: "", categorySlug: "fruits" }))).toEqual([
      "Яблуко",
      "Банан",
    ]);
    expect(filterProducts(PRODUCTS, EMPTY_PRODUCT_FILTERS)).toEqual(PRODUCTS);
    for (const category of PRODUCT_CATEGORIES) {
      const found = filterProducts(PRODUCTS, { query: "", categorySlug: category.slug });
      expect(found.length, category.name).toBeGreaterThan(0);
      expect(found.every((p) => p.categorySlug === category.slug)).toBe(true);
    }
  });

  test("MSH-18.3: пошук і категорія діють разом, пошук без урахування регістру", () => {
    expect(
      names(filterProducts(PRODUCTS, { query: "КУР", categorySlug: "meat-fish-eggs" })),
    ).toEqual(["Куряче філе варене", "Яйце куряче", "Котлета куряча на пару"]);
    expect(filterProducts(PRODUCTS, { query: "кур", categorySlug: "vegetables" })).toEqual([]);
    expect(names(filterProducts(PRODUCTS, { query: "сир", categorySlug: ALL_CATEGORIES }))).toEqual([
      "Сир кисломолочний 5%",
      "Сирники домашні",
    ]);
  });

  test("MSH-18.4: «Без категорії» — продукти без категорії або з невідомою", () => {
    const products = [...PRODUCTS, UNKNOWN_CATEGORY];
    expect(names(filterProducts(products, { query: "", categorySlug: WITHOUT_CATEGORY }))).toEqual([
      "Узвар без цукру",
      "Хумус",
    ]);
  });

  test("MSH-18.5 і MSH-18.6: стани списку «порожній», «нічого не знайдено» і «є результати» різні", () => {
    expect(productListState([], [])).toBe("empty");
    expect(productListState(PRODUCTS, [])).toBe("no-results");
    expect(productListState(PRODUCTS, PRODUCTS.slice(0, 1))).toBe("results");
  });

  test("MSH-18.7: категорія у формі необов'язкова, невідома не зберігається", () => {
    const base = {
      ...EMPTY_PRODUCT_FORM,
      name: "Хумус",
      caloriesPer100g: "166",
      proteinPer100g: "7.9",
      fatPer100g: "9.6",
      carbsPer100g: "14.3",
    };

    const without = validateProductForm(base);
    expect(without.ok && "categorySlug" in without.input).toBe(false);

    const withCategory = validateProductForm({ ...base, categorySlug: "dishes" });
    expect(withCategory.ok && withCategory.input.categorySlug).toBe("dishes");

    const unknown = validateProductForm({ ...base, categorySlug: "legumes" });
    expect(unknown.ok).toBe(false);
    expect(!unknown.ok && unknown.errors.categorySlug).toBe("Оберіть категорію зі списку.");
  });

  test("MSH-18.8: каталог отримує продукти й категорії через lib/data.ts і компоненти ui", () => {
    const source = readFileSync("src/components/products-browser.tsx", "utf8");
    expect(source).toMatch(/from "@\/lib\/data"/);
    expect(source).not.toMatch(/@\/lib\/storage|@\/lib\/catalog/);
    expect(source).toMatch(/getCategories\(\)/);
    for (const uiModule of ["button", "card", "field", "heading"]) {
      expect(source).toContain(`@/components/ui/${uiModule}"`);
    }
  });
});

async function openCatalog(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-16T12:00:00"));
  await page.goto("/products?demo=1");
  await expect(page.locator("main")).not.toContainText("Завантаження");
}

function search(page: Page) {
  return page.getByLabel("Пошук продукту");
}

function categoryFilter(page: Page) {
  return page.getByLabel("Фільтр за категорією");
}

function productNames(page: Page) {
  return page.getByRole("list", { name: "Список продуктів" }).getByTestId("product-name");
}

test.describe("MSH-18. Пошук і фільтрація каталогу в браузері", () => {
  test("MSH-18.2: список категорій і фільтр «Фрукти»", async ({ page }) => {
    await openCatalog(page);

    await expect(categoryFilter(page).locator("option")).toHaveText([
      "Усі категорії",
      ...PRODUCT_CATEGORIES.map((c) => c.name),
      "Без категорії",
    ]);
    await expect(productNames(page)).toHaveCount(CATALOG_PRODUCTS.length + MOCK_CUSTOM_PRODUCTS.length);

    await categoryFilter(page).selectOption({ label: "Фрукти" });
    await expect(productNames(page)).toHaveText(["Яблуко", "Банан"]);
  });

  test("MSH-18.3: «кур» разом із категорією", async ({ page }) => {
    await openCatalog(page);

    await search(page).fill("кур");
    await categoryFilter(page).selectOption({ label: "М'ясо, риба та яйця" });
    await expect(productNames(page)).toHaveText(["Куряче філе варене", "Яйце куряче", "Котлета куряча на пару"]);

    await categoryFilter(page).selectOption({ label: "Овочі" });
    await expect(productNames(page)).toHaveCount(0);
    await expect(page.getByTestId("no-results")).toHaveText("Нічого не знайдено.");
  });

  test("MSH-18.4: «Без категорії» показує власний продукт без категорії", async ({ page }) => {
    await openCatalog(page);

    await categoryFilter(page).selectOption({ label: "Без категорії" });
    await expect(productNames(page)).toHaveText(["Узвар без цукру"]);
  });

  test("MSH-18.5: «Нічого не знайдено» з кнопкою, що скидає пошук і фільтр", async ({ page }) => {
    await openCatalog(page);

    await search(page).fill("ананас");
    await categoryFilter(page).selectOption({ label: "Фрукти" });

    const noResults = page.getByTestId("no-results-state");
    await expect(noResults).toBeVisible();
    await expect(noResults).toContainText("Змініть запит або скиньте пошук і фільтри.");
    await expect(page.getByTestId("empty-list")).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Список продуктів" })).toHaveCount(0);
    // Форма додавання лишається доступною.
    await expect(page.getByRole("button", { name: "Додати продукт" })).toBeVisible();

    await noResults.getByRole("button", { name: "Скинути пошук і фільтри" }).click();

    await expect(search(page)).toHaveValue("");
    await expect(categoryFilter(page)).toHaveValue("");
    await expect(noResults).toHaveCount(0);
    await expect(productNames(page)).toHaveCount(CATALOG_PRODUCTS.length + MOCK_CUSTOM_PRODUCTS.length);
  });

  test("MSH-18.7: власний продукт із категорією знаходиться фільтром цієї категорії", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-16T12:00:00"));
    await seedState(page, { profile: PROFILE_A }, "/products");

    await page.getByLabel("Назва", { exact: true }).fill("Хумус");
    await page.getByLabel("Калорії на 100 г, ккал").fill("166");
    await page.getByLabel("Білки на 100 г, г").fill("7.9");
    await page.getByLabel("Жири на 100 г, г").fill("9.6");
    await page.getByLabel("Вуглеводи на 100 г, г").fill("14.3");
    await page.getByLabel("Категорія", { exact: true }).selectOption({ label: "Готові страви" });
    await page.getByRole("button", { name: "Додати продукт" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText("Продукт «Хумус» додано.");

    await categoryFilter(page).selectOption({ label: "Готові страви" });
    await expect(productNames(page)).toHaveText(["Борщ український", "Хумус"]);
    await expect(
      page.locator('[data-source="custom"]').filter({ hasText: "Хумус" }),
    ).toContainText("Готові страви · Власний");

    const saved = await readState(page);
    expect(saved?.products.find((p) => p.name === "Хумус")?.categorySlug).toBe("dishes");

    // Без вибору категорія не зберігається.
    await page.getByLabel("Назва", { exact: true }).fill("Хлібці");
    await page.getByLabel("Калорії на 100 г, ккал").fill("366");
    await page.getByLabel("Білки на 100 г, г").fill("11");
    await page.getByLabel("Жири на 100 г, г").fill("3");
    await page.getByLabel("Вуглеводи на 100 г, г").fill("69");
    await page.getByRole("button", { name: "Додати продукт" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText("Продукт «Хлібці» додано.");
    const reloaded = await readState(page);
    expect(reloaded?.products.find((p) => p.name === "Хлібці")).not.toHaveProperty("categorySlug");
  });
});
