import { test, expect } from "@playwright/test";

// Поки що реалізовано лише MSH-01 (типи доменної моделі), у якого немає
// перевірок в інтерфейсі. Тести за критеріями MSH-02 … MSH-13 з
// docs/ACCEPTANCE_CRITERIA.md додаються разом із реалізацією відповідних функцій.

test.describe("Технічна перевірка запуску", () => {
  test("головна сторінка відкривається і показує вміст", async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (error) => pageErrors.push(error));

    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(page.locator("main")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).not.toBeEmpty();
    expect(pageErrors).toEqual([]);
  });
});
