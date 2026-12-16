import { test, expect } from "@playwright/test";
import { CATALOG_PRODUCTS } from "../src/lib/catalog";
import { STORAGE_KEY } from "./helpers/app-state";

// Критерій MSH-03.4 з docs/ACCEPTANCE_CRITERIA.md у браузері:
// «Якщо в ключі лежить не JSON або об'єкт без очікуваних масивів, екран
// відкривається, а стан замінюється безпечним порожнім».
// Перевірка функцій без браузера — у msh-03-storage.spec.ts.
// Тест працює через браузер Chromium на сервері npm run dev.

const BROKEN_VALUES = [
  "не json",
  "null",
  "[]",
  "{}",
  '{"profile":null,"products":"x","foodEntries":[],"weightEntries":[]}',
  '{"profile":"Олена","products":[],"foodEntries":[],"weightEntries":[]}',
];

const PAGES = [
  { path: "/", heading: "Головна" },
  { path: "/profile", heading: "Профіль" },
  { path: "/products", heading: "Каталог" },
  { path: "/diary", heading: "Щоденник" },
  { path: "/progress", heading: "Прогрес" },
];

test.describe("MSH-03. Локальне сховище в браузері", () => {
  for (const raw of BROKEN_VALUES) {
    test(`MSH-03.4: при ${raw} у myshape.v1 усі екрани відкриваються з безпечним порожнім станом`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") {
          errors.push(message.text());
        }
      });

      await page.goto("/");
      await page.evaluate(([key, value]) => localStorage.setItem(key, value), [STORAGE_KEY, raw] as const);

      for (const { path, heading } of PAGES) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 }), path).toHaveText(heading);
        await expect(page.locator("main"), path).not.toContainText("Завантаження");
      }

      // Безпечний порожній стан: профілю немає, каталог на місці, журнали порожні.
      for (const path of ["/", "/diary", "/progress"]) {
        await page.goto(path);
        await expect(page.getByTestId("profile-invitation"), path).toBeVisible();
      }
      await page.goto("/profile");
      await expect(page.getByLabel("Ім’я")).toHaveValue("");
      await page.goto("/products");
      await expect(page.locator('[data-source="catalog"]')).toHaveCount(CATALOG_PRODUCTS.length);
      await expect(page.locator('[data-source="custom"]')).toHaveCount(0);

      expect(errors).toEqual([]);
    });
  }
});
