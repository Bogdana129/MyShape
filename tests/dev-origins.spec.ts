import { test, expect } from "@playwright/test";
import { PROFILE_A, STORAGE_KEY } from "./helpers/app-state";

// Регресія: сторінки, відкриті не з localhost, а з 127.0.0.1, раніше не
// гідратувалися і назавжди лишалися на «Завантаження…», бо сервер розробки
// блокував /_next/hmr для інших адрес (див. allowedDevOrigins у next.config.ts).
// Тест працює через браузер Chromium на сервері npm run dev.

const ORIGIN = "http://127.0.0.1:3000";

const PAGES = [
  { path: "/", heading: "Головна" },
  { path: "/profile", heading: "Профіль" },
  { path: "/products", heading: "Каталог" },
  { path: "/diary", heading: "Щоденник" },
  { path: "/progress", heading: "Прогрес" },
];

test.describe("Відкриття застосунку за адресою 127.0.0.1", () => {
  test("без профілю всі сторінки завантажуються, а не зависають на «Завантаження…»", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") {
        errors.push(message.text());
      }
    });

    for (const { path, heading } of PAGES) {
      await page.goto(`${ORIGIN}${path}`);
      await expect(page.getByRole("heading", { level: 1 }), path).toHaveText(heading);
      await expect(page.locator("main"), path).not.toContainText("Завантаження");
    }
    await page.goto(`${ORIGIN}/`);
    await expect(page.getByTestId("profile-invitation")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("зі збереженим профілем огляд показує норму калорій", async ({ page }) => {
    await page.goto(`${ORIGIN}/`);
    await page.evaluate(
      ([key, value]) => localStorage.setItem(key, value),
      [STORAGE_KEY, JSON.stringify({ profile: PROFILE_A, products: [], foodEntries: [], weightEntries: [] })] as const,
    );
    await page.reload();

    await expect(page.getByTestId("plan-target")).toContainText("1871");
    await expect(page.locator("main")).not.toContainText("Завантаження");
  });
});
