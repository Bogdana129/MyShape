import { test, expect, type Page } from "@playwright/test";

// Критерії MSH-05 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-05.N — N-й пункт розділу MSH-05.
// Тести працюють через браузер Chromium на сервері npm run dev.

const SECTIONS = [
  { path: "/", label: "Головна" },
  { path: "/profile", label: "Профіль" },
  { path: "/products", label: "Каталог" },
  { path: "/diary", label: "Щоденник" },
  { path: "/progress", label: "Прогрес" },
] as const;

function nav(page: Page) {
  return page.getByRole("navigation", { name: "Розділи" });
}

test.describe("MSH-05. Навігація між розділами", () => {
  test("MSH-05.1 і MSH-05.5: пряме відкриття кожного URL показує відповідний розділ", async ({ page }) => {
    for (const section of SECTIONS) {
      const response = await page.goto(section.path);

      expect(response?.status(), section.path).toBe(200);
      await expect(page).toHaveURL(section.path);
      await expect(
        page.getByRole("heading", { level: 1 }),
        section.path,
      ).toHaveText(section.label);
    }
  });

  test("MSH-05.2: на кожному маршруті є перехід до решти чотирьох розділів", async ({ page }) => {
    for (const current of SECTIONS) {
      await page.goto(current.path);

      for (const target of SECTIONS.filter((s) => s.path !== current.path)) {
        await expect(
          nav(page).getByRole("link", { name: target.label, exact: true }),
          `${current.path} → ${target.path}`,
        ).toHaveAttribute("href", target.path);
      }
    }

    // Переходи справді працюють: обходимо всі розділи кліками з головної.
    await page.goto("/");
    for (const target of [...SECTIONS.slice(1), SECTIONS[0]]) {
      await nav(page).getByRole("link", { name: target.label, exact: true }).click();
      await expect(page).toHaveURL(target.path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(target.label);
    }
  });

  test("MSH-05.3: поточний розділ візуально позначений", async ({ page }) => {
    for (const current of SECTIONS) {
      await page.goto(current.path);

      const active = nav(page).getByRole("link", { name: current.label, exact: true });
      await expect(active, current.path).toHaveAttribute("aria-current", "page");
      await expect(nav(page).locator('[aria-current="page"]')).toHaveCount(1);

      // Виділення видно: фон активного посилання відрізняється від решти.
      const other = nav(page).getByRole("link", {
        name: SECTIONS.find((s) => s.path !== current.path)!.label,
        exact: true,
      });
      const background = (locator: typeof active) =>
        locator.evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(await background(active), current.path).not.toBe(await background(other));
    }
  });

  test("MSH-05.4: тексту й блоків шаблону Create Next App немає", async ({ page }) => {
    const templateTexts = [
      "To get started",
      "edit the page.tsx",
      "Deploy Now",
      "Documentation",
      "Templates",
      "Learning",
    ];

    for (const section of SECTIONS) {
      await page.goto(section.path);

      const body = page.locator("body");
      for (const text of templateTexts) {
        await expect(body, `${section.path}: ${text}`).not.toContainText(text);
      }
      await expect(page.locator('img[src*="next.svg"], img[src*="vercel.svg"]')).toHaveCount(0);
      await expect(page).not.toHaveTitle(/Create Next App/);
    }
  });
});
