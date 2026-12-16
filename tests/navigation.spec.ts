import { test, expect, type Page } from "@playwright/test";

// Критерії MSH-15 з docs/ACCEPTANCE_CRITERIA.md: навігація за актуальною
// Screen Map (docs/PROJECT_DESIGN.md), підсвічування активного пункту, сторінка 404.
// Номер MSH-15.N — N-й пункт розділу MSH-15.

const SECTIONS = [
  { path: "/", label: "Головна" },
  { path: "/profile", label: "Профіль" },
  { path: "/products", label: "Каталог" },
  { path: "/diary", label: "Щоденник" },
  { path: "/progress", label: "Прогрес" },
] as const;

const UNKNOWN_PATHS = ["/nepravylna-adresa", "/diary/nepravylna-adresa"] as const;

function nav(page: Page) {
  return page.getByRole("navigation", { name: "Розділи" });
}

function navLink(page: Page, label: string) {
  return nav(page).getByRole("link", { name: label, exact: true });
}

function background(page: Page, label: string) {
  return navLink(page, label).evaluate((el) => getComputedStyle(el).backgroundColor);
}

/** Перевіряє, що активний рівно один пункт меню і що він виділений фоном. */
async function expectOnlyActive(page: Page, label: string) {
  await expect(navLink(page, label), label).toHaveAttribute("aria-current", "page");
  await expect(nav(page).locator('[aria-current="page"]')).toHaveCount(1);

  // Після переходу стилі можуть підвантажитися трохи пізніше за розмітку:
  // чекаємо, доки активний пункт отримає непрозорий фон.
  await expect
    .poll(() => background(page, label), { message: `${label}: фон активного пункту` })
    .not.toBe("rgba(0, 0, 0, 0)");
  const activeBackground = await background(page, label);
  for (const other of SECTIONS.filter((s) => s.label !== label)) {
    await expect(navLink(page, other.label)).not.toHaveAttribute("aria-current");
    expect(await background(page, other.label), `${label} vs ${other.label}`).not.toBe(
      activeBackground,
    );
  }
}

test.describe("MSH-15. Навігація за Screen Map і сторінка 404", () => {
  test("MSH-15.1: меню має пункти Screen Map, заголовок сторінки збігається з пунктом", async ({ page }) => {
    await page.goto("/");

    const links = nav(page).getByRole("link");
    await expect(links).toHaveText(SECTIONS.map((s) => s.label));
    for (const section of SECTIONS) {
      await expect(navLink(page, section.label)).toHaveAttribute("href", section.path);
    }

    for (const section of SECTIONS) {
      const response = await page.goto(section.path);
      expect(response?.status(), section.path).toBe(200);
      await expect(page.getByRole("heading", { level: 1 }), section.path).toHaveText(
        section.label,
      );
    }
  });

  test("MSH-15.2: на кожному розділі активний лише поточний пункт", async ({ page }) => {
    for (const section of SECTIONS) {
      await page.goto(section.path);
      await expectOnlyActive(page, section.label);
    }
  });

  test("MSH-15.2: перехід кліком переносить позначку на новий пункт", async ({ page }) => {
    await page.goto("/");
    await expectOnlyActive(page, "Головна");

    for (const target of [...SECTIONS.slice(1), SECTIONS[0]]) {
      await navLink(page, target.label).click();
      await expect(page).toHaveURL(target.path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(target.label);
      await expectOnlyActive(page, target.label);
    }
  });

  test("MSH-15.3 і MSH-15.4: невідома адреса показує сторінку 404 з меню без активного пункту", async ({ page }) => {
    for (const path of UNKNOWN_PATHS) {
      const response = await page.goto(path);

      expect(response?.status(), path).toBe(404);
      await expect(page.getByRole("heading", { level: 1 }), path).toHaveText(
        "Сторінку не знайдено",
      );
      await expect(page).toHaveTitle(/Сторінку не знайдено.*MyShape/);
      await expect(page.locator("body"), path).not.toContainText("This page could not be found");

      await expect(nav(page).getByRole("link")).toHaveCount(SECTIONS.length);
      await expect(nav(page).locator('[aria-current="page"]'), path).toHaveCount(0);
    }
  });

  test("MSH-15.3: посилання «На головну» зі сторінки 404 веде на /", async ({ page }) => {
    await page.goto(UNKNOWN_PATHS[0]);

    await page.locator("main").getByRole("link", { name: "На головну" }).click();

    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Головна");
    await expectOnlyActive(page, "Головна");
  });

  test("MSH-15.3: з 404 можна перейти в розділ через меню", async ({ page }) => {
    await page.goto(UNKNOWN_PATHS[0]);

    await navLink(page, "Каталог").click();

    await expect(page).toHaveURL("/products");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Каталог");
    await expectOnlyActive(page, "Каталог");
  });

  test("MSH-15.5: маршрути /foods і /onboarding з PDF не використовуються", async ({ page }) => {
    for (const path of ["/foods", "/onboarding"]) {
      const response = await page.goto(path);

      expect(response?.status(), path).toBe(404);
      await expect(page.getByRole("heading", { level: 1 }), path).toHaveText(
        "Сторінку не знайдено",
      );
    }
  });
});
